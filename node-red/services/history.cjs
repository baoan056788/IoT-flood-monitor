const { DatabaseSync } = require('node:sqlite');

const gap = 10000;
const day = 86400000;
const tz = 7 * 3600000;
const events = {
  CONTACT_WET:['flood','Đầu báo sàn phát hiện nước'],
  DANGER_LATCH:['flood','Giữ cảnh báo mức nguy hiểm'],
  FLOOR_ON:['flood','Nước tràn sàn'], FLOOR_OFF:['flood','Nước đã rút khỏi sàn'],
  DANGER:['flood','Ngập sàn từ 30 cm'], SUMP_FULL:['flood','Hố thu đầy'],
  SENSOR_FAULT:['flood','Lỗi đo mức'], RESIDUAL:['pump','Dừng ở mức dư'],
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
    CREATE TABLE IF NOT EXISTS measurements_v2 (
      id INTEGER PRIMARY KEY, device TEXT NOT NULL, source TEXT NOT NULL, at INTEGER NOT NULL,
      session TEXT NOT NULL, seq INTEGER NOT NULL, fill REAL, rain INTEGER NOT NULL,
      pump INTEGER NOT NULL, mode TEXT NOT NULL, strategy TEXT, on_at INTEGER, off_at INTEGER,
      uptime INTEGER,rssi INTEGER,metrics TEXT NOT NULL, UNIQUE(device,source,session,seq)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS measurements_time ON measurements_v2(device,source,at,id);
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
  // Separate table: v1's required water column cannot represent sensor faults.
  const v2 = !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='measurements_v2'").get();
  if (v2) db.exec(`CREATE TEMP VIEW samples AS
    SELECT id*2 AS id,device,source,at,session,seq,water,rain,pump,mode,strategy,on_at,off_at,uptime,rssi,1 AS version,NULL AS metrics FROM telemetry
    UNION ALL SELECT id*2+1,device,source,at,session,seq,fill,rain,pump,mode,strategy,on_at,off_at,uptime,rssi,2,metrics FROM measurements_v2`);
  const sampleTable = v2 ? 'samples' : 'telemetry';
  function physical(device, at, session, p, source) {
    const metrics = {};
    for (const key of ['sensorStatus','sensorValid','sensorRawValue','sensorDistanceCm','lowOK','highWet','floorWet','dangerLatched',
      'sensorSampleSeq','sensorSampleAtMs','sensorSampleAgeMs',
      'waterHeightCm','waterElevationCm','sumpFillPct','basementFloodDepthCm','basementHeightPct',
      'waterVolumeLiters','floodState','pumpSafetyStatus']) metrics[key] = p[key] ?? null;
    transaction(() => {
      const prior = last('measurements_v2',source).get(device,at+1);
      const fill = metrics.sumpFillPct;
      const on = p.thresholds?.pumpOnThreshold ?? null, off = p.thresholds?.pumpOffThreshold ?? null;
      const inserted = sql(`INSERT OR IGNORE INTO measurements_v2
        (device,source,at,session,seq,fill,rain,pump,mode,strategy,on_at,off_at,uptime,rssi,metrics)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(device,source,at,session,p.seq,fill,+p.rain,+p.pump,
          p.mode,p.autoStrategy??null,on,off,p.uptime??null,p.rssi??null,JSON.stringify(metrics));
      if (!inserted.changes) return;
      const linked = prior && prior.session === session && at-prior.at<=gap;
      const prev = linked ? JSON.parse(prior.metrics) : {};
      const event = code => insertEvent(device,at,session+':'+p.seq+':'+code,code,fill,
        {schemaVersion:2,waterHeightCm:p.waterHeightCm,basementFloodDepthCm:p.basementFloodDepthCm},source);
      if (!p.sensorValid && prev.sensorValid!==false) event('SENSOR_FAULT');
      if (p.floorWet && !prev.floorWet) event('CONTACT_WET');
      if (p.dangerLatched && !prev.dangerLatched) event('DANGER_LATCH');
      if (p.sensorValid) {
        if (p.waterHeightCm>=60 && !(prev.waterHeightCm>=60)) event('SUMP_FULL');
        if (p.basementFloodDepthCm>=30 && !prev.dangerLatched && !(prev.basementFloodDepthCm>=30)) event('DANGER');
        if (prev.sensorValid && prev.basementFloodDepthCm===0 && p.basementFloodDepthCm>0) event('FLOOR_ON');
        if (prev.basementFloodDepthCm>0 && p.basementFloodDepthCm===0) event('FLOOR_OFF');
      }
      if (!linked) return;
      if (prior.pump!==+p.pump) event(p.pump?'E02':'E03');
      if (prior.rain!==+p.rain) event(p.rain?'RAIN_ON':'RAIN_OFF');
      if (prior.mode!==p.mode) event('MODE');
      if (prior.strategy!==p.autoStrategy) event('STRATEGY');
      if (prior.on_at!==on || prior.off_at!==off) event('THRESHOLDS');
      if (prior.pump && !p.pump && p.pumpSafetyStatus==='LOW_STOP') event('RESIDUAL');
    });
  }
  const statements = new Map();
  const sql = text => {
    if (!statements.has(text)) statements.set(text, db.prepare(text));
    return statements.get(text);
  };
  const scoped = "device=? AND source='LIVE'";
  const forSource = source => source === "DEMO" ? "device=? AND source='DEMO'" : scoped;
  const earliest = sql(`SELECT MIN(at) AS at FROM ${sampleTable} WHERE ${scoped}`);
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
    if (p.schemaVersion===2) return physical(device,at,session,p,'LIVE');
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
    if (sample.schemaVersion===2 || sample.source !== 'LIVE' || !labels.length) return;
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
    if (p.schemaVersion===2) return physical(device,at,session,p,'DEMO');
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
    if (table==='telemetry') table=sampleTable;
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
      : { schemaVersion:row.version??1, ...JSON.parse(row.metrics??"{}"), at: time(row), seq: row.seq, water: row.water, rain: Boolean(row.rain), pump: Boolean(row.pump),
          mode: row.mode, autoStrategy: row.strategy, uptime: row.uptime, rssi: row.rssi,
          thresholds: row.on_at === null ? null : { pumpOnThreshold: row.on_at, pumpOffThreshold: row.off_at } });
    const end = rows[limit - 1];
    return { items, nextCursor: more ? end.at + ':' + end.id : null };
  }

  function statistics({ device, source, from, to }) {
    const legacySamples = sql(`SELECT count(*) n FROM telemetry WHERE ${forSource(source)} AND at>=? AND at<?`).get(device,from,to).n;
    const physicalRange = v2 && !!sql(`SELECT 1 FROM measurements_v2 WHERE ${forSource(source)} AND at>=? AND at<? LIMIT 1`).get(device,from,to);
    const dataTable = physicalRange ? 'measurements_v2' : 'telemetry';
    const size = to - from <= 3600000 ? 300000 : to - from <= day ? 3600000 : day;
    const base = Math.floor((from + tz) / size) * size - tz;
    const buckets = Array.from({ length: Math.ceil((to - base) / size) }, (_, i) => ({
      at: new Date(base + i * size).toISOString(), observedMs: 0, weighted: 0,
      minWater: null, maxWater: null, pumpMs: 0, floodCount: 0, recoveryCount: 0,
    }));
    const result = { schemaVersion:physicalRange?2:1, legacySamples, validMs:0, maxHeightCm:null, meanHeightCm:null, samples: 0, observedMs: 0, connectionObservedMs: 0, rangeMs: to - from,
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
    let weightedCm=0;
    intervals(dataTable, gap, (row, start, end) => {
      const duration = end - start;
      result.observedMs += duration;
      const metrics = physicalRange ? JSON.parse(row.metrics) : null;
      const value = physicalRange ? row.fill : row.water;
      if(value!=null) {
        weighted += duration * value;
        result.validMs += duration;
        if (physicalRange) weightedCm += duration*metrics.waterHeightCm;
      }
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
      if (physicalRange) {
        if (metrics.basementFloodDepthCm>0) result.floodMs+=duration;
      } else {
        let cursor = start;
        while (edge < floodEdges.length && floodEdges[edge].at < end) {
          const event = floodEdges[edge++];
          if (source === 'DEMO' && row.session !== demoSession(event)) continue;
          if (flooded) result.floodMs += event.at - cursor;
          cursor = event.at;
          flooded = event.code === 'E01';
        }
        if (flooded) result.floodMs += end - cursor;
      }
      for (let at = start; at < end;) {
        const b = bucket(at);
        const next = Math.min(end, Date.parse(b.at) + size);
        b.observedMs += next - at;
        if(value!=null){ b.weighted += (next-at)*value; b.validMs=(b.validMs??0)+(next-at); }
        if (row.pump) b.pumpMs += next - at;
        at = next;
      }
    });
    for (const row of sql(`SELECT at,${physicalRange?'fill as water,metrics':'water'} FROM ${dataTable} WHERE ${forSource(source)} AND at>=? AND at<?`).iterate(device, from, to)) {
      const b = bucket(row.at);
      result.samples++;
      if (row.water==null) continue;
      if (physicalRange) result.maxHeightCm = Math.max(result.maxHeightCm??0,JSON.parse(row.metrics).waterHeightCm);
      for (const set of [result, b]) {
        set.minWater = Math.min(set.minWater ?? row.water, row.water);
        set.maxWater = Math.max(set.maxWater ?? row.water, row.water);
      }
    }
    intervals('connections', 12000, (row, start, end) => {
      result.connectionObservedMs += end - start;
      if (!row.online) result.offlineMs += end - start;
    });
    let floodStart = !physicalRange && previousFlood?.code === 'E01' ? previousFlood.at : null, recoveryDuration = 0;
    lastDemoSession = demoSession(previousFlood);
    for (const row of sql(`SELECT at,code,dedup,details FROM events WHERE ${forSource(source)} AND at>=? AND at<?
      AND code IN ('E01','E02','E05','OFFLINE','FLOOR_ON','FLOOR_OFF') ORDER BY at,id`).iterate(device, from, to)) {
      if (physicalRange && row.code!=='OFFLINE' && JSON.parse(row.details??'{}')?.schemaVersion!==2) continue;
      if (row.code==='FLOOR_ON') row.code='E01';
      if (row.code==='FLOOR_OFF') row.code='E05';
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
    result.meanWater = result.validMs ? weighted / result.validMs : null;
    if(physicalRange && result.validMs) result.meanHeightCm=weightedCm/result.validMs;
    for (const b of buckets) {
      b.meanWater = b.validMs ? b.weighted / b.validMs : null;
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
