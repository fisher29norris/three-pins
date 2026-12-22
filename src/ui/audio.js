// Every sound is synthesised here, so there is nothing to download or license.
let ctx, out, dry, wet, amb, gal, noiseBuf, muted = false;
const bank = {};
try { muted = localStorage.getItem('tp.mute') === '1'; } catch {}
const LEVEL = 0.95;

export const isMuted = () => muted;
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('tp.mute', m ? '1' : '0'); } catch {}
  if (out) out.gain.setTargetAtTime(m ? 0 : LEVEL, ctx.currentTime, 0.02);
}
const noise = (c, sec) => { const b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
/** Browsers only allow sound after a touch, so call this from one. */
export function unlock() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      out = ctx.createGain(); out.gain.value = muted ? 0 : LEVEL;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 5; comp.attack.value = 0.002;
      out.connect(comp); comp.connect(ctx.destination);
      dry = ctx.createGain(); dry.connect(out); amb = ctx.createGain(); amb.gain.value = 0; amb.connect(out); gal = ctx.createGain(); gal.connect(out);
      // The open air: a short, soft echo off the trees.
      wet = ctx.createGain(); wet.gain.value = 0.3; const cv = ctx.createConvolver(), sr = ctx.sampleRate, ir = ctx.createBuffer(2, sr * 1.3, sr);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, e = t < 0.018 ? 0 : Math.exp(-t * 5.5) + (Math.abs(t - 0.13 - c * 0.02) < 0.004 ? 1.6 : 0) + (Math.abs(t - 0.27 + c * 0.015) < 0.006 ? 0.9 : 0); lp += (Math.random() * 2 - 1 - lp) * (0.5 * Math.exp(-t * 2.2) + 0.06); d[i] = lp * e; } }
      cv.buffer = ir; dry.connect(wet); gal.connect(wet); wet.connect(cv); cv.connect(out);
      noiseBuf = noise(ctx, 1);
      prepareSounds();
    }
    if (ctx.state !== 'running') ctx.resume();
  } catch (e) { console.warn(e); ctx = null; }
}
export function sleep(on) { if (ctx) on ? ctx.suspend() : ctx.resume(); }

function env(g, at, peak, dur, attack = 0.001) {
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + attack + dur);
}
const pan = (node, x, to) => { if (x && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = x; node.connect(p); p.connect(to); } else node.connect(to); };
function hiss(freq, q, peak, dur, { type = 'bandpass', delay = 0, to, attack, bus = dry, side = 0 } = {}) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  env(g, t, peak, dur, attack); s.connect(f); f.connect(g); pan(g, side, bus || dry);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + (attack || 0) + 0.1);
}
function tone(freq, peak, dur, { type = 'sine', to, delay = 0, attack, bus = dry, side = 0 } = {}) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  env(g, t, peak, dur, attack); o.connect(g); pan(g, side, bus || dry); o.start(t); o.stop(t + dur + (attack || 0) + 0.1);
}

/* ------------------------------------------------------------- the gallery */
/** Crowd recordings are "sung" once by the audio thread in the background, then replayed. */
export function prepareSounds() {
  const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OC || bank.busy) return; bank.busy = true;
  const make = (name, sec, build) => {
    const c = new OC(2, 32000 * sec, 32000), m = c.createGain(); m.connect(c.destination); build(c, m, noise(c, 1));
    c.oncomplete = (e) => { const b = e.renderedBuffer; let p = 0; for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < d.length; i += 3) p = Math.max(p, Math.abs(d[i])); } bank[name] = { b, k: p ? 0.9 / p : 0 }; };
    const r = c.startRendering(); if (r && r.catch) r.catch(() => {});
  };
  const side = (c, node, x, m) => { if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = x; node.connect(p); p.connect(m); } else node.connect(m); };
  /** One person: a buzzy source through three mouth-shaped filters. */
  const voice = (c, m, nz, { f0, bend, start, dur, vowel, gain, breath = 0.25, attack = 0.12 }) => {
    const g = c.createGain(), o = c.createOscillator(), n = c.createBufferSource(), ng = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(), e = start + dur;
    o.type = 'sawtooth'; bend.forEach(([t, r], i) => (i ? o.frequency.linearRampToValueAtTime(f0 * r, start + dur * t) : o.frequency.setValueAtTime(f0 * r, start)));
    lfo.frequency.value = 4 + Math.random() * 3; lg.gain.value = f0 * 0.018; lfo.connect(lg); lg.connect(o.frequency);
    n.buffer = nz; n.loop = true; ng.gain.value = breath; n.connect(ng);
    g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(gain, start + attack); g.gain.linearRampToValueAtTime(gain * 0.75, start + dur * 0.55); g.gain.linearRampToValueAtTime(0, e);
    for (const [f, q, a, f2] of vowel) { const b = c.createBiquadFilter(), bg = c.createGain(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f * (0.92 + Math.random() * 0.16), start); if (f2) b.frequency.linearRampToValueAtTime(f2, e); bg.gain.value = a; o.connect(b); ng.connect(b); b.connect(bg); bg.connect(g); }
    side(c, g, Math.random() * 1.5 - 0.75, m); o.start(start); n.start(start, Math.random()); lfo.start(start); o.stop(e); n.stop(e); lfo.stop(e);
  };
  const pitch = () => (Math.random() < 0.5 ? 115 + Math.random() * 70 : 190 + Math.random() * 90);
  const AH = [[760, 5, 1], [1250, 7, 0.55], [2650, 8, 0.22]], OO = [[430, 5, 1, 330], [880, 7, 0.45, 720], [2350, 9, 0.08]], AW = [[620, 5, 1, 480], [960, 7, 0.5, 820], [2450, 9, 0.1]];
  const claps = (c, m, nz, rate, dur) => {
    const hit = []; for (let k = 0; k < 5; k++) { const n = Math.floor(c.sampleRate * 0.03), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0), w = 2 * Math.PI * (850 + k * 260) / c.sampleRate; let a = 0, z = 0; for (let i = 0; i < n; i++) { const x = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.0035)); const y = x + 1.72 * Math.cos(w) * a - 0.74 * z; z = a; a = y; d[i] = y * 0.3; } hit.push(b); }
    for (let p = 0; p < 34; p++) { const per = 0.17 + Math.random() * 0.09, first = Math.random() * 0.5, last = dur * (0.45 + Math.random() * 0.5), g = c.createGain(); g.gain.value = 0.25 + Math.random() * 0.6; side(c, g, Math.random() * 1.6 - 0.8, m); for (let t = first; t < last * rate; t += per * (0.9 + Math.random() * 0.2)) { const s = c.createBufferSource(); s.buffer = hit[p % 5]; s.playbackRate.value = 0.85 + (p % 7) * 0.05; const e = c.createGain(); e.gain.value = Math.min(1, (last * rate - t) / 0.9); s.connect(e); e.connect(g); s.start(t); } }
  };
  make('clap', 3.6, (c, m, nz) => claps(c, m, nz, 1, 3.6));
  make('cheer', 3.6, (c, m, nz) => { for (let i = 0; i < 26; i++) voice(c, m, nz, { f0: pitch() * 1.35, bend: [[0, 0.8], [0.18, 1.25], [0.6, 1.15], [1, 0.8]], start: Math.random() * 0.35, dur: 1.3 + Math.random() * 1.7, vowel: AH, gain: 0.1, breath: 0.5 }); for (let i = 0; i < 3; i++) { const o = c.createOscillator(), g = c.createGain(), t = 0.3 + i * 0.55; o.frequency.setValueAtTime(1500, t); o.frequency.linearRampToValueAtTime(2700, t + 0.16); o.frequency.linearRampToValueAtTime(1700, t + 0.42); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.035, t + 0.05); g.gain.linearRampToValueAtTime(0, t + 0.44); o.connect(g); side(c, g, i - 1, m); o.start(t); o.stop(t + 0.5); } });
  make('ooh', 1.9, (c, m, nz) => { for (let i = 0; i < 24; i++) voice(c, m, nz, { f0: pitch(), bend: [[0, 1.1], [0.2, 1.28], [1, 0.72]], start: Math.random() * 0.12, dur: 0.95 + Math.random() * 0.75, vowel: OO, gain: 0.13, attack: 0.07 }); });
  make('groan', 1.9, (c, m, nz) => { for (let i = 0; i < 20; i++) voice(c, m, nz, { f0: pitch() * 0.92, bend: [[0, 1.12], [0.3, 1], [1, 0.62]], start: Math.random() * 0.2, dur: 1 + Math.random() * 0.7, vowel: AW, gain: 0.12, attack: 0.1 }); });
  // Quiet conversation, many short syllables at once.
  make('murmur', 4, (c, m, nz) => { for (let i = 0; i < 120; i++) { const d = 0.12 + Math.random() * 0.3; voice(c, m, nz, { f0: pitch() * 0.95, bend: [[0, 1], [0.5, 1.08], [1, 0.9]], start: Math.random() * (4 - d), dur: d, vowel: [AH, OO, AW][i % 3], gain: 0.08, breath: 0.35, attack: d * 0.3 }); } });
}
function playBuf(name, vol, { rate = 1, delay = 0, loop = false, bus = gal } = {}) {
  const q = bank[name]; if (!ctx || !q) return null;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = q.b; s.loop = loop; s.playbackRate.value = rate; g.gain.value = vol * q.k; s.connect(g); g.connect(bus); s.start(ctx.currentTime + delay); return { s, g, k: q.k };
}
export const crowd = {
  /** A hush that rises as the ball closes in. */
  swell(sec, v) {
    if (muted) return; const p = playBuf('murmur', 0.0001, { loop: true }); if (!p) return; const t = ctx.currentTime;
    p.g.gain.setValueAtTime(0.02 * p.k, t); p.g.gain.exponentialRampToValueAtTime(Math.max(0.03, 0.34 * v) * p.k, t + sec); p.g.gain.setTargetAtTime(0, t + sec, 0.12); p.s.playbackRate.setValueAtTime(0.95, t); p.s.playbackRate.linearRampToValueAtTime(1.22, t + sec); p.s.stop(t + sec + 1);
  },
  cheer(v) { if (muted) return; playBuf('cheer', 0.55 * v, { rate: 0.97 + Math.random() * 0.06 }); playBuf('clap', 0.42 * v, { delay: 0.12 }); if (v > 0.8) playBuf('clap', 0.36 * v, { delay: 1.1, rate: 1.06 }); if (v > 1) playBuf('cheer', 0.45, { delay: 0.9, rate: 1.08 }); },
  clap(v) { if (muted) return; playBuf('clap', 0.42 * v); if (v > 0.65) playBuf('cheer', 0.2 * v, { delay: 0.1 }); },
  ooh(v) { if (muted) return; playBuf('ooh', 0.5 * v); playBuf('clap', 0.14 * v, { delay: 1.1 }); },
  groan(v) { if (muted) return; playBuf('groan', 0.42 * v); },
};

/* ---------------------------------------------------------------- outdoors */
let birds = 0;
/** Wind that breathes, leaves above it, and a few different birds. Call again when the wind changes. */
let air = null;
export function ambience(mph) {
  if (!ctx) return;
  if (!air) {
    const src = ctx.createBufferSource(); src.buffer = noise(ctx, 5); src.loop = true;
    const lo = ctx.createBiquadFilter(), hi = ctx.createBiquadFilter(), lg = ctx.createGain(), hg = ctx.createGain(), l1 = ctx.createOscillator(), l2 = ctx.createOscillator(), a1 = ctx.createGain(), a2 = ctx.createGain();
    lo.type = 'lowpass'; lo.frequency.value = 320; hi.type = 'bandpass'; hi.frequency.value = 3600; hi.Q.value = 0.5; l1.frequency.value = 0.11; l2.frequency.value = 0.27;
    src.connect(lo); src.connect(hi); lo.connect(lg); hi.connect(hg); lg.connect(amb); hg.connect(amb); l1.connect(a1); a1.connect(lg.gain); l2.connect(a2); a2.connect(hg.gain); src.start(); l1.start(); l2.start(); air = { lg, hg, a1, a2 };
    amb.gain.setTargetAtTime(1, ctx.currentTime, 1.2);
  }
  const t = ctx.currentTime, w = Math.min(1, mph / 14), set = (p, v) => p.setTargetAtTime(v, t, 0.5);
  set(air.lg.gain, 0.05 + 0.14 * w); set(air.a1.gain, 0.02 + 0.08 * w); set(air.hg.gain, 0.006 + 0.026 * w); set(air.a2.gain, 0.003 + 0.016 * w);
  if (!birds) birds = setTimeout(sing, 900);
}
function sing() {
  const later = 1600 + Math.random() * 4800; birds = setTimeout(sing, later);
  if (!ctx || muted || ctx.state !== 'running' || document.hidden) return;
  const side = Math.random() * 1.6 - 0.8, v = 0.012 + Math.random() * 0.02, k = Math.random(), o = { bus: amb, side, attack: 0.012 };
  if (k < 0.35) { const f = 3300 + Math.random() * 900, n = 3 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) tone(f * (i % 2 ? 0.86 : 1), v, 0.09, { ...o, to: f * (i % 2 ? 0.95 : 1.12), delay: i * 0.13 }); }
  else if (k < 0.65) { const f = 4600 + Math.random() * 900; for (let i = 0; i < 9; i++) tone(f, v * 0.7 * (1 - i / 12), 0.035, { ...o, to: f * 0.8, delay: i * 0.058 }); }
  else if (k < 0.88) { const f = 2300 + Math.random() * 500; tone(f, v, 0.22, { ...o, to: f * 1.22, attack: 0.04 }); tone(f * 1.1, v, 0.32, { ...o, to: f * 0.82, delay: 0.3, attack: 0.04 }); }
  else for (let i = 0; i < 3; i++) tone(i % 3 === 0 ? 480 : 430, v * 1.5, i === 1 ? 0.42 : 0.24, { ...o, delay: [0, 0.36, 0.95][i], attack: 0.05 }); // a wood pigeon, far off
}

export const sfx = {
  strike({ power, quality, club, surface }) {
    const p = 0.35 + 0.65 * Math.min(1, power);
    if (club === 'putter') { tone(1150, 0.16 * p, 0.05); tone(420, 0.34 * p, 0.06, { to: 260 }); tone(2380, 0.05 * p, 0.09); hiss(2600, 1, 0.13 * p, 0.02); return; }
    hiss(700, 0.7, 0.24 * p, 0.13, { attack: 0.03 });
    if (surface === 'sand') { hiss(900, 0.6, 0.95 * p, 0.26, { to: 300 }); hiss(3800, 0.8, 0.34 * p, 0.2); hiss(5600, 0.6, 0.12 * p, 0.4, { delay: 0.12 }); tone(130, 0.55 * p, 0.12, { to: 60 }); if (quality === 'perfect') { tone(2640, 0.16, 0.5, { delay: 0.012 }); tone(3960, 0.07, 0.7, { delay: 0.012 }); } return; }
    if (quality === 'mishit') { tone(210, 0.75 * p, 0.09, { type: 'triangle', to: 90 }); hiss(1300, 1.2, 0.6 * p, 0.07); tone(640, 0.15 * p, 0.13, { type: 'square', to: 420 }); tone(933, 0.06 * p, 0.2, { type: 'triangle', to: 880 }); return; }
    const wood = club === 'wood';
    // Low thump of the turf, the crack of contact, then the ring of the club head.
    tone(wood ? 330 : 190, 0.85 * p, wood ? 0.09 : 0.07, { to: wood ? 150 : 70 }); tone(wood ? 95 : 75, 0.5 * p, 0.13, { to: 45 });
    hiss(wood ? 2300 : 3100, 1.4, 0.85 * p, wood ? 0.045 : 0.032); hiss(6500, 0.8, 0.22 * p, 0.014);
    for (const [f, a, d] of wood ? [[1380, 0.17, 0.14], [2210, 0.07, 0.2], [3480, 0.03, 0.16]] : [[2050, 0.15, 0.07], [3270, 0.05, 0.1]]) tone(f, a * p, d, { type: 'triangle' });
    if (!wood) hiss(420, 0.8, 0.4 * p, 0.1);
    if (surface === 'rough') { hiss(1500, 0.5, 0.5 * p, 0.2, { to: 500 }); hiss(4200, 0.6, 0.16 * p, 0.24); }
    if (power > 0.3) hiss(1500, 1.1, 0.075 * p, 1.1, { delay: 0.05, to: 420, attack: 0.05 }); // the ball leaving
    if (quality === 'perfect') { tone(2640, 0.2, 0.55, { delay: 0.012 }); tone(3960, 0.09, 0.8, { delay: 0.012 }); tone(5280, 0.035, 0.9, { delay: 0.012 }); tone(88, 0.65, 0.22, { to: 46 }); }
  },
  bounce(v, s) {
    const p = Math.min(1, v / 14);
    if (s === 'sand') { hiss(700, 0.6, 0.55 * p + 0.1, 0.16, { to: 260 }); hiss(3400, 0.7, 0.2 * p, 0.12); return; }
    tone(s === 'green' ? 150 : 115, 0.6 * p, 0.09, { to: 55 }); hiss(s === 'rough' ? 1100 : 600, 0.7, 0.3 * p, 0.07); if (s === 'rough') hiss(3600, 0.6, 0.14 * p, 0.13);
  },
  splash(v) { const p = Math.min(1, 0.35 + v / 25); tone(300, 0.5 * p, 0.16, { to: 60 }); hiss(1200, 0.5, 0.8 * p, 0.55, { to: 380 }); hiss(4200, 0.6, 0.3 * p, 0.8, { delay: 0.05 }); for (let i = 0; i < 9; i++) { const f = 480 + Math.random() * 900; tone(f, 0.06, 0.06, { to: f * 1.7, delay: 0.18 + i * 0.07 + Math.random() * 0.05, side: Math.random() - 0.5 }); } },
  leaves() { for (let i = 0; i < 7; i++) hiss(2400 + Math.random() * 3000, 0.7, 0.2, 0.09, { delay: i * 0.045, side: Math.random() - 0.5 }); },
  trunk() { tone(310, 0.75, 0.1, { type: 'triangle', to: 150 }); tone(620, 0.2, 0.05, { type: 'triangle' }); hiss(1000, 1, 0.45, 0.05); },
  pin() { for (const [f, a, d] of [[1240, 0.3, 0.35], [1873, 0.18, 0.3], [3120, 0.08, 0.22], [418, 0.25, 0.12]]) tone(f, a, d); for (let i = 1; i < 5; i++) tone(1240, 0.1 / i, 0.05, { delay: 0.04 * i }); hiss(3000, 1, 0.28, 0.02); },
  cup() { tone(340, 0.55, 0.07, { type: 'triangle', to: 230 }); hiss(1900, 2, 0.2, 0.02); [0.07, 0.14, 0.19, 0.23].forEach((d, i) => { tone(560 - i * 40, 0.3 / (i + 1), 0.07, { type: 'triangle', delay: d }); tone(1130 - i * 60, 0.08 / (i + 1), 0.05, { delay: d }); hiss(1500, 2, 0.18 / (i + 1), 0.025, { delay: d }); }); },
  lip() { hiss(1700, 2, 0.18, 0.12, { to: 900 }); tone(500, 0.16, 0.05); tone(420, 0.1, 0.05, { delay: 0.06 }); },
  tick() { tone(900, 0.045, 0.02, { type: 'triangle' }); },
  mark() { tone(1180, 0.12, 0.09, { type: 'triangle' }); tone(1770, 0.05, 0.12); },
  lock() { tone(520, 0.1, 0.05, { type: 'triangle', to: 700 }); },
  tap() { tone(620, 0.09, 0.05, { type: 'triangle' }); },
  good() { [523, 659, 784, 1047].forEach((f, i) => { tone(f, 0.12, 0.4, { type: 'triangle', delay: i * 0.09 }); tone(f * 2, 0.03, 0.3, { delay: i * 0.09 }); }); },
};
/** Vibration where the phone supports it (Android). iPhones ignore this. */
export function buzz(p) { if (!muted) try { navigator.vibrate && navigator.vibrate(p); } catch {} }
export const __bank = bank;
