import { createElement, ChartNoAxesColumnIncreasing, TrendingUp, Droplet, CloudRain, Fan,
  TriangleAlert, ShieldCheck, PlayCircle, Clock, List, Download, RefreshCw,
  SlidersHorizontal, Radio, Send } from 'lucide';
import './history.css';
import { formatFillPct } from './water-model.js';

const rangeOptions = { '60m': '60 phút gần nhất', today: 'Hôm nay', '24h': '24 giờ qua', '7d': '7 ngày qua', '30d': '30 ngày qua' };
const categories = { '': 'Tất cả sự kiện chính', flood: 'Ngập', pump: 'Máy bơm', rain: 'Mưa', control: 'Điều khiển', connection: 'Kết nối', telegram: 'Telegram' };
const dateTime = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'medium' });
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const pct = formatFillPct;
const count = value => number.format(value) + ' lần';
const duration = value => value == null ? '—' : value < 60000 ? Math.round(value / 1000) + ' giây'
  : (value >= 3600000 ? Math.floor(value / 3600000) + ' giờ ' : '') + Math.floor(value / 60000) % 60 + ' phút';
const exactSeconds = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 });
const exactDuration = value => {
  const hours = Math.floor(value / 3600000), minutes = Math.floor(value / 60000) % 60;
  return [hours && hours + ' giờ', minutes && minutes + ' phút', exactSeconds.format(value % 60000 / 1000) + ' giây'].filter(Boolean).join(' ');
};
const fields = [
  ['meanWater', 'Mực nước trung bình', pct, Droplet, 'blue'],
  ['maxWater', 'Mực nước cao nhất', pct, TrendingUp, 'red'],
  ['pumpMs', 'Tổng thời gian chạy bơm', duration, Fan, 'blue'],
  ['rainMs', 'Tổng thời gian có mưa', duration, CloudRain, 'green'],
  ['floodCount', 'Số lần ngập', count, TriangleAlert, 'red'],
  ['recoveryCount', 'Số lần phục hồi', count, ShieldCheck, 'green'],
  ['pumpCount', 'Số lần bật bơm', count, PlayCircle, 'blue'],
  ['floodMs', 'Tổng thời gian ngập', duration, Clock, 'blue'],
];
const waterSeries = [
  ['meanWater', 'Trung bình', '#167ad3'], ['maxWater', 'Cao nhất', '#0c1b48'], ['minWater', 'Thấp nhất', '#16885e'],
];
const pumpSeries = [['pumpMs', 'Máy bơm', '#167ad3']];

function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (className) el.className = className;
  return el;
}

const icon = pictogram => createElement(pictogram, { 'aria-hidden': 'true' });
const showEvent = (item, category) => category || item.category !== 'connection';
function eventStyle(item) {
  const byCode = {
    E01: [TriangleAlert, 'red'], E02: [PlayCircle, 'blue'], E03: [Fan, 'blue'],
    E04: [Droplet, 'green'], E05: [ShieldCheck, 'green'],
  };
  return byCode[item.code] ?? ({
    rain: [CloudRain, 'blue'], pump: [Fan, 'blue'], connection: [Radio, 'neutral'],
    telegram: [Send, 'neutral'],
  }[item.category] ?? [SlidersHorizontal, 'neutral']);
}

function eventDetails(item) {
  const data = item.details ?? {};
  const thresholds = data.thresholds;
  if (thresholds) return 'Ngưỡng bật ' + thresholds.pumpOnThreshold + '% · Ngưỡng tắt ' + thresholds.pumpOffThreshold + '%';
  if (data.on != null && data.off != null) return 'Ngưỡng bật ' + data.on + '% · Ngưỡng tắt ' + data.off + '%';
  if (data.strategy || data.autoStrategy) return (data.strategy ?? data.autoStrategy) === 'DRAIN' ? 'Auto Drain' : 'Hysteresis';
  if (data.mode) return data.mode === 'MANUAL' ? 'Thủ công' : 'Tự động';
  if (data.command) {
    const commands = { PUMP_ON: 'Bật bơm', PUMP_OFF: 'Tắt bơm', SET_THRESHOLDS: 'Đổi ngưỡng', SET_STRATEGY: 'Đổi chiến lược' };
    const statuses = { APPLIED: 'ESP32 xác nhận', SENT: 'Đang chờ ACK', IGNORED: 'Không áp dụng', TIMEOUT: 'Hết thời gian chờ', REJECTED: 'Từ chối' };
    return [commands[data.command], statuses[data.status], data.reason].filter(Boolean).join(' · ');
  }
  return ({
    E01: 'V1 · Cảnh báo theo thang cũ (≥ 70%).',
    E02: 'ESP32 ghi nhận máy bơm đang chạy.',
    E03: 'ESP32 ghi nhận máy bơm đã dừng.',
    E04: 'Mực nước về 0%.',
    E05: 'Mực nước giảm xuống ngưỡng an toàn (≤ 40%).',
  })[item.code] ?? '—';
}

async function read(path, filters, signal) {
  const response = await fetch('/api/iot/history/' + path + '?' + new URLSearchParams(filters), { signal, cache: 'no-store' });
  if (!response.ok) throw new Error(response.status === 401 ? 'Phiên đăng nhập đã hết hạn.' : 'Chưa tải được lịch sử.');
  return response.json();
}

function plot(rows, daily, bars = false, physical = false) {
  const keys = bars ? pumpSeries : waterSeries;
  const title = bars ? 'Thời gian chạy bơm' : physical ? 'Độ đầy hố thu' : 'Mực nước theo thang v1';
  const holder = element('section', null, 'history-chart');
  const heading = element('h3', title, 'history-title');
  heading.prepend(icon(bars ? ChartNoAxesColumnIncreasing : TrendingUp));
  holder.append(heading);
  if (!rows.some(row => keys.some(([key]) => row[key] != null))) {
    holder.append(element('p', 'Chưa có dữ liệu cho biểu đồ.', 'history-muted'));
    return holder;
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 960 212');
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', title);
  const shell = element('div', null, 'history-plot');
  const tooltip = element('div', null, 'history-tooltip');
  tooltip.hidden = true;
  tooltip.setAttribute('role', 'status');
  shell.append(svg, tooltip);
  const maxDuration = Math.max(0, ...rows.map(row => row.pumpMs ?? 0));
  const [divisor, unit] = !bars ? [1, '%'] : maxDuration >= 3600000 ? [3600000, ' giờ'] : maxDuration >= 60000 ? [60000, ' phút'] : [1000, ' giây'];
  const step = Math.max(1, Math.ceil(maxDuration / divisor / 4));
  const yMax = bars ? 4 * step * divisor : 100;
  const width = 850, bottom = 174;
  const spacing = width / (bars ? rows.length : Math.max(1, rows.length - 1));
  const x = i => 75 + (rows.length === 1 ? width / 2 : (i + (bars ? 0.5 : 0)) * spacing);
  const y = v => bottom - v / yMax * 152;
  const draw = (tag, attrs, text) => {
    const child = document.createElementNS(svg.namespaceURI, tag);
    for (const [key, value] of Object.entries(attrs)) child.setAttribute(key, value);
    if (text != null) child.textContent = text;
    svg.append(child);
    return child;
  };
  const target = (shape, i, top, label, value) => {
    shape.classList.add('history-point');
    shape.setAttribute('tabindex', '0');
    const text = dateTime.format(new Date(rows[i].at)) + ' · ' + label + ' ' + (bars ? exactDuration(value) : pct(value));
    shape.setAttribute('aria-label', text);
    const show = () => {
      tooltip.textContent = text;
      tooltip.style.left = Math.max(13, Math.min(87, x(i) / 9.6)) + '%';
      tooltip.style.top = Math.max(0, top / 2.12 - 2) + '%';
      tooltip.hidden = false;
    };
    const hide = () => { tooltip.hidden = true; };
    shape.addEventListener('pointerenter', show);
    shape.addEventListener('pointerleave', hide);
    shape.addEventListener('focus', show);
    shape.addEventListener('blur', hide);
    shape.addEventListener('click', show);
    shape.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); });
  };
  for (let i = 0; i <= 5; i++) {
    if (bars && i === 5) break;
    const value = yMax * i / (bars ? 4 : 5);
    draw('line', { x1: 75, x2: 925, y1: y(value), y2: y(value), stroke: i ? '#e0e9f5' : '#aabbd0' });
    draw('text', { x: 65, y: y(value) + 4, 'text-anchor': 'end' }, number.format(value / divisor) + unit);
  }
  const axis = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', ...(daily
    ? { day: '2-digit', month: '2-digit' } : { hour: '2-digit', minute: '2-digit' }) });
  const skip = Math.max(1, Math.ceil((rows.length - 1) / 7));
  rows.forEach((row, i) => {
    if (i % skip === 0) draw('text', { x: x(i), y: 198, 'text-anchor': 'middle' }, axis.format(new Date(row.at)));
  });
  for (const [key, label, color] of keys) {
    if (!bars) {
      let d = '', connected = false;
      rows.forEach((row, i) => {
        const value = row[key];
        if (value == null) { connected = false; return; }
        d += (connected ? 'L' : 'M') + x(i) + ',' + y(value);
        connected = true;
      });
      draw('path', { d, fill: 'none', stroke: color, 'stroke-width': 2.6 });
    }
    rows.forEach((row, i) => {
      const value = row[key];
      if (value == null) return;
      const top = y(value);
      const barWidth = Math.min(80, spacing * 0.67);
      const shape = bars
        ? draw('rect', { x: x(i) - barWidth / 2, y: value ? top : bottom - 2, width: barWidth,
            height: Math.max(2, bottom - top), rx: 3, fill: color })
        : draw('circle', { cx: x(i), cy: top, r: 3.5, fill: color });
      target(shape, i, top, label, value);
    });
  }
  const legend = element('div', null, 'history-legend');
  for (const [, label, color] of keys) {
    const item = element('span', label);
    item.style.setProperty('--series', color);
    legend.append(item);
  }
  holder.append(shell, legend);
  return holder;
}

export function mountHistory(root) {
  root.innerHTML = `<div class="history-heading history-top">
    <h2 class="history-title">Lịch sử &amp; Thống kê</h2>
    <label>Nguồn <select data-source><option value="LIVE">LIVE</option><option value="DEMO">DEMO</option></select></label>
    <label>Thời gian <select data-period></select></label>
    <button type="button" data-refresh aria-label="Làm mới" title="Làm mới"></button></div>
    <p role="status" class="history-muted" data-info></p>
    <div class="history-kpis" data-kpi></div><div data-charts></div>
    <section class="history-chart"><div class="history-heading">
    <h3 class="history-title">Nhật ký sự kiện</h3>
    <label><span class="history-sr">Loại sự kiện</span><select data-category></select></label>
    <label><span class="history-sr">Tìm kiếm</span><input data-query maxlength="100" type="search" placeholder="Tìm sự kiện"></label>
    <button type="button" data-csv>Xuất CSV</button></div>
    <p data-event-status role="status" class="history-muted"></p>
    <div class="history-scroll"><table><thead><tr><th>Thời gian (UTC+7)</th><th>Sự kiện</th><th>Hố (v2) / thang cũ (v1)</th><th>Chi tiết</th></tr></thead><tbody></tbody></table></div>
    <button type="button" data-more hidden>Xem thêm</button></section>`;
  const q = selector => root.querySelector(selector);
  q('h2').prepend(icon(ChartNoAxesColumnIncreasing));
  q('h3').prepend(icon(List));
  q('[data-refresh]').append(icon(RefreshCw));
  q('[data-csv]').prepend(icon(Download));
  Object.entries(rangeOptions).forEach(([value, label]) => q('[data-period]').add(new Option(label, value)));
  Object.entries(categories).forEach(([value, label]) => q('[data-category]').add(new Option(label, value)));
  q('[data-period]').value = '7d';
  let filter, next, refresh, list, timer;
  const info = q('[data-info]'), eventStatus = q('[data-event-status]'), body = q('tbody');
  const more = q('[data-more]'), csv = q('[data-csv]');
  const eventFilter = () => ({ ...filter, category: q('[data-category]').value, q: q('[data-query]').value.trim() });

  async function loadEvents(append = false) {
    if (!filter) return;
    list?.abort();
    const pending = list = new AbortController();
    if (!append) { next = null; body.replaceChildren(); }
    more.hidden = true;
    csv.disabled = true;
    eventStatus.textContent = 'Đang tải sự kiện…';
    try {
      const args = eventFilter();
      let cursor = append ? next : null;
      let visible;
      do {
        const result = await read('events', { ...args, ...(cursor && { cursor }) }, pending.signal);
        cursor = result.nextCursor;
        visible = result.items.filter(item => showEvent(item, args.category));
      } while (cursor && !visible.length);
      if (pending.signal.aborted) return;
      next = cursor;
      for (const record of visible) {
        const row = element('tr');
        const [pictogram, color] = eventStyle(record);
        const badge = element('span', record.label, 'history-event ' + color);
        badge.prepend(icon(pictogram));
        row.append(element('td', dateTime.format(new Date(record.at))));
        row.insertCell().append(badge);
        row.append(element('td', record.water == null ? '—' : pct(record.water) + (record.details?.schemaVersion === 2 ? ' · v2' : ' · v1')), element('td', eventDetails(record)));
        body.append(row);
      }
      eventStatus.textContent = body.children.length ? '' : 'Chưa có sự kiện trong khoảng đã chọn.';
      more.hidden = !next;
      csv.disabled = !body.children.length;
    } catch (error) {
      if (!pending.signal.aborted) eventStatus.textContent = error.message;
    }
  }

  async function reload() {
    refresh?.abort(); list?.abort();
    const pending = refresh = new AbortController();
    filter = null;
    info.textContent = 'Đang tải lịch sử…';
    body.replaceChildren(); more.hidden = true; csv.disabled = true;
    q('[data-kpi]').replaceChildren(); q('[data-charts]').replaceChildren();
    const args = { period: q('[data-period]').value, source: q('[data-source]').value };
    try {
      const data = await read('statistics', args, pending.signal);
      if (pending.signal.aborted) return;
      filter = { ...args, from: data.from, to: data.to };
      info.textContent = !data.samples ? 'Chưa có mẫu ' + args.source + ' trong khoảng đã chọn.'
        : data.observedMs < data.rangeMs - 10000 ? 'Dữ liệu chưa đầy đủ trong khoảng đã chọn.' : '';
      if (data.samples) info.textContent += data.schemaVersion===2
        ? ' V2 · % đầy hố thu · Cao nhất '+(data.maxHeightCm??'—')+' cm từ đáy · '+data.legacySamples+' mẫu v1 tách riêng.'
        : ' V1 · % theo thang cũ, chưa quy đổi.';
      q('[data-kpi]').append(...fields.map(([key, label, format, pictogram, color]) => {
        const kpi = element('div', null, 'history-kpi ' + color);
        const emblem = element('span', null, 'history-emblem');
        emblem.append(icon(pictogram));
        const content = element('div', null, 'history-value');
        const title = data.schemaVersion === 2 ? label.replace('Mực nước', 'Độ đầy hố') : label;
        content.append(element('span', title), element('strong', data.samples ? format(data[key]) : '—'));
        kpi.append(emblem, content);
        return kpi;
      }));
      const daily = data.rangeMs > 86400000;
      const samples = data.buckets.map(bucket => ({ ...bucket, pumpMs: bucket.observedMs ? bucket.pumpMs : null }));
      q('[data-charts]').append(plot(samples, daily, false, data.schemaVersion === 2), plot(samples, daily, true));
      await loadEvents();
    } catch (error) {
      if (!pending.signal.aborted) info.textContent = error.message + ' Chọn Làm mới để thử lại.';
    }
  }

  q('[data-refresh]').onclick = reload;
  q('[data-period]').onchange = reload;
  q('[data-source]').onchange = reload;
  q('[data-category]').onchange = () => loadEvents();
  q('[data-query]').oninput = () => { clearTimeout(timer); timer = setTimeout(loadEvents, 280); };
  more.onclick = () => loadEvents(true);
  csv.disabled = true;
  csv.onclick = async () => {
    csv.disabled = true;
    const snapshot = eventFilter();
    const cell = value => {
      const text = String(value ?? '');
      return '"' + (/^[=+@\-\t\r]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"';
    };
    const records = ['Thời gian UTC,Loại,Sự kiện,Đầy hố thu v2 hoặc thang cũ v1 (%),Chi tiết'];
    try {
      let cursor;
      do {
        const page = await read('events', { ...snapshot, limit: 200, ...(cursor && { cursor }) });
        for (const row of page.items.filter(item => showEvent(item, snapshot.category))) {
          records.push([row.at, row.code, row.label, row.water, eventDetails(row)].map(cell).join(','));
        }
        cursor = page.nextCursor;
        if (cursor && records.length > 10000) throw new Error('Phạm vi CSV quá lớn. Chọn khoảng thời gian ngắn hơn.');
      } while (cursor);
      const link = element('a');
      link.href = URL.createObjectURL(new Blob(['\uFEFF' + records.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
      link.download = 'iot-live-events.csv';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch (error) { eventStatus.textContent = error.message; }
    finally { csv.disabled = !body.children.length; }
  };
  return reload;
}
