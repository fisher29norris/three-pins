// Low, medium and high. Only scenery, shadows, reflections, particles and sharpness change.
export const LEVELS = {
  low: { name: 'Low', scale: 1.35, grass: 0.16, leaves: 0.55, plants: 0.3, particles: 0.45, shadow: 1024, mirror: 0 },
  medium: { name: 'Medium', scale: 1.7, grass: 0.5, leaves: 0.68, plants: 0.7, particles: 0.75, shadow: 2048, mirror: 128 },
  high: { name: 'High', scale: 2, grass: 1, leaves: 1, plants: 1, particles: 1, shadow: 4096, mirror: 256 },
};
const ORDER = ['low', 'medium', 'high'];
/** From heaviest to lightest. The second number softens the picture slightly, the cheapest and least visible saving. */
const STEPS = [['high', 1], ['high', 0.84], ['medium', 0.92], ['medium', 0.78], ['low', 0.94], ['low', 0.78], ['low', 0.66]];
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };

/** Best first guess from the graphics chip's name and how long the course took to build. */
export function guess(gpu, bootMs, cores = navigator.hardwareConcurrency || 4, memory = navigator.deviceMemory || 4) {
  let n = bootMs < 950 ? 2 : bootMs < 1900 ? 1 : 0;
  const m = /Adreno \(TM\) (\d)(\d)/.exec(gpu);
  if (m) n = Math.min(n, +m[1] >= 7 || (+m[1] === 6 && +m[2] >= 4) ? 2 : +m[1] === 6 ? 1 : 0);
  if (/Mali-(4|T)|Mali-G(31|51|52|57)|PowerVR/.test(gpu)) n = Math.min(n, /G57|G52/.test(gpu) ? 1 : 0);
  if (/SwiftShader|llvmpipe|Software/i.test(gpu)) n = 0;
  if (memory <= 3 || cores <= 4) n = Math.min(n, 1 + (/Apple/.test(gpu) ? 1 : 0));
  return ORDER[n];
}

export const LATE = 1 / 48; // a frame that missed its turn on a 60 a second screen
const WINDOW = 45, ALLOWED = 0.1;
const saved = () => { const s = get('tp.step'); return s !== null && STEPS[+s] ? +s : -1; };

export function createQuality({ renderer, bootMs, apply }) {
  let choice = ORDER.includes(get('tp.gfx')) ? get('tp.gfx') : 'auto', step = 0;
  let sum = 0, count = 0, late = 0, bad = 0, slow = null, trial = null, settled = false;
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'), gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  const first = (l) => STEPS.findIndex((s) => s[0] === l), auto = () => (saved() >= 0 ? saved() : first(guess(gpu, bootMs)));
  const set = (n) => { step = n; sum = count = late = bad = 0; slow = null; apply(STEPS[n][0], choice === 'auto' ? STEPS[n][1] : n === first(choice) ? 1 : STEPS[n][1]); };
  const start = () => { trial = null; settled = false; set(choice === 'auto' ? auto() : first(choice)); };
  return {
    gpu, get choice() { return choice; }, get level() { return STEPS[step][0]; }, get step() { return step; },
    start, choose(q) { choice = q; put('tp.gfx', q === 'auto' ? null : q); if (q === 'auto') put('tp.step', null); start(); },
    reset() { sum = count = late = 0; },
    /** Called for each drawn frame. Counts late frames all the time, but changes wait for a calm moment, never mid-swing or mid-flight. */
    frame(dt, calm) {
      if (settled || dt > 0.25) return;
      sum += dt; if (dt > LATE) late++;
      if (++count >= WINDOW) {
        const avg = sum / count, share = late / count; sum = count = late = 0;
        if (share <= ALLOWED) { bad = 0; slow = null; if (trial) { if (choice === 'auto') put('tp.step', step); trial = null; } } else { bad++; slow = { avg, share }; }
      }
      // One slow spell can be anything. Two in a row is the phone.
      if (!slow || !calm || bad < (trial ? 1 : 2)) return;
      if (trial && slow.avg > trial.avg * 0.94 && slow.share > trial.share * 0.7) {
        // Two steps lighter and no quicker: something else sets the pace, such as low power mode. Put the picture back.
        if (trial.tries >= 2) { const t = trial; trial = null; set(t.step); settled = true; return; }
      } else trial = null;
      const next = STEPS[step + 1]; if (!next || (choice !== 'auto' && next[0] !== choice)) { if (choice === 'auto') put('tp.step', step); settled = true; return; }
      trial = trial ? { ...trial, tries: trial.tries + 1 } : { ...slow, step, tries: 1 }; set(step + 1);
    },
  };
}
/** Read before the picture is created, because edge smoothing can't be switched later. */
createQuality.saved = () => get('tp.gfx') || (saved() >= 0 ? STEPS[saved()][0] : '');
