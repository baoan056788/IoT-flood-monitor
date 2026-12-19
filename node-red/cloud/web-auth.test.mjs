import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { get } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import bcrypt from 'bcryptjs';
import { WebSocket } from 'ws';
import { startGateway } from './gateway.mjs';
import { loadAccounts } from './web-auth.mjs';

const origin = 'https://iot.example.test';
const password = 'qa-only-password';
const hash = bcrypt.hashSync(password, 4);
const accounts = new Map([
  ['op', { username: 'op', role: 'operator', hash }],
  ['viewer', { username: 'viewer', role: 'viewer', hash }],
]);

test('additional accounts preserve legacy roles and reject reassigning an existing user', t => {
  const temp = mkdtempSync(join(tmpdir(), 'iot-accounts-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const hashes = join(temp, 'web.htpasswd');
  const roles = join(temp, 'roles.json');
  writeFileSync(hashes, ['op', 'viewer', 'new-op', 'new-viewer'].map(user => user+':'+hash).join('\n'));
  writeFileSync(roles, JSON.stringify({ 'new-op': 'operator', 'new-viewer': 'viewer' }));
  assert.deepEqual([...loadAccounts(hashes, 'op', 'viewer', roles).values()].map(user => [user.username, user.role]),
    [['op', 'operator'], ['viewer', 'viewer'], ['new-op', 'operator'], ['new-viewer', 'viewer']]);
  writeFileSync(roles, JSON.stringify({ viewer: 'operator' }));
  assert.throws(() => loadAccounts(hashes, 'op', 'viewer', roles), /duplicate/);
  writeFileSync(roles, JSON.stringify({ 'unknown-user': 'viewer' }));
  assert.throws(() => loadAccounts(hashes, 'op', 'viewer', roles), /Missing bcrypt/);
});

test('session lifecycle, rate-limit, CSRF, role and Mobile Basic continuity', async () => {
  const gateway = await startGateway({ origin, operator: 'op', viewer: 'viewer', accounts });
  const base = 'http://127.0.0.1:'+gateway.port;
  const call = (path, opts) => fetch(base+path, opts);
  const login = (username, pass = password, client = 'qa', source = origin) => call('/api/auth/login', {
    method: 'POST', headers: { Origin: source, 'X-Iot-Ip': client, 'Content-Type':'application/json' },
    body: JSON.stringify({ username, password: pass }),
  });
  try {
    assert.equal((await call('/_dashboard_session')).status, 401);
    assert.equal((await call('/api/iot/state', { headers: { 'X-Iot-User': 'op' } })).status, 401);
    assert.equal((await login('op', password, 'qa', 'https://wrong.example')).status, 403);
    for (let i = 0; i < 5; i++) assert.equal((await login('op', 'invalid', 'limited')).status, 401);
    assert.equal((await login('op', password, 'limited')).status, 429);

    const viewer = await login('viewer');
    const cookie = viewer.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly; Secure; SameSite=Strict; Max-Age=28800/);
    const info = await viewer.json();
    assert.equal(info.role, 'viewer');
    const headers = { Cookie: cookie.split(';')[0] };
    assert.equal((await call('/_dashboard_session', { headers })).status, 204);
    assert.equal((await call('/api/auth/me', { headers })).status, 200);
    assert.equal((await call('/api/notifications/settings', { headers })).status, 403);
    const post = (path, extra) => call(path, { method: 'POST', headers: { ...headers, Origin: origin, ...extra } });
    assert.equal((await post('/api/iot/command', {})).status, 403);
    assert.equal((await post('/api/iot/command', { 'X-Iot-CSRF': info.csrf })).status, 403);
    assert.equal((await post('/api/auth/logout', {})).status, 403);

    const socket = new WebSocket('ws://127.0.0.1:'+gateway.port+'/mqtt', { headers: { ...headers, Origin: origin } });
    await once(socket, 'open');
    const disconnected = once(socket, 'close');
    assert.equal((await post('/api/auth/logout', { 'X-Iot-CSRF': info.csrf })).status, 200);
    await disconnected;
    assert.equal((await call('/api/iot/state', { headers })).status, 401);
    const op = await login('op');
    assert.equal((await op.json()).role, 'operator');

    const Authorization = 'Basic '+Buffer.from('op:'+password).toString('base64');
    const mobileStatus = await new Promise((resolve, reject) => {
      get(base+'/api/iot/state', { headers: { Authorization } }, res => {
        res.resume();
        resolve(res.statusCode);
      }).on('error', reject);
    });
    assert.equal(mobileStatus, 200);
    assert.equal((await call('/api/iot/state', { headers: { Authorization, 'Sec-Fetch-Mode': 'cors' } })).status, 401);
    assert.equal((await call('/_dashboard_session', { headers: { Authorization } })).status, 401);
  } finally { await gateway.close(); }
});

test('session expires without new HTTP or WebSocket activity', async () => {
  const gateway = await startGateway({ origin, operator: 'op', viewer: 'viewer', accounts, sessionTtl: 650 });
  const base = 'http://127.0.0.1:'+gateway.port;
  try {
    const login = await fetch(base+'/api/auth/login', { method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ username:'op', password }),
    });
    const Cookie = login.headers.get('set-cookie').split(';')[0];
    const socket = new WebSocket('ws://127.0.0.1:'+gateway.port+'/mqtt', { headers: { Cookie, Origin: origin } });
    await once(socket, 'open');
    await once(socket, 'close');
    assert.equal((await fetch(base+'/api/auth/me', { headers: { Cookie } })).status, 401);
  } finally { await gateway.close(); }
});
