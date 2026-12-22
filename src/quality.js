// Low, medium and high. Only scenery, shadows, reflections, particles and sharpness change.
export const LEVELS = {
  low: { name: 'Low', scale: 1.35, grass: 0.16, leaves: 0.55, plants: 0.3, particles: 0.45, shadow: 1024, mirror: 0 },
  medium: { name: 'Medium', scale: 1.7, grass: 0.5, leaves: 0.68, plants: 0.7, particles: 0.75, shadow: 2048, mirror: 128 },
  high: { name: 'High', scale: 2, grass: 1, leaves: 1, plants: 1, particles: 1, shadow: 4096, mirror: 256 },
};
const ORDER = ['low', 'medium', 'high'];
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

export function createQuality({ renderer, bootMs, apply }) {
  let choice = ORDER.includes(get('tp.gfx')) ? get('tp.gfx') : 'auto', level = 'high', soft = 1;
  let sum = 0, count = 0, bad = 0, trial = null, settled = false;
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'), gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  const auto = () => (ORDER.includes(get('tp.auto')) ? get('tp.auto') : guess(gpu, bootMs));
  const set = (l, s = 1) => { level = l; soft = s; apply(l, s); sum = count = bad = 0; };
  return {
    gpu, get choice() { return choice; }, get level() { return level; },
    start() { set(choice === 'auto' ? auto() : choice); },
    choose(q) { choice = q; put('tp.gfx', q === 'auto' ? null : q); trial = null; settled = false; set(q === 'auto' ? auto() : q); },
    reset() { sum = count = 0; },
    /** Called for each drawn frame. Changes wait for a calm moment, never mid-swing or mid-flight. */
    frame(dt, calm) {
      if (settled || dt > 0.25) return;
      sum += dt;
      if (++count < 50) return;
      const avg = sum / count; sum = count = 0;
      if (avg < 1 / 43) { bad = 0; if (trial) { if (choice === 'auto' && trial.level !== level) put('tp.auto', level); trial = null; } return; }
      // One slow spell can be anything. Two in a row is the phone.
      if (++bad < 2 && !trial) return;
      if (!calm) return;
      if (trial && avg > trial.avg * 0.9 && trial.level !== level) {
        // Lighter graphics changed nothing, so something else sets the pace, such as low power mode. Put them back.
        const t = trial; trial = null; settled = true; set(t.level, t.soft); return;
      }
      trial = trial && trial.level !== level ? null : trial || { avg, level, soft };
      const i = ORDER.indexOf(level);
      if (choice === 'auto' && i > 0 && soft < 0.9) set(ORDER[i - 1]); else if (soft > 0.65) set(level, soft * 0.8); else settled = true;
    },
  };
}
/** Read before the picture is created, because edge smoothing can't be switched later. */
createQuality.saved = () => get('tp.gfx') || get('tp.auto') || '';
