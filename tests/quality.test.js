import test from 'node:test';
import assert from 'node:assert/strict';
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = v), removeItem: (k) => delete store[k] };
const { createQuality, guess } = await import('../src/quality.js');
const fake = (gpu) => ({ getContext: () => ({ getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1 }), getParameter: () => gpu }) });
const run = (rate, frames = 3000, calm = true) => {
  for (const k in store) delete store[k];
  const q = createQuality({ renderer: fake('Apple GPU'), bootMs: 300, apply: (l, s) => { q0.l = l; q0.s = s; } }), q0 = { l: '', s: 1 }; q.start();
  for (let i = 0; i < frames; i++) q.frame(1 / rate(q0.l, q0.s), calm);
  return { ...q0, saved: store['tp.auto'] };
};
test('a fast phone stays on high', () => assert.deepEqual(run(() => 60), { l: 'high', s: 1, saved: undefined }));
test('a phone too slow for high settles lower and remembers it', () => { const r = run((l) => ({ high: 30, medium: 58, low: 60 })[l]); assert.equal(r.l, 'medium'); assert.equal(r.saved, 'medium'); });
test('a slow phone goes to low', () => assert.equal(run((l) => ({ high: 18, medium: 30, low: 50 })[l]).l, 'low'));
test('low power mode, stuck at 30, does not cost any quality', () => assert.deepEqual(run(() => 30), { l: 'high', s: 1, saved: undefined }));
test('nothing changes during a swing', () => assert.equal(run(() => 20, 3000, false).l, 'high'));
test('first guess by graphics chip', () => {
  assert.equal(guess('Apple GPU', 300, 4, 4), 'high'); assert.equal(guess('Adreno (TM) 740', 500, 8, 8), 'high'); assert.equal(guess('Adreno (TM) 619', 900, 8, 4), 'medium'); assert.equal(guess('Adreno (TM) 506', 900, 8, 3), 'low'); assert.equal(guess('Mali-G52', 900, 8, 4), 'medium'); assert.equal(guess('PowerVR Rogue GE8320', 1500, 8, 3), 'low');
});
