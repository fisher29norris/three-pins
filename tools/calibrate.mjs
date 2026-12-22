// Solves the ball speed for every club and power so "60% power" means 60% of the distance.
// Re-running this changes how the game plays, so only do it before links are in the wild.
import fs from 'node:fs';
const f = new URL('../src/sim/clubspeeds.json', import.meta.url);
if (!fs.existsSync(f)) fs.writeFileSync(f, JSON.stringify(Array(14).fill(Array(14).fill(0))));
const { CLUBS, NODES, YD } = await import('../src/sim/clubs.js');
const { rawCarry } = await import('./rawcarry.mjs');
const out = CLUBS.map((c) => {
  if (!c.carry) return NODES.map(() => 0);
  const solve = (target, full) => {
    let a = 0, b = 1;
    while (rawCarry(c, b, full || b) < target && b < 120) { a = b; b += 1; }
    for (let i = 0; i < 50; i++) { const m = (a + b) / 2; rawCarry(c, m, full || m) < target ? (a = m) : (b = m); }
    return (a + b) / 2;
  };
  const full = solve(c.carry * YD);
  return NODES.map((p) => (p ? +solve(c.carry * YD * p, full).toFixed(5) : 0));
});
fs.writeFileSync(f, JSON.stringify(out));
CLUBS.forEach((c, i) => console.log(c.name, out[i][12], out[i][13]));
