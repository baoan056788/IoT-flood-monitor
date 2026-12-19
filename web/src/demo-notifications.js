// Only baseline and stable transitions cross the local HTTP boundary.
export function createDemoNotificationPublisher({
  now = () => performance.now(),
  runId = () => crypto.randomUUID(),
  send = (sample, token) => fetch("/api/notifications/demo", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Iot-Admin": "1", "X-CSRF-Token": token },
    body: JSON.stringify(sample),
    signal: AbortSignal.timeout(5000),
  }),
} = {}) {
  let config, run, last, lastSentAt, pumpCandidate, drySince, seq, generation = 0, pending = 0;
  let chain = Promise.resolve();
  function reset() {
    generation++;
    run = last = pumpCandidate = drySince = null;
    seq = 0;
  }

  function publish(state) {
    last = state;
    lastSentAt = now();
    if (pending >= 24) return;
    const ticket = generation;
    const token = config.csrfToken;
    const sample = { ...state, runId: run, seq: seq++, revision: config.revision };
    pending++;
    chain = chain.then(async () => {
      if (ticket === generation) await send(sample, token);
    }).catch(() => {
      // Delivery is best-effort. Never retry an ambiguous request.
    }).finally(() => { pending--; });
  }

  return {
    configure(settings) {
      config = settings;
      reset();
    },
    reset,
    observe(sim, { beforeInput = false } = {}) {
      if (!config?.enabled || !config.demoEnabled || config.service.state !== "READY" ||
        (sim.simulationStatus === "ready" && !beforeInput)) return;
      const state = { ...sim.metrics, water: sim.waterLevel, pump: sim.pumpState, rain: sim.rainEnabled,
        mode: sim.controlMode, autoStrategy: sim.controlMode === "AUTO" ? sim.autoStrategy : null };
      if (!run) {
        run = runId();
        publish(state);
        return;
      }

      const at = now();
      if (state.pump === last.pump) pumpCandidate = null;
      else pumpCandidate ??= at;
      if (state.water > 0 || last.water === 0) drySince = null;
      else drySince ??= at;

      const pumpChanged = pumpCandidate !== null && at - pumpCandidate >= 600;
      const becameDry = drySince !== null && at - drySince >= 600;
      const becameWet = last.water === 0 && state.water > 0;
      const crossedFlood = last.water < 70 && state.water >= 70;
      const crossedSafe = last.water > 40 && state.water <= 40;
      const refreshBaseline = at - lastSentAt >= 9 * 60_000;
      const physicalChange = state.schemaVersion===2 && (state.floodState!==last.floodState ||
        (state.pumpSafetyStatus==="INFLOW_EXCEEDS_PUMP") !== (last.pumpSafetyStatus==="INFLOW_EXCEEDS_PUMP") ||
        (state.pumpSafetyStatus==="LOW_STOP" && last.pumpSafetyStatus!=="LOW_STOP"));
      if (!physicalChange && !pumpChanged && !becameDry && !becameWet && !crossedFlood && !crossedSafe && !refreshBaseline) return;

      pumpCandidate = drySince = null;
      publish(state);
    },
    settled: () => chain,
  };
}
