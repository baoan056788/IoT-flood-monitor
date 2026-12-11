import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import bcrypt from 'bcryptjs';

const cookieName = '__Host-iot_session';
const dummyHash = bcrypt.hashSync('unconfigured-account', 10);
const token = () => randomBytes(32).toString('base64url');
const safeEqual = (a, b) => typeof a === 'string' && /^[A-Za-z0-9_-]{43}$/.test(a) && a.length === b.length &&
  timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function loadAccounts(file, operator, viewer, rolesFile) {
  const hashes = new Map(readFileSync(file, 'utf8').trim().split(/\r?\n/).map(line => {
    const i = line.indexOf(':');
    return [line.slice(0, i), line.slice(i + 1)];
  }));
  const roles = new Map([[operator, 'operator'], [viewer, 'viewer']]);
  if (rolesFile) {
    const extraRoles = JSON.parse(readFileSync(rolesFile, 'utf8'));
    if (!extraRoles || typeof extraRoles !== 'object' || Array.isArray(extraRoles)) {
      throw new Error('Invalid additional Web account roles file');
    }
    for (const [username, role] of Object.entries(extraRoles)) {
      if (!/^[a-zA-Z0-9_.@-]{1,64}$/.test(username) || roles.has(username) ||
          !['operator', 'viewer'].includes(role)) {
        throw new Error('Invalid or duplicate additional Web account role');
      }
      roles.set(username, role);
    }
  }
  return new Map([...roles].map(([username, role]) => {
    const hash = hashes.get(username);
    if (!/^\$2[aby]\$(?:0[4-9]|1[0-4])\$[./A-Za-z0-9]{53}$/.test(hash ?? '')) {
      throw new Error('Missing bcrypt account for '+role);
    }
    return [username, { username, role, hash }];
  }));
}

export function createWebAuth({ origin, accounts, now = Date.now, ttl = 8 * 3600000 }) {
  const sessions = new Map();
  const limits = new Map();
  let running = 0;

  function expire(id) {
    const session = sessions.get(id);
    if (!session) return;
    sessions.delete(id);
    clearTimeout(session.timer);
    for (const connection of session.connections) connection.terminate();
  }

  function find(req) {
    const match = (req.headers.cookie ?? '').match(/(?:^|;\s*)__Host-iot_session=([A-Za-z0-9_-]{43})(?:;|$)/);
    if (!match) return null;
    const id = match[1];
    const session = sessions.get(id);
    if (!session || session.expires <= now()) {
      expire(id);
      return null;
    }
    return session;
  }

  const validCredentials = async (username, password) => {
    if (typeof username !== 'string' || username.length > 64 ||
        typeof password !== 'string' || Buffer.byteLength(password) > 72) return null;
    const account = accounts.get(username);
    const match = await bcrypt.compare(password, account?.hash ?? dummyHash);
    return match && account ? account : null;
  };
  const cookies = (id, seconds) => cookieName+'='+id+
    '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+seconds;

  const verifyRequest = (req, session) => req.headers.origin === origin &&
    safeEqual(req.headers['x-iot-csrf'], session.csrf);
  const publicProfile = s => ({
    username: s.username, role: s.role, csrf: s.csrf, expiresAt: new Date(s.expires).toISOString(),
  });

  function admit(req, channel) {
    if (running >= 8) return null;
    const at = now();
    for (const [key, row] of limits) if (row.until <= at) limits.delete(key);
    const key = channel + ':' + (req.headers['x-iot-ip'] || req.socket.remoteAddress);
    if (!limits.has(key) && limits.size >= 1024) return null;
    const row = limits.get(key) ?? { count: 0, until: at + 15 * 60000 };
    if (row.count >= 5) return null;
    row.count++;
    limits.set(key, row);
    return key;
  }

  async function authenticate(key, username, password) {
    running++;
    try {
      const account = await validCredentials(username, password);
      if (account) limits.delete(key);
      return account;
    } finally { running--; }
  }

  async function login(req, credentials) {
    if (req.headers.origin !== origin) return { status: 403 };
    const key = admit(req, 'web');
    if (!key) return { status: 429 };
    const account = await authenticate(key, credentials?.username, credentials?.password);
    if (!account) return { status: 401 };
    if (sessions.size >= 300) expire(sessions.keys().next().value);
    const prior = find(req);
    if (prior) expire(prior.id);
    const id = token();
    const session = { id, username: account.username, role: account.role,
      csrf: token(), expires: now()+ttl, connections: new Set() };
    session.timer = setTimeout(() => expire(id), ttl);
    session.timer.unref();
    sessions.set(id, session);
    return { status: 200, cookie: cookies(id, Math.ceil(ttl/1000)), profile: publicProfile(session) };
  }

  async function basic(req) {
    const match = (req.headers.authorization ?? '').match(/^Basic ([A-Za-z0-9+/=]{1,240})$/i);
    if (!match || req.headers.origin || req.headers['sec-fetch-mode']) return null;
    const decoded = Buffer.from(match[1], 'base64').toString('utf8');
    const i = decoded.indexOf(':');
    if (i < 1) return null;
    const key = admit(req, 'mobile');
    return key ? authenticate(key, decoded.slice(0, i), decoded.slice(i+1)) : null;
  }

  return { find, login, basic, verifyRequest, publicProfile,
    clearCookie: cookies('', 0), revoke: session => expire(session.id),
    valid: session => sessions.has(session.id) && session.expires > now(),
    close: () => { for (const id of sessions.keys()) expire(id); },
  };
}
