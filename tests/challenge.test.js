import test from 'node:test';
import assert from 'node:assert/strict';
import { encode, decode, merge, standings, total, cleanName, LINK_LIMIT, LinkError, roundKey } from '../src/challenge/codec.js';
import { newRound, newRun, turn, endHole, checkRun } from '../src/challenge/round.js';
import { HOLES } from '../src/sim/holes/index.js';
import { buildCourse } from '../src/sim/course.js';
import { conditions, playHoleNow } from '../src/sim/play.js';
import { CLUBS, PUTTER, YD } from '../src/sim/clubs.js';
import { canSpin } from '../src/sim/ball.js';
import { rng } from '../src/sim/dmath.js';

const courses = HOLES.map(buildCourse);
/** Someone who aims at the pin, badly. Returns real shots and the score they really made. */
function golfer(id, name, round, R, t) {
  const shots = [], scores = [], ends = [];
  for (const h of round.holes) {
    const course = courses[h.h], env = conditions(HOLES[h.h], h), list = []; let r = { ball: { x: 0, z: 0 }, done: false };
    while (!r.done) {
      const b = r.ball, d = Math.hypot(env.pin.x - b.x, env.pin.z - b.z), putt = course.surface(b.x, b.z) === 2, tgt = d > 250 ? [-2, -262] : [env.pin.x, env.pin.z];
      const a = Math.round((Math.atan2(tgt[0] - b.x, -(tgt[1] - b.z)) / 6.283185) * 65536 + (R() - 0.5) * (putt ? 300 : 500)); let c = 1; for (let i = 1; i < PUTTER; i++) if (CLUBS[i].carry * YD >= d * 0.95) c = i; if (!list.length) c = 0;
      list.push(putt ? [PUTTER, a, Math.min(4000, Math.round(d * 100 + 35)), 0, 0] : [c, a, Math.max(80, Math.min(1000, Math.round((d / (CLUBS[c].carry * YD)) * 960))), Math.round((R() - 0.5) * 500), canSpin(c) ? Math.floor(R() * 3) : 0]);
      r = playHoleNow(course, env, list.map(([c, a, p, k, s]) => ({ c, a, p, k, s })));
    }
    shots.push(list); scores.push(r.strokes); ends.push(r.ball);
  }
  return { id, name, color: id % 8, t, scores, shots, ends };
}
const strip = ({ ends, ...q }) => q;
const R = rng(77), round = newRound(rng(5), 123456), five = ['Sam', 'Jo\u00e9', 'Priya', 'Al \u26f3', 'Wm'].map((n, i) => golfer(1000 + i * 37, n, round, R, 500000 + i * 90));

test('a round survives the trip through a link, and ghosts finish exactly where the shots did', () => {
  const d = decode(encode(round, five.map(strip))); assert.deepEqual(d.round, round); assert.deepEqual(d.results, five.map(strip));
  d.results.forEach((q, i) => q.shots.forEach((list, h) => { const def = round.holes[h], r = playHoleNow(courses[def.h], conditions(HOLES[def.h], def), list.map(([c, a, p, k, s]) => ({ c, a, p, k, s }))); assert.equal(r.strokes, q.scores[h]); assert.deepEqual(r.ball, five[i].ends[h]); assert.ok(r.done && !r.extra); }));
  for (const n of [1, 2, 5]) console.log(n, 'players:', encode(round, five.slice(0, n).map(strip)).length, 'characters');
});

test('five players opening links in any order, twice over, all see the same board', () => {
  const boards = new Set(), link = (list) => encode(round, list), one = five.map((q) => link([strip(q)]));
  const orders = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => orders([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r])));
  for (const o of orders([0, 1, 2, 3, 4])) { let mine = []; for (const i of [...o, o[2], o[0]]) mine = merge(mine, decode(one[i]).results); assert.equal(mine.length, 5); boards.add(JSON.stringify(standings(mine))); }
  assert.equal(boards.size, 1);
  // Chains: each person's link carries everything their phone knows.
  let chain = []; for (const q of five) { chain = merge(chain, [strip(q)]); chain = decode(link(chain)).results; } assert.equal(JSON.stringify(standings(chain)), [...boards][0]);
});

test('only the first finished round counts, and a ghost is never lost to a copy without one', () => {
  const a = strip(five[0]), later = { ...a, t: a.t + 50, scores: [1, 1, 1] }, bare = { ...a, shots: null };
  for (const l of [[a, later, bare], [later, bare, a], [bare, a, later]]) assert.deepEqual(l.reduce((m, q) => merge(m, [q]), []), [a]);
});

test('a crowded link stays short: all scores stay, oldest ghosts go first', () => {
  const many = Array.from({ length: 20 }, (_, i) => ({ ...strip(five[i % 5]), id: i + 1, t: 1000 + i })), text = encode(round, many), back = decode(text).results;
  assert.ok(text.length <= LINK_LIMIT, 'length ' + text.length); assert.equal(back.length, 20); assert.deepEqual(back.map(total), many.map(total));
  const has = back.map((q) => !!q.shots), first = has.indexOf(true); assert.ok(first > 0 && has.slice(first).every(Boolean)); console.log('20 players:', text.length, 'characters,', has.filter(Boolean).length, 'ghosts');
});

test('damaged links are always refused, never crash and never slip through', () => {
  const text = encode(round, five.map(strip)), Q = rng(9); let n = 0;
  const refuse = (s) => { try { decode(s); } catch (e) { assert.ok(e instanceof LinkError, e.stack); n++; return; } assert.fail('accepted ' + s.slice(0, 30)); };
  for (let i = 0; i < text.length; i += 3) refuse(text.slice(0, i));
  for (let i = 0; i < 3000; i++) { const at = Math.floor(Q() * (text.length - 1)), c = 'ABCxyz019-_ %'[Math.floor(Q() * 13)]; if (text[at] !== c) refuse(text.slice(0, at) + c + text.slice(at + 1)); }
  for (const s of ['', 'z', '<script>', 'A'.repeat(500) + 'z', text + text, null, undefined]) refuse(s); assert.ok(n > 2500);
  assert.deepEqual(decode(text + '.').results.length, 5); // a full stop picked up from the message is fine
});

test('names are made safe', () => {
  assert.equal(cleanName('  Sam\u202e\u0000\n  B  '), 'Sam B'); assert.equal(cleanName('ABCDEFGHIJKLMNOP'), 'ABCDEFGHIJKL'); assert.equal(cleanName('\u200b'), ''); assert.ok(new TextEncoder().encode(cleanName('\u{1f3cc}'.repeat(20))).length < 32);
});

test('pass and play: everyone finishes each hole, starters rotate, and it can be saved anywhere', () => {
  let run = newRun('pass', round, five.slice(0, 3)); const order = []; let q;
  while ((q = turn(run))) { order.push(q.hole + ':' + q.who); run.players[q.who].shots[q.hole].push([0, 1, 2, 3, 0]); run = checkRun(JSON.parse(JSON.stringify(run))); assert.ok(run); endHole(run, q.who, 4); }
  assert.equal(order.join(' '), '0:0 0:1 0:2 1:1 1:2 1:0 2:2 2:0 2:1'); assert.equal(checkRun({ ...run, players: [{}] }), null); assert.equal(checkRun(null), null);
});

test('links already sent keep working', async () => {
  // Real links from published versions, with the scores they must replay to. Only ever add to this list.
  const fs = await import('node:fs'); const f = new URL('./sent-links.json', import.meta.url); const list = JSON.parse(fs.readFileSync(f)); assert.ok(list.length);
  for (const { link, key, ends } of list) {
    const d = decode(link); assert.equal(roundKey(d.round), key);
    d.results.forEach((q, i) => q.shots && q.shots.forEach((l, h) => { const def = d.round.holes[h], r = playHoleNow(courses[def.h], conditions(HOLES[def.h], def), l.map(([c, a, p, k, s]) => ({ c, a, p, k, s }))); assert.equal(r.strokes, q.scores[h]); assert.deepEqual([r.ball.x, r.ball.z], ends[i][h]); }));
  }
});
test('a round is any par 4, any par 3 and any par 5, all equally likely', () => {
  const Q = rng(3), seen = HOLES.map(() => 0), N = 6000;
  for (let i = 0; i < N; i++) { const r = newRound(Q, i); assert.deepEqual(r.holes.map((h) => HOLES[h.h].par), [4, 3, 5]); r.holes.forEach((h) => seen[h.h]++); }
  HOLES.forEach((h, i) => { const fair = N / HOLES.filter((q) => q.par === h.par).length; assert.ok(Math.abs(seen[i] - fair) < fair * 0.15, `${h.name} came up ${seen[i]} times`); });
  assert.equal(newRound(Q, 1, 3).holes[0].h, 3);
});

// WRITE_SENT=1 adds rounds on the newest holes. It never touches the ones already there: those are in people's messages.
if (process.env.WRITE_SENT) {
  const fs = await import('node:fs'), f = new URL('./sent-links.json', import.meta.url), list = JSON.parse(fs.readFileSync(f));
  for (const [id, ids] of [[2001, [0, 1, 2]], [2002, [3, 4, 5]], [2003, [6, 7, 8]], [2004, [10, 9, 11]], [2005, [13, 12, 14]], [2006, [16, 15, 17]]]) {
    const Q = rng(id), r = { ...newRound(rng(id), id), holes: ids.map((h, i) => ({ h, pin: i, mph: 3 + i * 3, dir: (i * 5) % 16 })) }, three = ['Sam', 'Riley', 'Jo'].map((n, i) => golfer(id + i, n, r, Q, 600000 + i));
    if (!list.some((l) => l.key === roundKey(r))) list.push({ made: 'format 1, rules 1', link: encode(r, three.map(strip), Infinity), key: roundKey(r), ends: three.map((q) => q.ends.map((b) => [b.x, b.z])) });
  }
  fs.writeFileSync(f, JSON.stringify(list, null, 1) + '\n');
}
