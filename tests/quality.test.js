import test from 'node:test';
import assert from 'node:assert/strict';
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] };
const { createQuality, guess } = await import('../src/quality.js');
const fake = (gpu) => ({ getContext: () => ({ getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1 }), getParameter: () => gpu }) });
const run = (rate, frames = 4000, calm = true) => {
  for (const k in store) delete store[k];
  const at = { l: '', s: 1 }, q = createQuality({ renderer: fake('Apple GPU'), bootMs: 300, apply: (l, s) => { at.l = l; at.s = s; at.changes = (at.changes ?? -1) + 1; } }); q.start();
  for (let i = 0; i < frames; i++) q.frame(1 / rate(at.l, at.s, i), typeof calm === 'function' ? calm(i) : calm);
  return { ...at, saved: store['tp.step'] };
};
test('a fast phone stays on high', () => assert.deepEqual(run(() => 60), { l: 'high', s: 1, changes: 0, saved: undefined }));
test('a hitch now and then changes nothing', () => assert.equal(run((l, s, i) => (i % 40 === 0 ? 20 : 60)).changes, 0));
test('slightly too slow: softens the picture first and remembers it', () => { const r = run((l, s) => (l === 'high' && s === 1 ? 45 : 60)); assert.equal(r.l, 'high'); assert.ok(r.s < 1); assert.equal(r.saved, '1'); });
test('a phone too slow for high settles lower and remembers it', () => { const r = run((l) => ({ high: 30, medium: 58, low: 60 })[l]); assert.equal(r.l, 'medium'); assert.equal(r.saved, '2'); });
test('a slow phone goes to low', () => assert.equal(run((l, s) => ({ high: 18, medium: 30, low: 50 })[l] / s).l, 'low'));
test('low power mode, stuck at 30, does not cost any quality', () => { const r = run(() => 30); assert.equal(r.l, 'high'); assert.equal(r.s, 1); assert.equal(r.saved, undefined); });
test('nothing changes during a swing', () => assert.equal(run(() => 20, 3000, false).changes, 0));
test('trouble during a swing is put right at the next calm moment', () => assert.ok(run((l) => (l === 'high' ? 30 : 60), 260, (i) => i > 200).changes >= 1));
test('first guess by graphics chip', () => {
  assert.equal(guess('Apple GPU', 300, 4, 4), 'high'); assert.equal(guess('Adreno (TM) 740', 500, 8, 8), 'high'); assert.equal(guess('Adreno (TM) 619', 900, 8, 4), 'medium'); assert.equal(guess('Adreno (TM) 506', 900, 8, 3), 'low'); assert.equal(guess('Mali-G52', 900, 8, 4), 'medium'); assert.equal(guess('PowerVR Rogue GE8320', 1500, 8, 3), 'low');
});
