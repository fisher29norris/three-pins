// Same flight maths as ball.js on flat ground with no wind.
export function rawCarry(c, sp, full) {
  const KD = 0.0039, KS = 0.0001, KL = 0.00074, KC = 0.079, DT = 1 / 240, G = 9.81;
  const l = (c.loft * Math.PI) / 180;
  let x = 0, y = 0.001, vx = Math.cos(l) * sp, vy = Math.sin(l) * sp, w = c.spin * (sp / full);
  for (let i = 0; i < 9999; i++) {
    const s = Math.hypot(vx, vy);
    const kd = KD * s + KS * Math.min(w, 900), kl = KL / (1 + (KC * w) / (s + 0.01));
    const ax = -kd * vx - kl * w * vy, ay = -G - kd * vy + kl * w * vx;
    vx += ax * DT; vy += ay * DT; w *= 1 - 0.05 * DT; x += vx * DT; y += vy * DT;
    if (y <= 0) return x;
  }
  return 1e9;
}
