const { DatabaseSync } = require('node:sqlite');

const gap = 10000;
const day = 86400000;
const tz = 7 * 3600000;
const events = {
  E01: ['flood', 'Cảnh báo ngập'], E02: ['pump', 'Máy bơm bật'],
  E03: ['pump', 'Máy bơm tắt'], E04: ['pump', 'Tầng hầm hết nước'],
  E05: ['flood', 'Phục hồi an toàn'], RAIN_ON: ['rain', 'Bắt đầu mưa'],
  RAIN_OFF: ['rain', 'Kết thúc mưa'], MODE: ['control', 'Đổi chế độ'],
  STRATEGY: ['control', 'Đổi chiến lược'], THRESHOLDS: ['control', 'Đổi ngưỡng Hysteresis'],
  CONTROL: ['control', 'Lệnh điều khiển'], OFFLINE: ['connection', 'Mất kết nối'],
  ONLINE: ['connection', 'Kết nối lại'], TELEGRAM: ['telegram', 'Telegram API xác nhận gửi'],
};
const alertCodes = {
  'CẢNH BÁO NGẬP': 'E01', 'Bơm BẬT': 'E02', 'Bơm TẮT': 'E03',
  'Tầng hầm đã hết nước': 'E04', 'Mực nước đã về vùng an toàn': 'E05',
};

function historyStore(file, { readOnly = false } = {}) {
  const db = new DatabaseSync(file, { readOnly, timeout: 1500 });
  if (!readOnly) db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA synchronous=NORMAL;
    CREATE TABLE IF NOT EXISTS telemetry (
      id INTEGER PRIMARY KEY, device TEXT NOT NULL, source TEXT NOT NULL, at INTEGER NOT NULL,
      session TEXT NOT NULL, seq INTEGER NOT NULL, water REAL NOT NULL,
      rain INTEGER NOT NULL, pump INTEGER NOT NULL, mode TEXT NOT NULL,
      strategy TEXT, on_at INTEGER, off_at INTEGER, uptime INTEGER, rssi INTEGER,
      UNIQUE(device, source, session, seq)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS telemetry_at ON telemetry(device,source,at,id);
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY, device TEXT NOT NULL, source TEXT NOT NULL, at INTEGER NOT NULL,
      dedup TEXT NOT NULL, code TEXT NOT NULL, category TEXT NOT NULL, label TEXT NOT NULL,
      water REAL, details TEXT, UNIQUE(device,source,dedup)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS events_at ON events(device,source,at,id);
    CREATE INDEX IF NOT EXISTS events_code ON events(device,source,code,at);
    CREATE TABLE IF NOT EXISTS connections (
      id INTEGER PRIMARY KEY, device TEXT NOT NULL, source TEXT NOT NULL,
      at INTEGER NOT NULL, online INTEGER NOT NULL, UNIQUE(device,source,at)
    ) STRICT;
  `);
  const statements = new Map();
  const sql = text => {
    if (!statements.has(text)) statements.set(text, db.prepare(text));
    return statements.get(text);
  };
  const scoped = "device=? AND source='LIVE'";
  const forSource = source => source === "DEMO" ? "device=? AND source='DEMO'" : scoped;
  const earliest = sql(`SELECT MIN(at) AS at FROM telemetry WHERE ${scoped}`);
  const last = (table, source) => sql(`SELECT * FROM ${table} WHERE ${forSource(source)} AND at<? ORDER BY at DESC,id DESC LIMIT 1`);
  const time = row => new Date(row.at).toISOString();
  function insertEvent(device, at, key, code, water, details, source = "LIVE") {
    const [category, label] = events[code];
    sql(`INSERT OR IGNORE INTO events(device,source,at,dedup,code,category,label,water,details)
      VALUES(?,?,?,?,?,?,?,?,?)`).run(device, source, at, key, code, category, label, water ?? null,
      details == null ? null : JSON.stringify(details));
  }

  function transaction(action) {
    db.exec('BEGIN IMMEDIATE');
    try { action(); db.exec('COMMIT'); }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  }

  function collect(device, at, session, p) {
    if (!session) return;
    transaction(() => {
      const prior = last('telemetry').get(device, at + 1);
      const on = p.thresholds?.pumpOnThreshold ?? null;
      const off = p.thresholds?.pumpOffThreshold ?? null;
      const change = sql(`INSERT OR IGNORE INTO telemetry(device,source,at,session,seq,water,rain,pump,mode,strategy,on_at,off_at,uptime,rssi)
        VALUES(?,'LIVE',?,?,?,?,?,?,?,?,?,?,?,?)`).run(device, at, session, p.seq, p.water, +p.rain, +p.pump, p.mode,
          p.autoStrategy ?? null, on, off, p.uptime, p.rssi);
      if (!change.changes || !prior || at - prior.at > gap) return;
      const track = (changed, code, details) => {
        if (changed) insertEvent(device, at, session + ':' + p.seq + ':' + code, code, p.water, details);
      };
      track(prior.rain !== +p.rain, p.rain ? 'RAIN_ON' : 'RAIN_OFF');
      track(prior.mode !== p.mode, 'MODE', { mode: p.mode });
      track(prior.strategy !== (p.autoStrategy ?? null), 'STRATEGY', { strategy: p.autoStrategy ?? null });
      track(on !== null && (prior.on_at !== on || prior.off_at !== off), 'THRESHOLDS', { on, off });
    });
  }

  function alert(sample, labels) {
    if (sample.source !== 'LIVE' || !labels.length) return;
    const { deviceId: device, session, seq, water } = sample;
    const at = Date.parse(sample.receivedAt);
    transaction(() => {
      for (const label of labels) {
        const code = alertCodes[label];
        if (!code) continue;
        if (code === 'E01' || code === 'E05') {
          const previous = sql(`SELECT code FROM events WHERE ${scoped} AND code IN ('E01','E05')
            ORDER BY at DESC,id DESC LIMIT 1`).get(device);
          if (previous?.code === code || (code === 'E05' && !previous)) continue;
        }
        insertEvent(device, at, session + ':' + seq + ':' + code, code, water);
      }
    });
  }

  function connection(device, at, online) {
    transaction(() => {
      const prior = last('connections').get(device, at + 1);
      sql(`INSERT OR IGNORE INTO connections(device,source,at,online) VALUES(?,'LIVE',?,?)`).run(device, at, +online);
      if (prior && prior.online !== +online) insertEvent(device, at, 'connection:' + at, online ? 'ONLINE' : 'OFFLINE');
    });
  }

  function control(device, at, command, status) {
    if (!status.reqId) return;
    const { reqId, cmdId, reason, autoStrategy, thresholds } = status;
    insertEvent(device, at, 'command:' + (cmdId ?? reqId) + ':' + status.status,
      'CONTROL', null, { command, status: status.status, reason, autoStrategy, thresholds });
  }

  function telegram(sample, messageId) {
    if (sample.source !== 'LIVE') return;
    insertEvent(sample.deviceId, Date.now(), 'telegram:' + sample.session + ':' + sample.seq,
      'TELEGRAM', sample.water, { result: 'API_ACCEPTED', messageId });
  }

  function demo(device, at, session, p) {
    transaction(() => {
      const prior = last('telemetry', 'DEMO').get(device, at + 1);
      const on = p.thresholds.pumpOnThreshold, off = p.thresholds.pumpOffThreshold;
      const change = sql(`INSERT OR IGNORE INTO telemetry(device,source,at,session,seq,water,rain,pump,mode,strategy,on_at,off_at)
        VALUES(?,'DEMO',?,?,?,?,?,?,?,?,?,?)`).run(device, at, session, p.seq, p.water, +p.rain, +p.pump, p.mode,
          p.autoStrategy ?? null, on, off);
      if (!change.changes || !prior || prior.session !== session || at - prior.at > gap) return;
      const track = (changed, code, details) => {
        if (changed) insertEvent(device, at, session + ':' + p.seq + ':' + code, code, p.water, details, 'DEMO');
      };
      track(prior.rain !== +p.rain, p.rain ? 'RAIN_ON' : 'RAIN_OFF');
      track(prior.pump !== +p.pump, p.pump ? 'E02' : 'E03');
      track(prior.water > 0 && p.water === 0, 'E04');
      track(prior.mode !== p.mode, 'MODE', { mode: p.mode });
      track(prior.strategy !== p.autoStrategy, 'STRATEGY', { strategy: p.autoStrategy });
      track(prior.on_at !== on || prior.off_at !== off, 'THRESHOLDS', { on, off });
      const edge = sql(`SELECT code FROM events WHERE ${forSource('DEMO')} AND dedup LIKE ?
        AND code IN ('E01','E05') ORDER BY at DESC,id DESC LIMIT 1`).get(device, session + ':%');
      track(p.water >= 70 && prior.water < 70 && edge?.code !== 'E01', 'E01');
      track(p.water <= 40 && edge?.code === 'E01', 'E05');
    });
  }

  function page(table, range) {
    const { device, source, from, to, cursor, limit, category, search } = range;
    const params = [device, from, to];
    let extra = '';
    if (table === 'events' && category) { extra += ' AND category=?'; params.push(category); }
    if (table === 'events' && search) {
      extra += " AND instr(lower(label || ' ' || code || ' ' || coalesce(details,'')),lower(?))>0";
      params.push(search);
    }
    if (cursor) { extra += ' AND (at,id)<(?,?)'; params.push(...cursor); }
    const rows = sql(`SELECT * FROM ${table} WHERE ${forSource(source)} AND at>=? AND at<? ${extra}
      ORDER BY at DESC,id DESC LIMIT ?`).all(...params, limit + 1);
    const more = rows.length > limit;
    const items = rows.slice(0, limit).map(row => table === 'events'
      ? { id: row.id, at: time(row), code: row.code, category: row.category, label: row.label,
          water: row.water, details: JSON.parse(row.details) }
      : { at: time(row), seq: row.seq, water: row.water, rain: Boolean(row.rain), pump: Boolean(row.pump),
          mode: row.mode, autoStrategy: row.strategy, uptime: row.uptime, rssi: row.rssi,
          thresholds: row.on_at === null ? null : { pumpOnThreshold: row.on_at, pumpOffThreshold: row.off_at } });
    const end = rows[limit - 1];
    return { items, nextCursor: more ? end.at + ':' + end.id : null };
  }

  function statistics({ device, source, from, to }) {
    const size = to - from <= 3600000 ? 300000 : to - from <= day ? 3600000 : day;
    const base = Math.floor((from + tz) / size) * size - tz;
    const buckets = Array.from({ length: Math.ceil((to - base) / size) }, (_, i) => ({
      at: new Date(base + i * size).toISOString(), observedMs: 0, weighted: 0,
      minWater: null, maxWater: null, pumpMs: 0, floodCount: 0, recoveryCount: 0,
    }));
    const result = { samples: 0, observedMs: 0, connectionObservedMs: 0, rangeMs: to - from,
      minWater: null, maxWater: null, meanWater: null, pumpMs: 0, rainMs: 0, floodMs: 0,
      pumpCount: 0, floodCount: 0, recoveryCount: 0, offlineCount: 0, offlineMs: 0,
      meanRecoveryMs: null, recoveryPairs: 0, buckets };
    const bucket = at => buckets[Math.floor((at - base) / size)];
    function intervals(table, maxGap, use) {
      let prev = last(table, source).get(device, from);
      for (const row of sql(`SELECT * FROM ${table} WHERE ${forSource(source)} AND at>=? AND at<=? ORDER BY at,id`).iterate(device, from, to)) {
        if (prev && row.at - prev.at <= maxGap && row.at > from && prev.session === row.session) {
          use(prev, Math.max(from, prev.at), row.at);
        }
        prev = row;
      }
    }
    const floodEdges = sql(`SELECT at,code,dedup FROM events WHERE ${forSource(source)} AND code IN ('E01','E05')
      AND at>=? AND at<? ORDER BY at,id`).all(device, from, to);
    const previousFlood = sql(`SELECT at,code,dedup FROM events WHERE ${forSource(source)} AND code IN ('E01','E05')
      AND at<? ORDER BY at DESC,id DESC LIMIT 1`).get(device, from);
    const demoSession = edge => edge?.dedup.split(':')[0];
    let flooded = previousFlood?.code === 'E01', edge = 0, weighted = 0;
    let lastDemoSession = demoSession(previousFlood);
    intervals('telemetry', gap, (row, start, end) => {
      const duration = end - start;
      result.observedMs += duration;
      weighted += duration * row.water;
      if (row.pump) result.pumpMs += duration;
      if (row.rain) result.rainMs += duration;
      if (source === 'DEMO' && row.session !== lastDemoSession) {
        flooded = false;
        lastDemoSession = row.session;
      }
      while (edge < floodEdges.length && floodEdges[edge].at <= start) {
        const event = floodEdges[edge++];
        if (source !== 'DEMO' || row.session === demoSession(event)) flooded = event.code === 'E01';
      }
      let cursor = start;
      while (edge < floodEdges.length && floodEdges[edge].at < end) {
        const event = floodEdges[edge++];
        if (source === 'DEMO' && row.session !== demoSession(event)) continue;
        if (flooded) result.floodMs += event.at - cursor;
        cursor = event.at;
        flooded = event.code === 'E01';
      }
      if (flooded) result.floodMs += end - cursor;
      for (let at = start; at < end;) {
        const b = bucket(at);
        const next = Math.min(end, Date.parse(b.at) + size);
        b.observedMs += next - at;
        b.weighted += (next - at) * row.water;
        if (row.pump) b.pumpMs += next - at;
        at = next;
      }
    });
    for (const row of sql(`SELECT at,water FROM telemetry WHERE ${forSource(source)} AND at>=? AND at<?`).iterate(device, from, to)) {
      const b = bucket(row.at);
      result.samples++;
      for (const set of [result, b]) {
        set.minWater = Math.min(set.minWater ?? row.water, row.water);
        set.maxWater = Math.max(set.maxWater ?? row.water, row.water);
      }
    }
    intervals('connections', 12000, (row, start, end) => {
      result.connectionObservedMs += end - start;
      if (!row.online) result.offlineMs += end - start;
    });
    let floodStart = previousFlood?.code === 'E01' ? previousFlood.at : null, recoveryDuration = 0;
    lastDemoSession = demoSession(previousFlood);
    for (const row of sql(`SELECT at,code,dedup FROM events WHERE ${forSource(source)} AND at>=? AND at<?
      AND code IN ('E01','E02','E05','OFFLINE') ORDER BY at,id`).iterate(device, from, to)) {
      if (row.code === 'E01') {
        floodStart = row.at; lastDemoSession = demoSession(row);
        result.floodCount++; bucket(row.at).floodCount++;
      }
      if (row.code === 'E02') result.pumpCount++;
      if (row.code === 'OFFLINE') result.offlineCount++;
      if (row.code === 'E05') {
        result.recoveryCount++;
        bucket(row.at).recoveryCount++;
        if (floodStart !== null && (source !== 'DEMO' || lastDemoSession === demoSession(row))) {
          recoveryDuration += row.at - floodStart; result.recoveryPairs++;
        }
        floodStart = null;
      }
    }
    result.meanRecoveryMs = result.recoveryPairs ? recoveryDuration / result.recoveryPairs : null;
    result.meanWater = result.observedMs ? weighted / result.observedMs : null;
    for (const b of buckets) {
      b.meanWater = b.observedMs ? b.weighted / b.observedMs : null;
      delete b.weighted;
    }
    return result;
  }

  return { collect, demo, alert, connection, control, telegram, page, statistics,
    first: device => earliest.get(device).at, close: () => db.close() };
}

function historyRange(query, now, device) {
  const period = query.get('period') ?? '7d';
  const source = query.get('source') ?? 'LIVE';
  const periods = { '60m': 3600000, '24h': day, '7d': 7 * day, '30d': 30 * day };
  const to = query.has('to') ? Date.parse(query.get('to')) : now;
  const from = query.has('from') ? Date.parse(query.get('from'))
    : period === 'today' ? Math.floor((to + tz) / day) * day - tz : to - periods[period];
  const category = query.get('category') || null;
  const search = query.get('q') || null;
  const raw = query.get('cursor');
  const cursor = raw?.split(':').map(Number);
  const limit = Number(query.get('limit') ?? 30);
  if (!Object.hasOwn(periods, period) && period !== 'today' || !(from >= 0 && to > from && to - from <= 31 * day && to <= now)
      || !['LIVE','DEMO'].includes(source) || query.has('device') && query.get('device') !== device
      || category && !['flood','pump','rain','control','connection','telegram'].includes(category)
      || search && search.length > 100 || !Number.isInteger(limit) || limit < 1 || limit > 200
      || raw !== null && (!/^\d{1,15}:\d{1,15}$/.test(raw) || cursor.some(n => !Number.isSafeInteger(n)))) {
    throw new RangeError('Invalid history filters');
  }
  return { device, source, period, from, to, category, search, cursor, limit };
}

module.exports = { historyStore, historyRange };
