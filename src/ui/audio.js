// Every sound is synthesised here, so there is nothing to download or license.
let ctx, out, noiseBuf, muted = false;
try { muted = localStorage.getItem('tp.mute') === '1'; } catch {}

export const isMuted = () => muted;
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('tp.mute', m ? '1' : '0'); } catch {}
  if (out) out.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.02);
}
/** Browsers only allow sound after a touch, so call this from one. */
export function unlock() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      out = ctx.createGain(); out.gain.value = muted ? 0 : 0.9;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14;
      out.connect(comp); comp.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume();
  } catch { ctx = null; }
}
export function sleep(on) { if (ctx) on ? ctx.suspend() : ctx.resume(); }

function env(g, at, peak, dur, attack = 0.001) {
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + attack + dur);
}
function hiss(freq, q, peak, dur, { type = 'bandpass', delay = 0, to, attack } = {}) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  env(g, t, peak, dur, attack); s.connect(f); f.connect(g); g.connect(out);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.1);
}
function tone(freq, peak, dur, { type = 'sine', to, delay = 0, attack } = {}) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  env(g, t, peak, dur, attack); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.1);
}

export const sfx = {
  strike({ power, quality, club, surface }) {
    const p = 0.35 + 0.65 * Math.min(1, power);
    if (club === 'putter') { tone(1150, 0.16 * p, 0.05); tone(420, 0.3 * p, 0.06, { to: 260 }); hiss(2600, 1, 0.12 * p, 0.02); return; }
    hiss(700, 0.7, 0.22 * p, 0.13, { delay: -0 , attack: 0.03 });
    if (surface === 'sand') { hiss(900, 0.6, 0.9 * p, 0.26, { to: 300 }); hiss(3800, 0.8, 0.3 * p, 0.18); tone(130, 0.5 * p, 0.12, { to: 60 }); return; }
    if (quality === 'mishit') { tone(210, 0.7 * p, 0.09, { type: 'triangle', to: 90 }); hiss(1300, 1.2, 0.55 * p, 0.07); tone(640, 0.14 * p, 0.12, { type: 'square', to: 420 }); return; }
    const wood = club === 'wood';
    tone(wood ? 330 : 190, 0.8 * p, wood ? 0.09 : 0.07, { to: wood ? 150 : 70 });
    hiss(wood ? 2300 : 3100, 1.4, 0.75 * p, wood ? 0.045 : 0.032);
    tone(wood ? 1380 : 2050, 0.16 * p, wood ? 0.13 : 0.06, { type: 'triangle' });
    if (!wood) hiss(420, 0.8, 0.35 * p, 0.09);
    if (surface === 'rough') hiss(1500, 0.5, 0.45 * p, 0.2, { to: 500 });
    if (quality === 'perfect') { tone(2640, 0.2, 0.5, { delay: 0.012 }); tone(3960, 0.09, 0.7, { delay: 0.012 }); tone(88, 0.6, 0.2, { to: 48 }); }
  },
  bounce(v, s) {
    const p = Math.min(1, v / 14);
    if (s === 'sand') { hiss(700, 0.6, 0.55 * p + 0.1, 0.16, { to: 260 }); return; }
    tone(s === 'green' ? 150 : 115, 0.55 * p, 0.09, { to: 55 }); hiss(s === 'rough' ? 1100 : 600, 0.7, 0.28 * p, 0.07);
  },
  splash(v) { const p = Math.min(1, 0.35 + v / 25); hiss(1200, 0.5, 0.8 * p, 0.55, { to: 380 }); hiss(4200, 0.6, 0.25 * p, 0.7, { delay: 0.05 }); tone(260, 0.4 * p, 0.2, { to: 70 }); for (let i = 0; i < 4; i++) tone(480 + Math.random() * 500, 0.07, 0.07, { to: 900, delay: 0.2 + i * 0.09 }); },
  leaves() { for (let i = 0; i < 4; i++) hiss(2400 + Math.random() * 2400, 0.7, 0.2, 0.09, { delay: i * 0.05 }); },
  trunk() { tone(310, 0.7, 0.1, { type: 'triangle', to: 150 }); hiss(1000, 1, 0.4, 0.05); },
  pin() { tone(1240, 0.3, 0.35); tone(1873, 0.18, 0.28); tone(3120, 0.08, 0.2); hiss(3000, 1, 0.25, 0.02); },
  cup(v) { tone(340, 0.5, 0.07, { type: 'triangle', to: 230 }); [0.07, 0.14, 0.19].forEach((d, i) => { tone(560 - i * 40, 0.28 / (i + 1), 0.06, { type: 'triangle', delay: d }); hiss(1500, 2, 0.16 / (i + 1), 0.025, { delay: d }); }); },
  lip() { hiss(1700, 2, 0.16, 0.12, { to: 900 }); tone(500, 0.14, 0.05); },
  tick() { tone(900, 0.045, 0.02, { type: 'triangle' }); },
  mark() { tone(1180, 0.12, 0.09, { type: 'triangle' }); tone(1770, 0.05, 0.12); },
  lock() { tone(520, 0.1, 0.05, { type: 'triangle', to: 700 }); },
  tap() { tone(620, 0.09, 0.05, { type: 'triangle' }); },
  good() { [523, 659, 784].forEach((f, i) => tone(f, 0.13, 0.35, { type: 'triangle', delay: i * 0.09 })); },
};
/** Vibration where the phone supports it (Android). iPhones ignore this. */
export function buzz(p) { if (!muted) try { navigator.vibrate && navigator.vibrate(p); } catch {} }
