import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { Simulation } from '../../web/src/simulation.js';
import { validThresholds } from '../../web/src/hysteresis.js';
import { createDemoNotificationPublisher } from '../../web/src/demo-notifications.js';

const strategies = ['HYSTERESIS', 'DRAIN'];
const modes = ['AUTO', 'MANUAL'];
const idPattern = /^[A-Za-z0-9_-]{16,64}$/;
const digest = value => createHash('sha256').update(value).digest();
const percent = value => Number.isFinite(value) && value >= 0 && value <= 100;
const boolean = value => typeof value === 'boolean';

export function liveEnvironment({ secret, now, online, liveFresh = online }) {
  const key = typeof secret === 'string' && /^[a-f0-9]{64}$/.test(secret) ? digest(secret) : null;
  const operations = new Map();
  let agent, lastSubmit = -Infinity;
  const connected = () => Boolean(agent && now() - agent.at < 4500);
  const state = () => {
    const active = connected();
    return {
      connected: active, ready: active && online() && agent.ready,
      switches: active && agent.switches,
      status: active ? agent.status : 'OFFLINE',
    };
  };
  function expire() {
    for (const [id, op] of operations) {
      if (now() - op.created > 120000) operations.delete(id);
      else if (['PENDING', 'RUNNING'].includes(op.status) &&
          (now() - op.created >= 14000 || !connected() || op.agent !== agent?.id ||
            (op.status === 'PENDING' && !liveFresh()))) {
        op.status = 'TIMEOUT';
      }
    }
  }
  return {
    state,
    authentic(header) {
      return key !== null && typeof header === 'string' &&
        timingSafeEqual(key, digest(header.startsWith('Bearer ') ? header.slice(7) : ''));
    },
    submit(body) {
      expire();
      const { reqId, cmd, value } = body ?? {};
      const check = { SET_HEIGHT_CM: v => Number.isInteger(v) && v>=0 && v<=125, SET_WATER_LEVEL: percent, SET_RAIN: boolean, SET_MODE: v => modes.includes(v) };
      if (!idPattern.test(reqId ?? '') || typeof reqId !== 'string' ||
          !Object.hasOwn(check, cmd) || !check[cmd](value) || Object.keys(body).length !== 3) {
        return [400, { error: 'BAD_COMMAND' }];
      }
      const old = operations.get(reqId);
      if (old) return old.cmd === cmd && old.value === value
        ? [200, { status: old.status, observed: old.observed }] : [409, { error: 'DUPLICATE' }];
      if (!connected() || !agent.ready || !liveFresh() || (!['SET_HEIGHT_CM','SET_WATER_LEVEL'].includes(cmd) && !agent.switches)) {
        return [409, { error: 'CONTROLLER_UNAVAILABLE' }];
      }
      if (now() - lastSubmit < 750 ||
          [...operations.values()].some(op => ['PENDING', 'RUNNING'].includes(op.status))) {
        return [429, { error: 'CONTROLLER_BUSY' }];
      }
      lastSubmit = now();
      operations.set(reqId, { cmd, value, status: 'PENDING', created: now(), agent: agent.id });
      return [202, { status: 'PENDING' }];
    },
    result(id) {
      expire();
      const op = operations.get(id);
      return op ? [200, { status: op.status, observed: op.observed }] : [404, { error: 'NOT_FOUND' }];
    },
    poll(body) {
      const { id, ready, switches, status, result } = body ?? {};
      if (typeof id !== 'string' || !idPattern.test(id) || !boolean(ready) || !boolean(switches) ||
          !['WAITING', 'AUTOMATIC', 'PAUSED', 'MANUAL', 'DISCONNECTED'].includes(status)) {
        return [400, { error: 'BAD_HEARTBEAT' }];
      }
      expire();
      if (agent && now() - agent.at < 4500 && agent.id !== id) return [409, { error: 'ACTIVE_CONTROLLER' }];
      const op = operations.get(result?.reqId);
      if (op?.agent === id && op.status === 'RUNNING') {
        const observed = result.observed;
        const levelCommand = ['SET_HEIGHT_CM','SET_WATER_LEVEL'].includes(op.cmd);
        const distanceConfirmed = Number.isInteger(observed?.distanceCm) && observed.distanceCm >= 25 &&
          Math.abs(150-observed.distanceCm-(op.cmd==='SET_HEIGHT_CM'?op.value:op.value*.6)) <= .501;
        const legacyADC = op.cmd === 'SET_WATER_LEVEL' && observed?.distanceCm === undefined &&
          Number.isInteger(observed?.adc) && observed.adc >= 0 && observed.adc <= 4095 &&
          Math.abs(observed.adc*100/4095-op.value) <= .25;
        const confirmed = levelCommand ? distanceConfirmed || legacyADC :
          op.cmd==='SET_RAIN' ? observed?.rain===op.value : observed?.mode===op.value;
        op.status = result.status === 'APPLIED' && confirmed ? 'APPLIED' : 'UNCONFIRMED';
        if (op.status === 'APPLIED') {
          op.observed = levelCommand && distanceConfirmed ? {distanceCm:observed.distanceCm,waterHeightCm:150-observed.distanceCm} : op.cmd === 'SET_WATER_LEVEL' ? { adc: observed.adc, water: observed.adc * 100 / 4095 }
            : op.cmd === 'SET_RAIN' ? { rain: observed.rain } : { mode: observed.mode };
        }
      }
      agent = { id, ready, switches, status, at: now() };
      expire();
      if (state().ready) {
        for (const [reqId, candidate] of operations) {
          if (candidate.status !== 'PENDING' || (!['SET_HEIGHT_CM','SET_WATER_LEVEL'].includes(candidate.cmd) && !agent.switches)) continue;
          candidate.status = 'RUNNING';
          return [200, { command: { reqId, cmd: candidate.cmd, value: candidate.value,
            remainingMs: 14000 - (now() - candidate.created) } }];
        }
      }
      return [200, { command: null }];
    },
  };
}

export function sharedDemo({ now, nodeRedPort, record }) {
  const sim = new Simulation();
  let last = now(), activity = null, lastCommand = -Infinity, configuration;
  let session = randomUUID(), seq = 0, recordedAt = -Infinity;
  function recordSample() {
    if (!record) return;
    recordedAt = now();
    void record(recordedAt, session, { seq: seq++, ...sim.metrics, water: sim.waterLevel,
      pump: sim.pumpState, rain: sim.rainEnabled, mode: sim.controlMode,
      autoStrategy: sim.autoStrategy, thresholds: { ...sim.thresholds } });
  }
  const endpoint = 'http://127.0.0.1:' + nodeRedPort + '/api/notifications/';
  const headers = { Origin: 'http://127.0.0.1:5173', 'X-Iot-Admin': '1' };
  const publisher = createDemoNotificationPublisher({
    now,
    send: (sample, token) => fetch(endpoint + 'demo', { method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json', 'X-CSRF-Token': token },
      body: JSON.stringify(sample), signal: AbortSignal.timeout(4000) }),
  });
  const tick = setInterval(() => {
    const current = now();
    if (activity !== null && current - activity > 30 * 60000) {
      activity = null;
      sim.reset();
      publisher.reset();
      session = randomUUID();
      seq = 0;
    }
    if (activity !== null) {
      const running = sim.simulationStatus === 'running';
      sim.advance(Math.min(0.25, Math.max(0, (current - last) / 1000)));
      if (running && (current - recordedAt >= 1000 || sim.simulationStatus !== 'running')) recordSample();
      publisher.observe(sim);
    }
    last = current;
  }, 50);
  const configTimer = setInterval(async () => {
    if (activity === null) return;
    try {
      const response = await fetch(endpoint + 'settings', { headers, signal: AbortSignal.timeout(4000) });
      if (!response.ok) throw new Error();
      const settings = await response.json();
      const normalized = { enabled: settings.enabled, demoEnabled: settings.demoEnabled,
        service: { state: settings.service?.state }, csrfToken: settings.csrfToken, revision: settings.revision };
      const fingerprint = JSON.stringify(normalized);
      if (configuration !== fingerprint) publisher.configure(normalized);
      configuration = fingerprint;
    } catch {
      configuration = undefined;
      publisher.configure(null);
    }
  }, 2000);
  tick.unref();
  configTimer.unref();
  const view = () => {
    if (activity === null) return { active: false };
    const { accumulator, ...fields } = sim;
    return { ...fields, metricsV2: sim.metrics, active: true, waterLevel: sim.waterLevel, rainPercent: sim.rainPercent };
  };
  return {
    view,
    close() { clearInterval(tick); clearInterval(configTimer); publisher.configure(null); },
    apply(body) {
      const { cmd, value } = body ?? {};
      const actions = {
        JOIN: [v => v === undefined, () => {}],
        RESET: [v => ['hysteresis', 'drain', 'storm'].includes(v), () => { sim.reset(value); publisher.reset(); }],
        START: [v => ['hysteresis', 'drain', 'storm', 'free'].includes(v), () => {
          if (value === 'free') {
            sim.scenario = false;
            if (sim.simulationStatus === 'completed') sim.simulationStatus = 'ready';
            sim.play();
          } else { sim.start(value); publisher.reset(); }
        }],
        PAUSE: [boolean, () => value ? sim.pause() : sim.play()],
        SPEED: [v => [1, 2, 4, 20, 60].includes(v), () => { sim.simulationSpeed = value; }],
        SET_HEIGHT_CM: [v => Number.isFinite(v) && v>=0 && v<=346, () => sim.setHeight(value)],
        SET_WATER_LEVEL: [percent, () => sim.setLevel(value)],
        SET_RAIN: [percent, () => sim.setRain(value)],
        SET_MODE: [v => modes.includes(v), () => { sim.controlMode = value; }],
        SET_STRATEGY: [v => strategies.includes(v), () => { sim.controlMode = 'AUTO'; sim.autoStrategy = value; }],
        SET_PUMP: [v => boolean(v) && sim.controlMode === 'MANUAL', () => { sim.manualCommand = value; }],
        SET_THRESHOLDS: [validThresholds, () => sim.setThresholds(value)],
      };
      if (!Object.hasOwn(actions, cmd) || !actions[cmd][0](value)) return [400, { error: 'BAD_COMMAND' }];
      if (now() - lastCommand < 200) return [429, { error: 'DEMO_BUSY' }];
      lastCommand = activity = now();
      if (['RESET', 'START'].includes(cmd) && value !== 'free') {
        session = randomUUID();
        seq = 0;
      }
      if (cmd.startsWith('SET_') && seq === 0) recordSample();
      if (cmd.startsWith('SET_')) {
        publisher.observe(sim, { beforeInput: true });
        sim.scenario = false;
        sim.stage = 0;
        if (sim.simulationStatus === 'completed') sim.simulationStatus = 'ready';
      }
      actions[cmd][1]();
      sim.control();
      sim.updateFlows();
      if (cmd.startsWith('SET_') && sim.simulationStatus === 'ready') sim.play();
      if (cmd !== 'JOIN' || seq === 0) recordSample();
      publisher.observe(sim);
      return [200, view()];
    },
  };
}
