import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { mountTelegramSettings } from '../src/telegram-settings.js';

test('Telegram card renders status and saves both switches without setup or test controls', async t => {
  const elements = new Map(['status', 'delivery', 'message', 'enabled', 'demo'].map(name => [
    `[data-${name}]`, { addEventListener(event, handler) { this[event] = handler; } },
  ]));
  const panel = { querySelector: selector => elements.get(selector) ?? null };
  const originalDocument = globalThis.document;
  globalThis.document = { createElement: () => panel };
  t.after(() => { globalThis.document = originalDocument; });
  t.mock.method(globalThis, 'setInterval', () => {});

  const result = { lastResult: 'API_ACCEPTED' };
  let snapshot = {
    enabled: true, demoEnabled: false, revision: 1, csrfToken: 'test-csrf',
    service: { state: 'READY', transportConfigured: true, live: result, demo: result, test: result },
  };
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (path, { method, body }) => {
    calls.push({ path, method });
    if (body) {
      const changes = JSON.parse(body);
      assert.equal(changes.revision, snapshot.revision);
      snapshot = { ...snapshot, ...changes, revision: snapshot.revision + 1 };
    }
    return { ok: true, json: async () => snapshot };
  });

  assert.equal(mountTelegramSettings(), panel);
  await setImmediate();
  assert.doesNotMatch(panel.innerHTML, /data-test|data-bot|<details>/);
  assert.equal(elements.get('[data-status]').textContent, 'Sẵn sàng');
  assert.match(elements.get('[data-delivery]').textContent, /LIVE.*DEMO/);
  const live = elements.get('[data-enabled]');
  const demo = elements.get('[data-demo]');
  assert.equal(live.disabled, false);
  demo.checked = true;
  await demo.change();
  live.checked = false;
  await live.change();
  assert.deepEqual([snapshot.enabled, snapshot.demoEnabled], [false, true]);
  assert.equal(elements.get('[data-message]').textContent, 'Đã lưu cấu hình Telegram.');
  assert.deepEqual(calls.map(({ method }) => method), ['GET', 'PUT', 'PUT']);
  assert.ok(calls.every(({ path }) => path === '/api/notifications/settings'));
});
