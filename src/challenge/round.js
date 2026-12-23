// A round being played: who has hit what, and whose turn it is. Plain data, so it can be saved after every shot.
import { HOLES, roleOf } from '../sim/holes/index.js';
import { RULES, WINDS } from '../sim/play.js';
import { ROUND, COLORS, cleanName, stamp } from './codec.js';

export function randomId(bits) { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % 2 ** bits; }

/** One hole's weather and cup. `not` lists cups already used this round. */
export function drawHole(R, h = 0, not = []) {
  const free = HOLES[h].pins.map((_, i) => i).filter((i) => !not.includes(i)), pin = free[Math.floor(R() * free.length)];
  const mph = 2 + Math.floor(R() * 12), dir = Math.floor(R() * WINDS); return { h, pin, mph, dir };
}
/** One opener, one par 3, one par 5, in that order, and always at least one of the hard ones. `open` asks for a particular opener. */
export function newRound(R, id = randomId(24), open = -1) {
  const pick = (role, hard) => { const list = HOLES.map((_, i) => i).filter((i) => roleOf(HOLES[i]) === role && (!hard || HOLES[i].hard)); return list[Math.floor(R() * list.length)]; };
  const roles = ['open', 'three', 'five'], holes = roles.map((role) => pick(role)); if (open >= 0) holes[0] = open;
  if (!holes.some((h) => HOLES[h].hard)) { const i = open >= 0 ? 1 + Math.floor(R() * 2) : Math.floor(R() * 3); holes[i] = pick(roles[i], true); }
  return { rules: RULES, id, holes: holes.map((h) => drawHole(R, h)) };
}
/** kind: 'round' counts, 'pass' is several people on one phone, 'again' is a replay for practice. */
export const newRun = (kind, round, players) => ({ kind, round, players: players.map((p) => ({ id: p.id, name: p.name, color: p.color, t: 0, scores: [], shots: Array.from({ length: ROUND }, () => []) })), at: Date.now() });

/** Whose turn on which hole. Everyone finishes a hole before the next, and a different person starts each one. */
export function turn(run) {
  const n = run.players.length;
  for (let h = 0; h < ROUND; h++) for (let i = 0; i < n; i++) { const w = (i + h) % n; if (run.players[w].scores.length <= h) return { hole: h, who: w }; }
  return null;
}
export function endHole(run, who, score) { const p = run.players[who]; p.scores.push(score); if (p.scores.length === ROUND) p.t = stamp(); run.at = Date.now(); }
export const parOf = (round, n = ROUND) => round.holes.slice(0, n).reduce((a, h) => a + HOLES[h.h].par, 0);
export const vsPar = (d) => (d === 0 ? 'Level' : `${d > 0 ? '+' : '\u2212'}${Math.abs(d)}`);

/** Saved data can be old or half-written. Returns the run only if every part makes sense. */
export function checkRun(r) {
  try {
    if (!['round', 'pass', 'again'].includes(r.kind) || r.round.rules > RULES || r.round.holes.length !== ROUND || !r.round.holes.every((h) => HOLES[h.h]?.pins[h.pin])) return null;
    if (!r.players.length || r.players.length > 4) return null;
    for (const p of r.players) if (!Number.isInteger(p.id) || !(p.color >= 0 && p.color < COLORS) || cleanName(p.name) !== p.name || p.scores.length > ROUND || p.shots.length !== ROUND || !p.shots.flat().every((s) => s.length === 5 && s.every(Number.isInteger))) return null;
    return r;
  } catch { return null; }
}
