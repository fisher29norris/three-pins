import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { buildCourse, S } from '../src/sim/course.js';
import hole from '../src/sim/holes/old-oak.js';
import { simulate, CUP } from '../src/sim/ball.js';
import { CLUBS, PUTTER } from '../src/sim/clubs.js';
import { rng, dsin, dcos } from '../src/sim/dmath.js';

const course = buildCourse(hole);
const pin = { x: 50, z: -389 };

test('trig stays close to the real thing', () => {
  for (let x = -20; x < 20; x += 0.013) {
    assert.ok(Math.abs(dsin(x) - Math.sin(x)) < 1e-7);
    assert.ok(Math.abs(dcos(x) - Math.cos(x)) < 1e-7);
  }
});

test('nothing under src/sim uses maths that browsers disagree on', async () => {
  const fs = await import('node:fs');
  for (const f of fs.readdirSync(new URL('../src/sim', import.meta.url), { recursive: true })) {
    if (!f.endsWith('.js')) continue;
    const code = fs.readFileSync(new URL('../src/sim/' + f, import.meta.url), 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(code, /Math\.(sin|cos|tan|atan2?|asin|acos|exp|log\w*|pow|hypot|cbrt|random)|\*\*|Date|performance/, f);
  }
});

test('2000 random shots all finish somewhere sensible, twice the same', () => {
  const R = rng(5);
  const hash = crypto.createHash('sha1');
  let from = { x: 0, z: 0 };
  for (let i = 0; i < 2000; i++) {
    const env = { pin, wind: { x: (R() - 0.5) * 14, z: (R() - 0.5) * 14 } };
    const c = Math.floor(R() * CLUBS.length);
    const shot = { c, a: Math.floor(R() * 14000 - 5000), p: Math.floor(c === PUTTER ? 30 + R() * 2500 : 50 + R() * 1050), k: Math.floor(R() * 2001 - 1000) };
    const a = simulate(course, from, shot, env), b = simulate(course, from, shot, env);
    assert.deepEqual(a.end, b.end);
    assert.ok(a.path.every(Number.isFinite));
    assert.ok(a.holed || a.penalty || (a.surface !== S.WATER && a.surface !== S.OUT), JSON.stringify([from, shot, a.end, a.surface]));
    assert.ok(a.path.length / 3 / 120 < 30, 'took too long: ' + JSON.stringify([from, shot]));
    hash.update(JSON.stringify([a.end, a.holed, a.penalty]));
    from = a.holed || i % 9 === 8 ? { x: 0, z: 0 } : a.end;
  }
  // Fingerprint of the physics. If this changes, links already sent would replay differently.
  console.log('physics fingerprint', hash.digest('hex').slice(0, 12));
});

test('some straight putt from 2.5 m drops, and a hard one does not', () => {
  const env = { pin, wind: { x: 0, z: 0 } };
  let made = 0, ran = 0;
  for (let a = -600; a <= 600; a += 40) {
    if (simulate(course, { x: 50, z: -386.5 }, { c: PUTTER, a, p: 300, k: 0 }, env).holed) made++;
    if (simulate(course, { x: 50, z: -386.5 }, { c: PUTTER, a, p: 2500, k: 0 }, env).holed) ran++;
  }
  assert.ok(made > 0 && made < 16, 'made ' + made);
  assert.equal(ran, 0);
  assert.ok(CUP < 0.08);
});
