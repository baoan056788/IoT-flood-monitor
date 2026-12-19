import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startGateway } from '../../node-red/cloud/gateway.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const [runtime, debug] = process.argv.slice(2);
const bcrypt = createRequire(join(root, 'node-red/package.json'))('bcryptjs');
const baseEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  !/^(IOT_|NODE_RED_|MQTT_|DEVICE_|TELEGRAM_|VITE_|NODE_OPTIONS$)/i.test(key)));
const writeJson = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2));
const userFile = join(runtime, 'local-accounts.json');
if (!existsSync(userFile)) {
  writeJson(userFile, Object.fromEntries(['operator', 'viewer'].map(role => [role, randomBytes(15).toString('base64url')])));
}
const users = JSON.parse(readFileSync(userFile, 'utf8'));
const accounts = new Map(['operator', 'viewer'].map(role =>
  [role, { role, username: role, hash: bcrypt.hashSync(users[role], 10) }]));
const token = randomBytes(32).toString('hex');
const controller = join(runtime, 'controller');
const red = join(runtime, 'node-red');
const historyFile = join(runtime, 'history.sqlite');
mkdirSync(controller, { recursive: true });
mkdirSync(red, { recursive: true });
rmSync(join(controller, 'stop'), { force: true });
writeJson(join(controller, 'cloud-control.json'), { origin: 'http://127.0.0.1:8092', token });
// Keep the operator's previous editor flow intact during migration.
const flows = join(red, 'flows-sump-v3.json');
if (!existsSync(flows)) copyFileSync(join(root, 'node-red/flows.json'), flows);
const redEnv = { IOT_LOCAL_DEMO: '1', NODE_RED_HOST: '127.0.0.1', NODE_RED_PORT: '1880',
  MQTT_HOST: '127.0.0.1', MQTT_PORT: '28870', DEVICE_ID: 'esp32-01', IOT_HISTORY_DB: historyFile,
  NODE_RED_FLOW_FILE: flows, NODE_RED_TELEGRAM_SETTINGS_FILE: join(red, 'telegram.json'),
  TELEGRAM_ENABLED: 'false', TELEGRAM_DEMO_ENABLED: 'false' };
const telegram = join(runtime, 'telegram.local.json');
if (existsSync(telegram)) {
  const { token, chatId, username, enabled } = JSON.parse(readFileSync(telegram, 'utf8'));
  if (enabled === true && typeof token === 'string' && typeof chatId === 'string') {
    Object.assign(redEnv, { TELEGRAM_ENABLED: 'true', TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chatId });
    if (typeof username === 'string') redEnv.TELEGRAM_BOT_USERNAME = username;
  }
}
const gateway = await startGateway({ origin: 'http://localhost:5173', operator: 'operator', viewer: 'viewer', accounts,
  local: true, nodeRedPort: 1880, tcpPort: 28870, port: 8092, historyFile, recordDemo: true, controllerSecret: token });

const children = [];
let closing = false;
const stop = async (code) => {
  if (closing) return;
  closing = true;
  clearInterval(watch);
  for (const child of children) child.kill();
  await gateway.close();
  rmSync(join(runtime, 'ready.json'), { force: true });
  process.exit(code);
};
const watch = setInterval(() => {
  if (existsSync(join(runtime, 'stop'))) void stop(0);
}, 300);
function launch(command, args, cwd, env) {
  const child = spawn(command, args, { cwd, env: { ...baseEnv, ...env }, stdio: 'inherit', windowsHide: true });
  children.push(child);
  child.on('error', err => { console.error(err.message); void stop(1); });
  child.on('exit', code => { if (!closing) console.error('Local helper exited:', code); void stop(1); });
}
launch(process.execPath, [join(root, 'node-red/node_modules/node-red/red.js'), '-u', red, '-s',
  join(root, 'node-red/settings.js')], root, redEnv);
launch(process.execPath, [join(root, 'web/node_modules/vite/bin/vite.js')], join(root, 'web'),
  { IOT_LOCAL_DEMO: '1', VITE_WEB_SESSION: 'true', VITE_MQTT_ENDPOINT: 'ws://localhost:5173/mqtt' });
launch(join(runtime, 'venv/Scripts/pythonw.exe'), [
  join(root, 'tools/simulation-controller/controller.py'), ...(debug ? ['--debug-ui', '--automatic'] : []),
], root, { IOT_LOCAL_DEMO_DIR: runtime, IOT_SIM_RAIN_MM_H: process.env.IOT_SIM_RAIN_MM_H ?? "60", IOT_LOCAL_WOKWI_LABEL: basename(root) });
writeJson(join(runtime, 'ready.json'), { pid: process.pid, root });
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => void stop(0));
