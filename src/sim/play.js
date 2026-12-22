// What a hole was like on the day, and what a list of shots did on it. Used for the player,
// for ghosts and for picking up a half-finished round, so all three always agree.
import { simulateSteps } from './ball.js';
import { dsin, dcos, TAU } from './dmath.js';

/** The physics a link was made with. If anything under src/sim changes a result, keep the old copy and add one here. */
export const RULES = 1;
export const WINDS = 16;

/** h: { h hole number, pin which cup, mph wind speed, dir wind heading in sixteenths of a turn } */
export function conditions(def, h) {
  const p = def.pins[h.pin % def.pins.length], a = (h.dir / WINDS) * TAU;
  return { pin: { x: p[0], z: -p[1] }, mph: h.mph, ang: a, wind: { x: Math.round(dsin(a) * h.mph * 447) / 1000, z: Math.round(-dcos(a) * h.mph * 447) / 1000 } };
}
export const teeBall = (def) => ({ x: def.tee.x, z: -def.tee.d, plug: false });
export const maxScore = (def) => def.par * 2;

/** Yields between slices of work. Returns every shot with its flight, and the score. */
export function* playHole(course, env, shots, each) {
  const max = maxScore(course.def), legs = []; let ball = teeBall(course.def), strokes = 0, holed = false;
  for (const s of shots) {
    if (holed || strokes >= max) return { legs, strokes, ball, holed, done: true, extra: true };
    const q = yield* simulateSteps(course, ball, s, env);
    strokes = Math.min(max, strokes + 1 + q.penalty); holed = q.holed;
    const leg = { shot: s, from: ball, path: q.path, dt: q.dt, T: (q.path.length / 3 - 1) * q.dt, end: q.end, holed, penalty: q.penalty, perfect: q.perfect, strokes };
    legs.push(leg); ball = q.end; if (each) each(leg);
    yield;
  }
  return { legs, strokes, ball, holed, done: holed || strokes >= max, extra: false };
}
export function playHoleNow(course, env, shots) { const g = playHole(course, env, shots); let r; do r = g.next(); while (!r.done); return r.value; }
