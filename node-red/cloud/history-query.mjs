import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import historyApi from '../services/history.cjs';

if (!isMainThread) {
  let db;
  parentPort.on('message', ({ id, kind, filters }) => {
    try {
      db ??= historyApi.historyStore(workerData.file, { readOnly: !workerData.recordDemo });
      if (kind === 'recordDemo') {
        if (!workerData.recordDemo) throw new Error('DEMO history writer disabled');
        const { device, at, session, sample } = filters;
        db.demo(device, at, session, sample);
        return parentPort.postMessage({ id, result: true });
      }
      parentPort.postMessage({ id, result: kind === 'statistics'
        ? db.statistics(filters) : db.page(kind, filters) });
    } catch {
      parentPort.postMessage({ id, unavailable: true });
    }
  });
}

export function historyQuery(file, recordDemo = false) {
  let worker, lastId = 0;
  const pending = new Map();

  function start() {
    const active = new Worker(new URL(import.meta.url), { workerData: { file, recordDemo } });
    worker = active;
    const reset = () => {
      if (active !== worker) return;
      worker = undefined;
      for (const entry of pending.values()) entry.reject(new Error('History worker unavailable'));
      pending.clear();
    };
    active.on('error', reset);
    active.on('exit', reset);
    active.on('message', ({ id, result, unavailable }) => {
      const entry = pending.get(id);
      if (!entry) return;
      pending.delete(id);
      if (unavailable) entry.reject(new Error('History unavailable'));
      else entry.resolve(result);
    });
    return active;
  }

  return {
    async query(kind, filters) {
      if (pending.size >= 12) throw new Error('History busy');
      const target = worker ?? start();
      const id = ++lastId;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        target.postMessage({ id, kind, filters });
      });
    },
    async close() {
      await worker?.terminate();
    },
  };
}
