import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { WebSocketServer, createWebSocketStream } from 'ws';
import { startBroker } from '../tools/qa-broker.mjs';
import { APP, COMMANDS, STRATEGIES, parseMessage } from '../../web/src/live.js';
import { validThresholds } from '../../web/src/hysteresis.js';
import { createWebAuth, loadAccounts } from './web-auth.mjs';
import historyApi from '../services/history.cjs';
import { historyQuery } from './history-query.mjs';
import { liveEnvironment, sharedDemo } from './simulation-control.mjs';
import { existsSync, readFileSync } from 'node:fs';

const readerTopics = new Set([APP.telemetry, APP.status, APP.controlResult]);
const notificationRoutes = new Map([
  ['/api/notifications/settings', ['GET', 'PUT']],
  ['/api/notifications/demo', ['POST']],
  ['/api/notifications/test', ['POST']],
]);
const freshMs = 10000;

function commandOf(p) {
  if (!p || !COMMANDS.includes(p.cmd) || typeof p.reqId !== 'string' ||
      !/^[A-Za-z0-9_-]{1,64}$/.test(p.reqId)) return null;
  if (p.cmd === 'SET_STRATEGY' && !STRATEGIES.includes(p.autoStrategy)) return null;
  if (p.cmd === 'SET_THRESHOLDS' && !validThresholds(p.thresholds)) return null;
  const command = { reqId: p.reqId, cmd: p.cmd };
  if (p.cmd === 'SET_STRATEGY') command.autoStrategy = p.autoStrategy;
  if (p.cmd === 'SET_THRESHOLDS') {
    const { pumpOnThreshold, pumpOffThreshold } = p.thresholds;
    command.thresholds = { pumpOnThreshold, pumpOffThreshold };
  }
  return Object.keys(p).length === Object.keys(command).length ? command : null;
}

export function canCommand(state, cmd) {
  if (!state.online || !state.telemetry) return false;
  const { mode, autoStrategy, thresholds } = state.telemetry;
  if (cmd === 'PUMP_ON' || cmd === 'PUMP_OFF') return mode === 'MANUAL';
  if (cmd === 'SET_STRATEGY') return mode === 'AUTO' && STRATEGIES.includes(autoStrategy);
  return cmd === 'SET_THRESHOLDS' && mode === 'AUTO' && autoStrategy === 'HYSTERESIS' &&
    validThresholds(thresholds);
}

async function readJson(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) {
    throw new Error('JSON_REQUIRED');
  }
  let count = 0;
  const chunks = [];
  for await (const chunk of req) {
    count += chunk.length;
    if (count > 8192) throw new Error('TOO_LARGE');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export async function startGateway({ origin, operator, viewer, tcpPort = 0, port = 0,
  nodeRedPort = 1881, now = Date.now, accounts, sessionTtl, historyFile, device = 'esp32-01',
  controllerSecret, recordDemo = false, local = false } = {}) {
  const site = new URL(origin);
  const loopbackDemo = local && origin === 'http://localhost:5173';
  if ((site.protocol !== 'https:' && !loopbackDemo) || site.origin !== origin ||
      (local && !loopbackDemo) || !operator || !viewer || operator === viewer) {
    throw new Error('Cloud requires an HTTPS origin and separate account names');
  }
  const auth = accounts && createWebAuth({ origin, accounts, now, ttl: sessionTtl });
  const testRole = req => req.headers['x-iot-user'] === operator ? 'operator' :
    req.headers['x-iot-user'] === viewer ? 'viewer' : null;
  const acceptsOrigin = req => !req.headers.origin || req.headers.origin === origin;
  const internal = await startBroker({ tcpPort });
  const { broker } = internal;
  let telemetry, status, confirmedThresholds;
  const history = [];
  const results = new Map();
  const historyReader = historyFile ? historyQuery(historyFile, recordDemo) : null;
  const isFresh = m => m && now() - m.arrival < freshMs && now() >= m.arrival;
  const liveFresh = () => Boolean(isFresh(status) && status.value.auth === 'PASS' &&
    status.value.online && isFresh(telemetry));
  const snapshot = () => {
    const online = liveFresh() && telemetry.value.mode === status.value.mode;
    return { online, telemetry: online ? telemetry.value : null,
      confirmedThresholds: confirmedThresholds ?? null, history: online ? history.slice() : [] };
  };
  const environment = liveEnvironment({ secret: controllerSecret, now, liveFresh, online: () => snapshot().online });
  let historyErrorAt = -Infinity;
  const demo = sharedDemo({ now, nodeRedPort, record: historyReader && recordDemo
    ? (at, session, sample) => historyReader.query('recordDemo', { device, at, session, sample }).catch(() => {
      if (now() - historyErrorAt < 60000) return;
      historyErrorAt = now();
      console.error('DEMO history write unavailable');
    }) : undefined });
  broker.on('publish', (packet, client) => {
    if (!client || client.conn.cloudRole || packet.retain || !readerTopics.has(packet.topic)) return;
    const value = parseMessage(packet.topic, packet.payload.toString());
    if (!value) return;
    const arrival = now();
    if (packet.topic === APP.status) {
      if (!value.online || value.auth !== 'PASS' || status?.value.since !== value.since) {
        if (status) { telemetry = undefined; history.length = 0; }
      }
      status = { value, arrival };
    } else if (packet.topic === APP.telemetry) {
      if (!isFresh(telemetry)) history.length = 0;
      telemetry = { value, arrival };
      if (validThresholds(value.thresholds)) confirmedThresholds = value.thresholds;
      if (value.water != null) history.push({ at: value.receivedAt, water: value.water });
      if (history.length > 120) history.shift();
    } else if (value.reqId && results.has(value.reqId)) {
      results.get(value.reqId).result = value;
      if (value.status === 'APPLIED' && validThresholds(value.thresholds)) {
        confirmedThresholds = value.thresholds;
      }
    }
  });

  broker.preConnect = (client, packet, done) => {
    if (!client.conn.cloudRole) return done(null, true);
    if (!packet.clean || packet.will) return done(null, false);
    packet.clientId = 'cloud-web-' + randomUUID();
    done(null, true);
  };
  broker.authorizeSubscribe = (client, sub, done) =>
    done(null, !client.conn.cloudRole || readerTopics.has(sub.topic) ? sub : null);
  broker.authorizePublish = (client, packet, done) => {
    if (!client?.conn.cloudRole) return done(null);
    if ((auth && !auth.valid(client.conn.webSession)) ||
        client.conn.cloudRole !== 'operator' || packet.topic !== APP.controlRequest ||
        packet.retain || packet.payload.length > 2048) return done(new Error('Publish forbidden'));
    let cmd;
    try { cmd = commandOf(JSON.parse(packet.payload)); } catch {}
    if (!cmd || !canCommand(snapshot(), cmd.cmd)) return done(new Error('Control unavailable'));
    done(null);
  };

  const json = (res, statusCode, body) => {
    res.writeHead(statusCode, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, origin);
      if (url.pathname === '/api/iot/controller/poll') {
        if (req.method !== 'POST' || !environment.authentic(req.headers.authorization))
          return json(res, 401, { error: 'CONTROLLER_AUTH_REQUIRED' });
        return json(res, ...environment.poll(JSON.parse(await readJson(req))));
      }
      const session = auth?.find(req);
      if (auth && url.pathname === '/_dashboard_session') {
        res.writeHead(session ? 204 : 401, { 'Cache-Control': 'no-store' });
        return res.end();
      }
      if (auth && url.pathname === '/api/auth/login' && req.method === 'POST') {
        if (req.headers.origin !== origin) return json(res, 403, { error: 'ORIGIN' });
        const result = await auth.login(req, JSON.parse(await readJson(req)));
        if (!result.cookie) return json(res, result.status, { error: 'LOGIN_FAILED' });
        res.setHeader('Set-Cookie', result.cookie);
        return json(res, 200, result.profile);
      }
      if (auth && url.pathname === '/api/auth/me' && req.method === 'GET') {
        return session ? json(res, 200, auth.publicProfile(session)) : json(res, 401, { error: 'LOGIN_REQUIRED' });
      }
      if (auth && url.pathname === '/api/auth/logout' && req.method === 'POST') {
        if (!session) return json(res, 401, { error: 'LOGIN_REQUIRED' });
        if (!auth.verifyRequest(req, session)) return json(res, 403, { error: 'CSRF' });
        auth.revoke(session);
        res.setHeader('Set-Cookie', auth.clearCookie);
        return json(res, 200, { loggedOut: true });
      }
      if (!acceptsOrigin(req)) return json(res, 403, { error: 'FORBIDDEN' });
      const actor = auth ? (session ??
        (url.pathname.startsWith('/api/iot/') ? await auth.basic(req) : null))?.role : testRole(req);
      if (!actor) return json(res, auth ? 401 : 403, { error: 'LOGIN_REQUIRED' });
      if (session && !['GET', 'HEAD'].includes(req.method) &&
          !(notificationRoutes.has(url.pathname) ? req.headers.origin === origin : auth.verifyRequest(req, session))) {
        return json(res, 403, { error: 'CSRF' });
      }
      if (req.method === 'GET' && url.pathname === '/api/iot/state') {
        return json(res, 200, { ...snapshot(), role: actor, environment: environment.state() });
      }
      if (url.pathname === '/api/iot/environment') {
        if (req.method === 'GET' && !url.searchParams.has('id')) return json(res, 200, environment.state());
        if (actor !== 'operator') return json(res, 403, { error: 'OPERATOR_REQUIRED' });
        if (req.method === 'GET') return json(res, ...environment.result(url.searchParams.get('id')));
        if (req.method === 'POST') return json(res, ...environment.submit(JSON.parse(await readJson(req))));
      }
      if (url.pathname === '/api/iot/demo') {
        if (req.method === 'GET') return json(res, 200, demo.view());
        if (actor !== 'operator') return json(res, 403, { error: 'OPERATOR_REQUIRED' });
        if (req.method === 'POST') return json(res, ...demo.apply(JSON.parse(await readJson(req))));
      }
      const historyRoute = /^\/api\/iot\/history\/(telemetry|events|statistics)$/.exec(url.pathname)?.[1];
      if (req.method === 'GET' && historyRoute) {
        if (!historyReader) return json(res, 503, { error: 'HISTORY_UNAVAILABLE' });
        let filters;
        try { filters = historyApi.historyRange(url.searchParams, now(), device); }
        catch { return json(res, 400, { error: 'BAD_HISTORY_FILTERS' }); }
        try {
          const { from, to, source } = filters;
          const result = await historyReader.query(historyRoute, filters);
          return json(res, 200, { ...result, device, source, from: new Date(from).toISOString(),
            to: new Date(to).toISOString(), timezone: 'Asia/Ho_Chi_Minh' });
        } catch {
          return json(res, 503, { error: 'HISTORY_UNAVAILABLE' });
        }
      }
      if (url.pathname === '/api/iot/command' && req.method === 'POST') {
        if (actor !== 'operator') return json(res, 403, { error: 'OPERATOR_REQUIRED' });
        const cmd = commandOf(JSON.parse(await readJson(req)));
        if (!cmd) return json(res, 400, { error: 'BAD_COMMAND' });
        if (!canCommand(snapshot(), cmd.cmd)) return json(res, 409, { error: 'CONTROL_UNAVAILABLE' });
        for (const [id, entry] of results) if (now() - entry.at > 60000) results.delete(id);
        if (results.size >= 64 || results.has(cmd.reqId)) return json(res, 409, { error: 'DUPLICATE_OR_BUSY' });
        results.set(cmd.reqId, { at: now(), result: { status: 'PENDING' } });
        await new Promise((resolve, reject) => broker.publish({
          topic: APP.controlRequest, qos: 1, retain: false, payload: Buffer.from(JSON.stringify(cmd)),
        }, error => error ? reject(error) : resolve()));
        return json(res, 202, { status: 'PENDING' });
      }
      if (url.pathname === '/api/iot/command' && req.method === 'GET') {
        if (actor !== 'operator') return json(res, 403, { error: 'OPERATOR_REQUIRED' });
        const entry = results.get(url.searchParams.get('id'));
        return entry ? json(res, 200, entry.result) : json(res, 404, { error: 'NOT_FOUND' });
      }
      const notificationPath = url.pathname === '/api/iot/notifications/settings'
        ? '/api/notifications/settings' : url.pathname;
      if (notificationRoutes.get(notificationPath)?.includes(req.method)) {
        if (actor !== 'operator') return json(res, 403, { error: 'OPERATOR_REQUIRED' });
        const headers = { Origin: 'http://127.0.0.1:5173', 'X-Iot-Admin': '1' };
        const write = req.method !== 'GET';
        if (write) {
          headers['Content-Type'] = 'application/json';
          headers['X-CSRF-Token'] = req.headers['x-csrf-token'] ?? '';
        }
        const response = await fetch('http://127.0.0.1:' + nodeRedPort + notificationPath, {
          method: req.method, headers, body: write ? await readJson(req) : undefined,
          redirect: 'error', signal: AbortSignal.timeout(5000),
        });
        return json(res, response.status, await response.json());
      }
      return json(res, 404, { error: 'NOT_FOUND' });
    } catch {
      return json(res, 400, { error: 'REQUEST_FAILED' });
    }
  });
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 8192 });
  server.on('upgrade', (req, socket, head) => {
    const session = auth?.find(req);
    const actor = auth ? session?.role : testRole(req);
    if (req.url !== '/mqtt' || !actor || req.headers.origin !== origin || sockets.clients.size >= 20) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    sockets.handleUpgrade(req, socket, head, ws => {
      const stream = createWebSocketStream(ws);
      stream.cloudRole = actor;
      if (session) {
        stream.webSession = session;
        session.connections.add(ws);
        ws.once('close', () => session.connections.delete(ws));
      }
      broker.handle(stream, req);
    });
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  }).catch(async error => { await internal.close(); throw error; });
  return { tcpUrl: internal.tcpUrl, port: server.address().port, snapshot, close: async () => {
    auth?.close();
    demo.close();
    for (const ws of sockets.clients) ws.terminate();
    await Promise.all([internal.close(), new Promise(resolve => server.close(resolve))]);
    sockets.close();
    await historyReader?.close();
  }};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { IOT_ORIGIN: origin, IOT_OPERATOR: operator, IOT_VIEWER: viewer } = process.env;
  const accounts = loadAccounts(process.env.IOT_WEB_ACCOUNTS ?? '/etc/iot-final11/web.htpasswd',
    operator, viewer, process.env.IOT_WEB_ACCOUNT_ROLES);
  const credential = process.env.CREDENTIALS_DIRECTORY;
  const credentialFile = credential && credential + '/simulation-controller';
  const controllerSecret = credentialFile && existsSync(credentialFile)
    ? readFileSync(credentialFile, 'utf8').trim() : undefined;
  const gateway = await startGateway({ origin, operator, viewer, accounts, port: 8091, tcpPort: 28870,
    historyFile: process.env.IOT_HISTORY_DB, controllerSecret,
    recordDemo: process.env.IOT_DEMO_HISTORY === 'true' });
  for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => void gateway.close());
}
