import * as THREE from 'three';
import { buildCourse, S, SURFACE_NAME } from './sim/course.js';
import { HOLES } from './sim/holes/index.js';
import { conditions, playHoleNow, teeBall, maxScore } from './sim/play.js';
import { simulateSteps, lieEffect, canSpin, R as BALL_R, PERFECT, GOOD, CUP } from './sim/ball.js';
import { CLUBS, PUTTER, YD } from './sim/clubs.js';
import { rng } from './sim/dmath.js';
import { buildTerrain, buildGrass, turfKit } from './view/terrain.js';
import { MOOD, setMood, installLook, buildSky, detailTexture, foliageTexture } from './view/look.js';
import { themeOf } from './view/themes.js';
import { buildTrees, buildPlants } from './view/foliage.js';
import { buildWater } from './view/water.js';
import { buildPin } from './view/props.js';
import { buildClubs } from './view/clubs.js';
import { buildBall, ballPoints } from './view/ball.js';
import { buildDressing, buildMarks, buildConfetti } from './view/dressing.js';
import { buildAim, buildSlope, buildTrail, buildParticles } from './view/overlay.js';
import { setupPose, overviewPose, planSteps } from './view/camera.js';
import { createMeter } from './ui/meter.js';
import { sfx, unlock, setMuted, isMuted, sleep, buzz, crowd, ambience, prepareSounds, __bank } from './ui/audio.js';
import { LEVELS, LATE, createQuality } from './quality.js';
import { buildGhosts } from './view/ghosts.js';
import { PLAYER } from './ui/colors.js';
import { decode, roundKey, standings } from './challenge/codec.js';
import { newRound, drawHole, turn, endHole } from './challenge/round.js';
import * as store from './challenge/store.js';
import { createFlow } from './flow.js';
import { drawAce } from './ui/picture.js';

const $ = (id) => document.getElementById(id);
const app = $('app');
const query = new URLSearchParams(location.search);
const FT = 0.3048, TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

$('bReload').onclick = () => location.reload();
function fail(why) { console.error(why); app.dataset.state = 'sorry'; }

/* ------------------------------------------------------------------ scene */
installLook();
let renderer;
try {
  // Opaque on purpose: Safari otherwise lets the page behind show through the soft edges of leaves, which flickers.
  const antialias = createQuality.saved() !== 'low', context = $('gl').getContext('webgl2', { alpha: false, antialias, depth: true, stencil: false, powerPreference: 'high-performance' });
  if (!context) throw new Error('no WebGL 2');
  renderer = new THREE.WebGLRenderer({ canvas: $('gl'), context, antialias });
} catch (e) { fail(e); throw e; }
$('gl').addEventListener('webglcontextlost', (e) => { e.preventDefault(); $('sorryText').textContent = 'Your phone needed the graphics memory for something else. Your hole will start again.'; fail('context lost'); });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;

renderer.toneMapping = THREE.CustomToneMapping;
renderer.toneMappingExposure = 0.86;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(MOOD.horizon, 70, 0.0014); // start, then thickness per metre
const camera = new THREE.PerspectiveCamera(50, 1, 0.08, 1700);
const uniforms = { time: { value: 0 }, wind: { value: new THREE.Vector2() }, cup: { value: new THREE.Vector4(0, 0, CUP * CUP, 0) }, grid: { value: 0 }, ball: { value: new THREE.Vector4(0, 0, 0, 0.4) } };

const T0 = performance.now(), mark = (n) => (window.__boot = window.__boot || []).push([n, Math.round(performance.now() - T0)]);
const detail = detailTexture(); mark('detail');
const atlas = foliageTexture(), grass = buildGrass(turfKit(uniforms, detail).shared, uniforms); grass.group.name = 'grass'; grass.group.traverse((m) => (m.renderOrder = 3)); scene.add(grass.group); mark('atlas');

/* ------------------------------------------------------------------ holes */
/** Everything that belongs to one hole. Built in small steps, so the next one can grow behind a scorecard. */
function* growWorld(def) {
  const course = buildCourse(def), group = new THREE.Group(); yield;
  const terrain = yield* buildTerrain(course, uniforms, detail); yield;
  const plants = buildPlants(course, terrain, uniforms, atlas); yield;
  const trees = buildTrees(course, terrain, uniforms, atlas); yield;
  const water = buildWater(course, terrain, uniforms), slope = buildSlope(course, terrain, uniforms); yield;
  const dressing = buildDressing(course, terrain, uniforms, longName(def));
  // Closest and densest first, ground after it, sky last: a phone never paints what something else will cover.
  for (const [g, n, name] of [[terrain.mesh, 5, 'ground'], [trees.group, 1, 'trees'], [plants.group, 2, 'plants'], [water.group, 0, 'water'], [dressing.group, 0, 'dressing'], [slope.mesh, 0, 'slope']]) { if (n) g.traverse((m) => (m.renderOrder = n)); g.name = name; group.add(g); }
  return { def, course, terrain, plants, trees, water, slope, dressing, group, dispose() { scene.remove(group); for (const o of [terrain, plants, trees, water, slope, dressing]) o.dispose(); } };
}
let world = null, hole = null, course = null, sprout = null; // sprout: the next hole, still growing
const ground = (x, z) => world.terrain.meshHeight(x, z);
/** Start on a hole early. Cheap to call again. */
function sow(i) { if (world.def === HOLES[i] || sprout?.def === HOLES[i]) return; if (sprout?.ready) sprout.ready.dispose(); sprout = { def: HOLES[i], job: growWorld(HOLES[i]), ready: null }; }
/** Work on it for a few milliseconds. True once it is ready. */
function tend(ms) { if (!sprout || sprout.ready) return true; const t = performance.now(); do { const q = sprout.job.next(); if (q.done) { sprout.ready = q.value; return true; } } while (performance.now() - t < ms); return false; }
/** Swap the finished hole in: its ground, its light, its shadows. */
function enter(w) {
  const old = world; world = w; ({ def: hole, course } = w); w.terrain.use(); scene.add(w.group);
  const t = themeOf(hole), [x0, x1, d0, d1] = hole.bounds, cx = (x0 + x1) / 2, cz = -(d0 + d1) / 2, r = (d1 - d0) / 2 + 22;
  setMood(t); $('app').classList.toggle('dark', !!t.dark); scene.fog.color.copy(MOOD.horizon); scene.fog.far = t.fog; renderer.toneMappingExposure = t.exposure;
  hemi.color.set(t.skyLight); hemi.groundColor.set(t.groundLight); hemi.intensity = t.fill; sun.color.copy(MOOD.sunColor); sun.intensity = t.sunPower;
  sun.position.set(cx, 0, cz).addScaledVector(MOOD.sun, 480); sun.target.position.set(cx, 0, cz); sun.target.updateMatrixWorld();
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r * 0.86, bottom: -r * 0.86, near: 100, far: 900 }); sun.shadow.camera.updateProjectionMatrix();
  fly = null; tween = null; job = null; shot = null; plan = null; if (old) { furnish(); old.dispose(); }
}

const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(hemi);
const SUN = MOOD.sun, sun = new THREE.DirectionalLight(MOOD.sunColor, MOOD.sunPower);
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.25; sun.shadow.radius = 2;
sun.castShadow = true;
scene.add(sun, sun.target);

const sky = buildSky(renderer, uniforms); scene.add(sky);
mark('sky');

const pinObj = buildPin(uniforms); scene.add(pinObj.group);
const club = buildClubs(renderer); sun.layers.enable(1); sky.layers.disable(1);
const aimView = buildAim(); scene.add(aimView.group);
const trail = buildTrail(); scene.add(trail.mesh);
const fx = buildParticles(); scene.add(fx.mesh);
const ballLook = buildBall(BALL_R), ballMesh = ballLook.mesh; scene.add(ballMesh);
const ballPos = new THREE.Vector3(); // true centre of the ball; the drawn one may be enlarged
const marks = buildMarks(ground), confetti = buildConfetti();
scene.add(marks.mesh, confetti.mesh);
const ghosts = buildGhosts(ground, BALL_R, $('tags')); scene.add(ghosts.group);
sky.name = 'sky';
const blobTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 31);
  g.addColorStop(0, 'rgba(8,22,8,.95)'); g.addColorStop(0.5, 'rgba(8,22,8,.7)'); g.addColorStop(1, 'rgba(12,28,12,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
const blobGeo = new THREE.PlaneGeometry(1, 1); blobGeo.rotateX(-Math.PI / 2);
const ballShadow = new THREE.Mesh(blobGeo, new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
ballShadow.renderOrder = 3; scene.add(ballShadow);

/* Everything the round will need is drawn once, into a single dot, before the first swing. Phones only finish
   preparing a material when it is first drawn, and that must never happen halfway through a shot. */
const chores = [
  () => club.ready(scene),
  ...[[trail.mesh], [fx.mesh], [ballMesh], [confetti.mesh], 'slope', [aimView.group], [ghosts.group], [marks.mesh], [pinObj.group], [ballShadow], 'dressing'].map((list) => () => rehearse(list === 'slope' ? [world.slope.mesh] : list === 'dressing' ? [world.dressing.group] : list)),
  ...club.ids.flatMap((id) => [() => club.picture(id, scene), () => { const was = club.id; club.set(id); rehearse([club.root, club.shade]); club.set(was); }]),
];

/* ------------------------------------------------------------------ sizing */
let W = 1, H = 1, scale = 1, level = '';
const backdropOnly = () => [grass.group, pinObj.group, club.root, club.shade, aimView.group, world.slope.mesh, trail.mesh, fx.mesh, ballMesh, ballShadow, marks.mesh, ghosts.group];
/** Graphics level: scenery, shadows and sharpness only. Nothing the player needs to see or feel. */
function applyLevel(name, soft = 1) {
  const L = LEVELS[name]; scale = Math.max(0.8, Math.min(devicePixelRatio || 1, L.scale) * soft);
  if (name !== level) {
    level = name;
    const af = name === 'high' ? 4 : name === 'medium' ? 2 : 1; if (detail.anisotropy !== af) { detail.anisotropy = af; detail.needsUpdate = true; }
    grass.setLevel(L.grass); fx.density = L.particles;
    sun.shadow.mapSize.set(L.shadow, L.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    furnish();
  }
  resize();
}
/** Set the hole up for this graphics level. Shadows and reflections are pictured once, with every tree in place. */
function furnish() {
  const L = LEVELS[level], { trees, water, plants } = world; trees.setLevel(L.leaves); plants.setLevel(L.plants);
  trees.cull(null); bake(); const mirror = () => { trees.cull(null); water.capture(renderer, scene, L.mirror, backdropOnly()); trees.cull(camera); };
  if (state === 'load') chores.unshift(mirror); else mirror(); // the pond's reflection can wait until the start screen is up
}
const dot = new THREE.WebGLRenderTarget(1, 1), above = new THREE.PerspectiveCamera(1, 1, 1, 2);
function bake() { renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(dot); renderer.render(scene, above); renderer.setRenderTarget(null); }
function resize() {
  W = app.clientWidth; H = app.clientHeight;
  renderer.setPixelRatio(scale); renderer.setSize(W, H, false);
  camera.aspect = W / H; camera.updateProjectionMatrix();
  fx.mat.uniforms.uH.value = (H * scale) / (2 * Math.tan((50 * Math.PI) / 360));
  dirty = true;
}

/* ------------------------------------------------------------------- state */
const meter = createMeter($('swing'), PERFECT / 1000, GOOD / 1000);
let state = 'load', stateT = 0, now = 0, dirty = true;
let ball, pin, env, strokes, log, aim, clubI, dist, putt, dir = { x: 0, z: -1 }, putMax;
let shot = null, plan = null, playT = 0, evI = 0, rate = 1, held = false;
let power = 0, timing = null, pendingShot = null, look = false, seenHints = 0, skipReady = 0;
try { seenHints = +localStorage.getItem('tp.taught') || 0; } catch {}
const cur = { pos: new THREE.Vector3(0, 12, 10), look: new THREE.Vector3(0, 0, -100), fov: 50 };
let tween = null, clubAng = 0, clubShow = 0, slopeShow = 0, pinShow = 1, shake = 0, aimYaw = 0;
const grad = [0, 0], tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3();

let touchedAt = 0;
function setState(s) { if (s === 'aim') touchedAt = now; state = s; stateT = 0; app.dataset.state = s; dirty = true; }

/** The round in progress, or null while practicing. seat: which player and hole is up. */
let run = null, seat = null, freeHole = null;
let unplayed = true; // the hole behind the start screen has not been played yet
const seedRng = () => rng(query.has('seed') ? +query.get('seed') : (Math.random() * 1e9) | 0);
/** Set the pin and the wind, and put the ball where these shots left it. */
function setHole(h, shots = [], others = [], color = 0) {
  drama = null; cheerWant = 0; job = null; fly = null; tween = null; ptr = null; confetti.mesh.visible = false; shot = null;
  env = conditions(hole, h); pin = env.pin; const mph = env.mph;
  uniforms.wind.value.set(env.wind.x, env.wind.z);
  uniforms.cup.value.set(pin.x, pin.z, CUP * CUP, 0); world.terrain.setCup(pin.x, pin.z);
  pinObj.group.position.set(pin.x, ground(pin.x, pin.z), pin.z);
  pinObj.top.rotation.y = Math.atan2(-env.wind.z, env.wind.x);
  ball = teeBall(hole); strokes = 0; log = []; marks.clear();
  const c = PLAYER[color]; ballLook.stripe.set(c.hex); trailColor = c.hex;
  if (shots.length) { // carry on from the middle of a hole
    const q = playHoleNow(course, env, shots.map(([c, a, p, k, s]) => ({ c, a, p, k, s }))); ball = { ...q.ball }; strokes = q.strokes;
    log = q.legs.map((l) => ({ ...l.shot, pure: l.perfect && l.shot.c !== PUTTER, far: l.penalty ? 0 : Math.hypot(l.end.x - l.from.x, l.end.z - l.from.z), pen: l.penalty }));
  }
  if (query.has('at')) { const q = query.get('at').split(',').map(Number); ball = { x: q[0], z: -q[1], plug: false }; }
  ghosts.load(course, env, others, log.length);
  $('windN').textContent = mph; $('wind').classList.toggle('calm', mph < 1);
  placeBall(); hud();
}
let trailColor = '#fff6df';
function newHole(i = HOLES.indexOf(hole)) { run = seat = null; freeHole = drawHole(seedRng(), i); setHole(freeHole, [], [], store.me().color); }
/** Do something on a hole, once it is on screen. Shows its name while it is being laid out. */
function visit(i, then) {
  if (HOLES[i] === hole) return then();
  sow(i); const v = $('intro'), def = HOLES[i]; $('nName').textContent = def.name; $('nInfo').textContent = `Par ${def.par} \u00b7 ${longName(def)} yards`; v.classList.add('on'); visiting = { t: 0, then };
}
let visiting = null;
/** Runs instead of the game while a hole is being laid out. */
function arrive(dt) {
  visiting.t += dt; if (visiting.t < 0.25) return; // let the name fade in first
  if (!tend(manual ? 1e5 : 22) || (visiting.t < 1.1 && !manual)) return;
  const { then } = visiting, w = sprout.ready; sprout = null; enter(w); visiting = null; then(); wake(); fresh = fresh || state === 'settle'; step(0.0001); renderer.render(scene, camera); $('intro').classList.remove('on');
}
/** Everyone whose shots on this hole we know, apart from whoever is about to play it. */
function rivals(r, s) {
  const p = r.players[s.who], c = store.challenge(roundKey(r.round)), seen = new Set(r.kind === 'again' ? [] : [p.id]), out = [];
  const add = (q, shots) => { if (seen.has(q.id) || !shots || !shots.length || q.scores.length <= s.hole) return; seen.add(q.id); out.push({ name: q.name || 'You', color: q.color, shots, score: q.scores[s.hole] }); };
  if (r.kind !== 'again') r.players.forEach((q) => add(q, q.shots[s.hole]));
  if (c) standings(c.results).forEach((q) => add(q, q.shots && q.shots[s.hole])); return out.slice(0, 8);
}
/** Start or carry on with whoever is up next. */
function startSeat(quick) {
  seat = turn(run); if (HOLES[run.round.holes[seat.hole].h] !== hole) return visit(run.round.holes[seat.hole].h, () => startSeat(quick));
  const p = run.players[seat.who], shots = p.shots[seat.hole]; setHole(run.round.holes[seat.hole], shots, rivals(run, seat), p.color);
  if (strokes >= maxScore(hole) || (shots.length && log.length && playedOut(shots))) { endHole(run, seat.who, strokes); store.saveRun(run); return turn(run) ? startSeat(quick) : flow.over(); } // the last shot was already in when the page closed
  if (query.has('at') || quick || shots.length || seat.hole) { blink(); setupShot(true); } else startFly();
}
/** Cut to the next tee behind a quick fade, instead of racing the camera back down the hole. */
function blink() { const v = $('veil'); v.classList.remove('on'); void v.offsetWidth; v.classList.add('on'); fresh = true; }
let fresh = false;
const playedOut = (shots) => playHoleNow(course, env, shots.map(([c, a, p, k, s]) => ({ c, a, p, k, s }))).done;
const surf = () => course.surface(ball.x, ball.z);
function placeBall() { ballPos.set(ball.x, ground(ball.x, ball.z) + BALL_R, ball.z); ballMesh.visible = true; trail.mesh.visible = false; }
function yards(m) { return Math.round(m / YD); }
function longName(def = hole) { let d = 0; const q = [[def.tee.x, def.tee.d], ...def.route]; for (let i = 1; i < q.length; i++) d += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); return yards(d); }
function hud() {
  $('hName').textContent = hole.name;
  $('hInfo').textContent = `Par ${hole.par} · Shot ${Math.min(strokes + 1, hole.par * 2)}`; const no = seat ? seat.hole + 1 : HOLES.indexOf(hole) + 1; if (+$('hNo').textContent !== no || world.no !== no) { $('hNo').textContent = no; world.no = no; world.dressing.number(no); }
}

/** Fresh shot: pick a target, a club and a camera. */
function setupShot(first) {
  const s = surf();
  dist = Math.hypot(pin.x - ball.x, pin.z - ball.z);
  putt = s === S.GREEN || (s === S.FRINGE && dist < 14);
  let tx = pin.x, tz = pin.z, d = dist;
  if (!putt && (dist > 245 || shortOfWater(dist, s))) {
    for (const r of hole.route) { const q = Math.hypot(r[0] - ball.x, -r[1] - ball.z); if (q > 90 && Math.hypot(r[0] - pin.x, -r[1] - pin.z) < dist - 60) { tx = r[0]; tz = -r[1]; d = q; break; } }
  }
  aim = Math.atan2(tx - ball.x, -(tz - ball.z)); aimYaw = aim;
  if (putt) { clubI = PUTTER; putMax = clamp(Math.ceil((dist * 1.7 + 1.2) / FT / 5) * 5, 10, 130) * FT; } else { suggest(d, s); wish = clubI === PUTTER - 1 ? Math.max(2.5, d * 0.5) : Math.max(6, d - Math.min(6, d * 0.07)); }
  spin = 0; zone = 1;
  look = false; power = 0; $('bLook').classList.remove('sel'); $('bLook').lastElementChild.textContent = putt ? 'Hole' : 'Landing';
  hud(); clubHud(); pose();
  const to = shotPose();
  const peek = !putt && dist > 60;
  if (peek) { to.fov = 15; to.look.set(tx, ground(tx, tz) + 3, tz); }
  if (fresh) { fresh = false; Object.assign(cur, clonePose(to)); if (peek) cur.fov = 22; }
  goto(to, first ? 1.6 : 1.15, () => {
    if (peek) { tween = { from: clonePose(cur), to: clonePose(cur), t: 0, d: 0.8, done: () => goto(shotPose(), 0.95, ready) }; } else ready();
  });
  setState('settle');
}
/** True when the longest club from here would come down in water before the pin, so the first suggestion is the way round. */
function shortOfWater(d, s) {
  const far = carry(s === S.TEE ? 0 : 1, s) * YD; if (d < far * 0.97 || d < 130) return false;
  for (const k of [0.86, 0.93, 1, 1.05]) { const q = (far * k) / d; if (course.surface(ball.x + (pin.x - ball.x) * q, ball.z + (pin.z - ball.z) * q) === S.WATER) return true; } return false;
}
const clonePose = (p) => ({ pos: p.pos.clone(), look: p.look.clone(), fov: p.fov });
function shotPose() { return setupPose(tmp3.set(ball.x, ground(ball.x, ball.z) + BALL_R, ball.z), Math.sin(aimYaw), -Math.cos(aimYaw), putt, dist, ground); }
function goto(to, d, done) { tween = { from: clonePose(cur), to, t: 0, d, done }; }
function ready() { setState('aim'); skipReady = 0; hints(); }

function suggest(d, s) {
  if (d < 26 && s !== S.SAND) { clubI = PUTTER - 1; return; }
  // Leave room for the ball to run out after landing.
  const h = ground(ball.x, ball.z) - ground(ball.x + Math.sin(aim) * d, ball.z - Math.cos(aim) * d), want = d / YD - Math.min(7, d / YD * 0.07);
  clubI = 0;
  for (let i = 0; i < PUTTER - 1; i++) if (carry(i, s) + (h * FALL[i] * 0.93) / YD >= want) clubI = i;
  if (s === S.SAND) clubI = Math.max(clubI, d > 125 ? 5 : 9);
  if (s !== S.TEE && clubI === 0) clubI = 1;
}
/** Extra yards of flight for every yard the target sits below the ball, per club. Measured by hitting each one off a ledge. */
const FALL = [1.23, 1.08, 1.01, 0.99, 0.94, 0.89, 0.83, 0.79, 0.73, 0.68, 0.6, 0.54, 0.95];
/** What a shot of d metres along the aim plays like on level ground, with the club at power p. */
function plays(d, i = clubI, p = 0.95) { const h = ground(ball.x, ball.z) - ground(ball.x + dir.x * d, ball.z + dir.z * d); return d - h * FALL[i] * (1 + 1.2 * clamp(1 - p, 0, 0.5)) * (1 - Math.min(0.12, Math.abs(h) * 0.003)) * (h < 0 && i < 6 ? 0.7 : 1); }
/** How far a pull of p really carries here, downhill or up. */
function reachAt(p) { let d = p * full; for (let i = 0; i < 5; i++) d = clamp(d + (p * full - plays(d, clubI, p)) * 0.7, 0.5, full * 1.6); return d; }
/** The pull that carries exactly to the target. */
const pullFor = (d) => { const p = plays(d) / full; return clamp(plays(d, clubI, p) / full, 0.02, 1.1); };
const carry = (i, s = surf()) => CLUBS[i].carry * lieEffect(s, i, ball.plug).power;
function clubHud() {
  const s = surf();
  // The target stays where it was put when the club changes, as far as the new club can reach.
  full = carry(clubI, s) * YD; top = putt ? dist : Math.min(full * 1.5, reachAt(1)); tgt = putt ? dist : Math.min(wish, top);
  if (!canSpin(clubI)) spin = 0;
  spinHud();
  $('cName').textContent = CLUBS[clubI].name;
  const lie = ball.plug ? 'Plugged lie' : SURFACE_NAME[s], info = $('cInfo');
  if (putt) { info.textContent = `${lie} · ${Math.round(dist / FT)} ft to hole`; } else {
    const pc = Math.round(lieEffect(s, clubI, ball.plug).power * 100);
    const part = tgt < top * 0.995;
    info.innerHTML = `${part ? yards(tgt) + ' of ' : ''}${yards(top)} yd · <span class="${pc < 100 ? 'bad' : ''}">${part && pc === 100 ? Math.round(tgt / top * 100) + '%' : lie}${pc < 100 ? ' ' + pc + '%' : ''}</span>`;
  }
  fitCard();
  $('cPrev').disabled = putt || clubI === 0; $('cNext').disabled = putt || clubI === PUTTER - 1;
  const id = CLUBS[clubI].id;
  if (club.root.visible && club.id !== id) swapTo = id; else { club.set(id); swapTo = null; }
  showPic();
}
/** Long lines ("Deep rough 62%", small phones) go on two lines, and long names shrink, instead of being cut off. */
function fitCard() {
  const card = $('club').classList, over = (id) => $(id).scrollWidth > $(id).parentNode.clientWidth; card.remove('two', 'long');
  if (over('cInfo')) card.add('two'); if (over('cName')) card.add('long');
}
/** A close-up of the chosen club in the bar. Drawn once per club, then kept. */
function showPic() { if (state === 'load') return; const id = CLUBS[clubI].id, box = $('cPic'); if (box.dataset.id === id) return; const p = club.picture(id, scene); box.dataset.id = id; box.replaceChildren(p); }
function pose() { dir.x = Math.sin(aim); dir.z = -Math.cos(aim); $('windArr').style.transform = `rotate(${(((env.ang - aimYaw) * 180) / Math.PI).toFixed(1)}deg)`; }

/* ------------------------------------------------------------------- hints */
function hint(text, high) { const h = $('hint'); if (text) { h.firstElementChild.textContent = text; h.classList.toggle('high', !!high); } app.classList.toggle('hinting', !!(text && high)); h.classList.toggle('show', !!text); }
let aimed = false, seenLook = false;
function hints() {
  if (putt && !(seenHints & 2)) return hint(aimed ? 'Pull down to set the pace, then let go' : 'Streaks run downhill. Drag to aim to the high side');
  if (!putt && look && !(seenHints & 8)) return hint('Drag the target any way you like');
  if (look && !(seenHints & 5)) return hint('Tap Done, then take your shot');
  if (look) return hint('');
  if (!putt && (seenHints & 1) && !(seenHints & 4)) return hint('Tap Landing to move your target');
  if (!putt && (seenHints & 1) && canSpin(clubI) && !(seenHints & 16)) return hint('Tap Spin for backspin. It is harder to time');
  if (!putt && !(seenHints & 1)) return hint(aimed ? 'Now pull down to the gold mark' : 'Drag sideways to aim');
  hint('');
}
function taught(bit) { if (seenHints & bit) return; seenHints |= bit; try { localStorage.setItem('tp.taught', seenHints); } catch {} }
let toastLeft = 0, readLeft = 0;
function toast(big, small = '', cls = '', ms = 1500) { const t = $('toast'); t.className = 'show ' + cls; t.children[0].textContent = big; t.children[1].textContent = small; toastLeft = ms / 1000; }

/* ------------------------------------------------------------------- input */
let ptr = null;
const evTime = (e) => (manual ? now : Math.abs(e.timeStamp - performance.now()) < 1000 ? e.timeStamp / 1000 : performance.now() / 1000);
const canvas = $('gl');
canvas.addEventListener('pointerdown', (e) => {
  unlock(); held = true; touchedAt = now;
  if (ptr) return;
  if (state === 'timing') return strike(evTime(e));
  if (state === 'fly') return skipFly();
  if (state === 'settle' && tween && stateT > 0.25) { tween = null; goto(shotPose(), 0.4, ready); setState('settle'); }
  ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, mode: '' };
  try { canvas.setPointerCapture(e.pointerId); } catch {}
});
canvas.addEventListener('pointermove', (e) => {
  if (!ptr || e.pointerId !== ptr.id || state !== 'aim') return;
  const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
  if (!ptr.mode) {
    if (Math.hypot(dx, dy) < 9) return;
    ptr.mode = look && !putt ? 'target' : dy > Math.abs(dx) * 1.15 ? 'pull' : 'aim';
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.lx = e.clientX; ptr.ly = e.clientY;
    if (ptr.mode === 'pull') startPull(); else hint('');
    return;
  }
  dirty = true;
  if (ptr.mode === 'aim') {
    const d = e.clientX - ptr.lx; ptr.lx = e.clientX;
    // Slow drags are finer than fast ones.
    const gain = (putt ? 0.24 : 0.5) * clamp(0.55 + Math.abs(d) * 0.09, 0.55, 1.7);
    aim += (d / W) * 0.45 * gain; ptr.moved = (ptr.moved || 0) + Math.abs(d);
  } else if (ptr.mode === 'target') {
    // The target follows the finger across the ground: sideways aims, up and down sets the distance.
    const mpp = (2 * Math.tan((25 * Math.PI) / 180) * Math.hypot(cur.pos.x - ball.x - dir.x * tgt, cur.pos.y - ground(ball.x + dir.x * tgt, ball.z + dir.z * tgt), cur.pos.z - ball.z - dir.z * tgt)) / H;
    const dx = e.clientX - ptr.lx, dy = e.clientY - ptr.ly; ptr.lx = e.clientX; ptr.ly = e.clientY;
    // Slow drags place it to the yard, quick ones cover ground.
    const gain = clamp(0.6 + Math.hypot(dx, dy) * 0.13, 0.7, 4.5);
    aim += (dx * mpp * 0.8 * Math.min(gain, 2)) / Math.max(tgt, 8);
    const was = Math.round(tgt / YD); wish = clamp(tgt - dy * mpp * 1.15 * gain, Math.min(6, top * 0.3), top); clubHud(); pose();
    if (Math.floor(was / 5) !== Math.floor(tgt / YD / 5)) sfx.tick();
    ptr.moved = (ptr.moved || 0) + Math.abs(dx) + Math.abs(dy);
  } else {
    const p = clamp((e.clientY - ptr.y) / ptr.full, 0, ptr.max), old = power;
    power = p;
    if (!putt) { const on = onTarget(p); if (on && !locked) { sfx.mark(); buzz(8); } locked = on; }
    if (Math.floor((old * 20) / ptr.max) !== Math.floor((p * 20) / ptr.max)) sfx.tick();
    showPower();
  }
});
const up = (e) => {
  held = false;
  if (!ptr || e.pointerId !== ptr.id) return;
  const m = ptr.mode, moved = ptr.moved; ptr = null;
  if (state !== 'aim') return;
  if ((m === 'aim' || m === 'target') && moved > 6) { aimed = true; if (m === 'target') taught(8); hints(); }
  if (m === 'pull') {
    if (e.type === 'pointercancel' || power < 0.04) { power = 0; meter.hide(); $('bar').style.opacity = ''; app.classList.remove('pulling'); hints(); return; }
    release();
  }
};
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => { if (!e.target.closest('button, input, .scroll')) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', (e) => { if (!e.target.closest('#pImg, input')) e.preventDefault(); });

function ballScreen() { tmp.copy(ballPos).project(camera); return [(tmp.x * 0.5 + 0.5) * W, (-tmp.y * 0.5 + 0.5) * H]; }
/** Within 3% of the target counts as on it. */
const onTarget = (p) => Math.abs(reachAt(p) - tgt) <= tgt * 0.03;
/**
 * How big the timing zone is. One rule for each thing the player chooses:
 * land the pull on the mark to keep it full size, swing within yourself to widen it,
 * overswing or add spin to shrink it.
 */
function timingZone(p, on) {
  const off = Math.abs(reachAt(p) - tgt) / tgt;
  const match = on ? 1 : 1 - 0.4 * clamp((off - 0.03) / 0.2, 0, 1);
  const easy = p > 1 ? 1 - 2.5 * (p - 1) : 1 + 0.25 * clamp((1 - p) / 0.12, 0, 1) * clamp((p - 0.45) / 0.2, 0, 1);
  return match * easy * [1, 0.78, 0.6][spin];
}
function startPull() {
  if (look) toggleLook();
  const [bx, by] = ballScreen(), tp = pullFor(tgt);
  // The track stretches to suit the target, so a 20 yard pitch isn't a twitch of the thumb.
  const max = putt ? 1 : tp > 0.84 ? 1.1 : tp * 1.3;
  // Finger travel for a whole pull: as long as fits between the thumb and the bottom edge.
  ptr.full = Math.max(105, Math.min(215, H - ptr.y - 14)) / max; ptr.max = max; locked = false;
  dialX = clamp(bx, 138, W - 138); dialY = by;
  if (putt) {
    // Never cover the hole: on short putts the dial sits beyond it.
    tmp.copy(pinObj.group.position).project(camera); const hy = (-tmp.y * 0.5 + 0.5) * H;
    if (hy > by - meter.R - 45) dialY = hy - 38;
  }
  // Wherever the pull starts, the dial stays above the thumb.
  dialY = clamp(Math.min(dialY, ptr.y + 12), putt ? 205 : Math.min(265, H * 0.42), H);
  meter.showPull(dialX, dialY, max, putt ? 0 : tp); app.classList.add('pulling'); $('bar').style.opacity = 0; showPower();
  if (!(seenHints & (putt ? 2 : 1))) hint(putt ? 'Match the line to the hole, then let go' : 'Let go on the gold mark', true); else hint('');
}
function showPower() {
  if (putt) return meter.setPull(power, `${Math.round((power * putMax) / FT)} ft`, 'on the flat');
  const y = yards(locked ? tgt : reachAt(power)), off = y - yards(tgt);
  meter.setPull(power, `${y} yd`, locked ? 'On target' : power > 1 ? 'Overswing' : `${off > 0 ? '+' : '\u2212'}${Math.abs(off)} yd`, locked);
}
function makeShot(k) {
  const a = ((Math.round((aim / TAU) * 65536) + 32768) & 65535) - 32768; // one turn, so it fits in a link
  return { c: clubI, a, p: putt ? Math.max(5, Math.round(power * putMax * 100)) : Math.round(power * 1000), k, s: putt ? 0 : spin };
}
function release() {
  app.classList.remove('pulling'); $('bar').style.opacity = ''; sfx.lock();
  if (putt) { pendingShot = makeShot(0); taught(2); hint(''); meter.hide(); setState('swing'); prepare(); return; }
  const s = surf();
  if (locked) power = pullFor(tgt);
  zone = timingZone(power, locked);
  const off = yards(reachAt(power)) - yards(tgt);
  meter.showDial(dialX, dialY, zone, locked ? 'On target' : power > 1 ? 'Overswing' : `${Math.abs(off)} yd ${off > 0 ? 'long' : 'short'}`, locked); meter.setNeedle(-1);
  // Needle speed, in half-widths per second. More power or a bad lie makes it quicker.
  pulledOff = locked ? 0 : off;
  const v = (1.75 + 0.5 * power + (power > 1 ? 5 * (power - 1) : 0)) * (s === S.ROUGH || s === S.SAND ? 1.12 : s === S.DEEP ? 1.22 : 1) * [1, 1.08, 1.16][spin];
  timing = { t0: (manual ? now : performance.now() / 1000) + 0.32, v };
  if (!(seenHints & 1)) hint('Tap when the marker hits gold', true);
  setState('timing');
}
function needleAt(t) { const u = Math.max(0, (t - timing.t0) * timing.v) % 4; return u < 2 ? u - 1 : 3 - u; }
function strike(t) {
  if (t < timing.t0 + 0.08) return; // ignore an accidental second touch
  const n = needleAt(t), k = Math.round(clamp(n / zone, -1, 1) * 1000), back = ((t - timing.t0) * timing.v) % 4 >= 2;
  timing.ms = Math.round((Math.abs(n) / timing.v) * 1000) * ((n > 0) !== back ? 1 : -1);
  meter.setNeedle(n); meter.freeze(Math.abs(k) <= PERFECT);
  pendingShot = makeShot(k); taught(1); hint(''); setState('swing'); prepare();
}
/** Work the whole shot out in slices while the club is still coming down, so no frame has to wait for it. */
let job = null;
function* shotJob(input, lie) {
  const q = yield* simulateSteps(course, ball, input, env);
  q.input = input; q.from = { ...ball }; q.lie = lie; shot = q;
  plan = yield* planSteps(q, ball, { pos: cur.pos.clone(), look: cur.look.clone() }, dir.x, dir.z, pin, course, ground);
}
function prepare() { aimYaw = aim; pose(); plan = null; shot = null; job = shotJob(pendingShot, surf()); }
function runJob(ms) { const t = performance.now(); while (job && performance.now() - t < ms) if (job.next().done) job = null; }
/** What the swing actually did, in plain numbers. */
function readout(q) {
  const el = $('read'), c = el.children, off = pulledOff, i = shot.input, ms = timing.ms;
  const put = (n, text, cls) => { const b = c[n].lastElementChild; b.textContent = text; b.className = cls; };
  put(0, locked || !off ? 'On target' : `${Math.abs(off)} yd ${off > 0 ? 'long' : 'short'}`, locked || !off ? 'gold' : '');
  put(1, q === 'perfect' ? 'Perfect' : `${Math.abs(ms)} ms ${ms > 0 ? 'late' : 'early'}`, q === 'perfect' ? 'gold' : q === 'mishit' ? 'bad' : '');
  c[2].style.display = i.s ? '' : 'none';
  if (i.s) { const got = 1 - clamp((Math.abs(i.k) / 1000) * 1.6, 0, 1); put(2, got > 0.8 ? 'Full' : got > 0.4 ? 'Partial' : 'Lost', got > 0.8 ? 'gold' : got > 0.4 ? '' : 'bad'); }
  el.classList.add('show'); readLeft = 3.2;
}
function impact() {
  strokes++; log.push(pendingShot); ghosts.launch(log.length - 1); if (run) { const q = pendingShot; run.players[seat.who].shots[seat.hole].push([q.c, q.a, q.p, q.k, q.s || 0]); run.at = Date.now(); setTimeout(store.saveRun, 90, run); }
  pendingShot.pure = shot.perfect; pendingShot.far = shot.penalty ? 0 : Math.hypot(shot.rest.x - shot.from.x, shot.rest.z - shot.from.z);
  const i = shot.input, ak = Math.abs(i.k), quality = putt ? 'normal' : shot.perfect ? 'perfect' : ak > 520 ? 'mishit' : 'normal';
  const s = shot.lie, surface = s === S.SAND ? 'sand' : s === S.ROUGH || s === S.DEEP ? 'rough' : 'turf';
  const pw = putt ? clamp(i.p / 1500, 0.1, 1) : i.p / 1000;
  sfx.strike({ power: pw, quality, club: putt ? 'putter' : i.c < 3 ? 'wood' : 'iron', surface });
  buzz(quality === 'perfect' ? [18, 40, 30] : quality === 'mishit' ? [8, 20, 8, 20, 8] : putt ? 6 : 16);
  const p = ballPos, y = p.y - BALL_R;
  const yaw = -aim, deep = quality === 'mishit' ? 1.5 : 1;
  if (!putt) {
    if (surface === 'sand') {
      fx.burst(p.x, y, p.z, 70, { spread: 1.2, up: 3.5, life: 0.95, size: 0.045, colors: ['#e8cf96', '#d8ba7c', '#f3e0b4'], dx: dir.x * 2.4, dz: dir.z * 2.4, floor: y });
      fx.burst(p.x + dir.x * 0.3, y + 0.15, p.z + dir.z * 0.3, 9, { kind: 1, spread: 0.7, up: 0.9, life: 0.9, size: 0.6, grow: 0.8, colors: ['#e2cb9b', '#eedcb4'], dx: dir.x * 1.3, dz: dir.z * 1.3, g: 0.4, drag: 2 });
      marks.add('crater', p.x, p.z, 0.26, yaw, 1.7);
    } else if (s !== S.TEE || i.c > 2) {
      const n = clamp(pw * 1.2, 0.25, 1) * deep;
      fx.burst(p.x, y, p.z, (surface === 'rough' ? 34 : 18) * n, { kind: 2, spread: 0.8, up: 2.7, life: 0.85, size: 0.06, colors: ['#7fae42', '#54822f', '#3f6a26'], dx: dir.x * 2.3, dz: dir.z * 2.3, floor: y, drag: 1.4 });
      fx.burst(p.x, y, p.z, 10 * n, { spread: 0.5, up: 2.1, life: 0.7, size: 0.024, colors: ['#6b4d2e', '#54391f'], dx: dir.x * 2.6, dz: dir.z * 2.6, floor: y });
      marks.add(surface === 'rough' ? 'scuff' : 'divot', p.x + dir.x * 0.08, p.z + dir.z * 0.08, 0.14 * deep, yaw, 1.2 + pw);
    } else fx.burst(p.x, y + 0.03, p.z, 5, { kind: 2, spread: 0.7, up: 1.6, life: 0.8, size: 0.045, colors: ['#f6eedb', '#c99b5b'], dx: dir.x, dz: dir.z, floor: y }); // the tee peg
    if (quality === 'perfect') {
      fx.burst(p.x, p.y, p.z, 34, { spread: 2.8, up: 2.3, life: 0.55, size: 0.035, colors: ['#ffd45e', '#fff6df'], g: 2, drag: 3 }); fx.burst(p.x, p.y, p.z, 2, { kind: 1, spread: 0, up: 0, life: 0.22, size: 1.1, grow: 3, colors: ['#ffe28a'], g: 0 });
      toast('Perfect', '', 'gold', 1000); shake = 1;
    } else if (quality === 'mishit') { fx.burst(p.x, y, p.z, 7, { kind: 1, spread: 0.6, up: 0.5, life: 0.6, size: 0.4, grow: 0.7, colors: ['#a08a62', '#8c7a55'], g: 0.2, drag: 2 }); toast(i.k < 0 ? 'Hook' : 'Slice', '', 'bad', 1100); shake = 0.5; }
    readout(quality);
  }
  trail.mat.uniforms.uC.value.set(quality === 'perfect' ? 0xffd45e : run ? trailColor : 0xfff6df);
  playT = 0; evI = 0; rate = 1; setState('play'); trail.mesh.visible = !putt;
  meterLeft = 0.17; plotDrama();
  if (putt) meter.hide();
}

/* ---------------------------------------------------------------- playback */
const SNAME = { [S.SAND]: 'sand', [S.GREEN]: 'green', [S.FRINGE]: 'green', [S.ROUGH]: 'rough', [S.DEEP]: 'rough' };
function onEvent(e) {
  if (e.type === 'bounce') {
    if (e.v > 0.8) sfx.bounce(e.v, SNAME[e.surface]);
    const gy = ground(e.x, e.z), sand = e.surface === S.SAND;
    if (sand && e.v > 1.5) { fx.burst(e.x, gy, e.z, 12 + e.v * 3, { spread: 1.5, up: 1.4 + e.v * 0.16, life: 0.75, size: 0.06, colors: ['#e8cf96', '#d8ba7c', '#f3e0b4'], floor: gy }); fx.burst(e.x, gy + 0.1, e.z, 5, { kind: 1, spread: 0.5, up: 0.6, life: 0.8, size: 0.5, grow: 0.7, colors: ['#e2cb9b'], g: 0.3, drag: 2 }); marks.add('crater', e.x, e.z, clamp(e.v * 0.022, 0.12, 0.36)); } else if (e.v > 4) {
      fx.burst(e.x, gy, e.z, 6 + e.v * 0.5, { kind: 2, spread: 0.7, up: 1.7, life: 0.7, size: 0.06, colors: ['#8db548', '#5f8c34'], floor: gy });
      if (e.surface === S.GREEN || e.surface === S.FRINGE || e.surface === S.FAIRWAY) marks.add('pitch', e.x, e.z, clamp(e.v * 0.0062, 0.05, 0.13), Math.atan2(-(shot.rest.x - shot.from.x), -(shot.rest.z - shot.from.z)));
    }
  } else if (e.type === 'splash') {
    sfx.splash(e.v); buzz(20); world.water.splash(e.x, e.z, uniforms.time.value);
    const wet = themeOf(hole).water.splash; fx.burst(e.x, hole.waterLevel, e.z, 60, { kind: 3, spread: 1.5, up: 6.2, life: 1.1, size: 0.11, colors: wet, floor: hole.waterLevel - 0.3 }); fx.burst(e.x, hole.waterLevel, e.z, 26, { ring: 0.35, spread: 2.6, up: 2.6, life: 0.8, size: 0.09, colors: wet, floor: hole.waterLevel - 0.3 }); fx.burst(e.x, hole.waterLevel + 0.4, e.z, 6, { kind: 1, spread: 0.5, up: 1.2, life: 0.9, size: 0.9, grow: 1, colors: [wet[0]], g: 1, drag: 1.5 }); ballMesh.visible = false;
  } else if (e.type === 'leaves') { sfx.leaves(); fx.burst(e.x, e.y, e.z, 26, { kind: 2, spread: 1.7, up: 1, life: 1.9, size: 0.24, colors: ['#7aa83c', '#4d7f33', '#a9b645'], g: 2.4, drag: 1.6 }); } else if (e.type === 'trunk') sfx.trunk();
  else if (e.type === 'pin') { sfx.pin(); buzz(25); shake = 0.6; } else if (e.type === 'cup') { sfx.cup(e.v); buzz([12, 40, 12]); } else if (e.type === 'lip') { sfx.lip(); buzz(15); }
}
/** The result is already known, so the gallery can start to stir before the ball gets there. */
let zoomIn = 0, drama = null, cheerWant = 0;
function plotDrama() {
  const T = plan.T, rest = Math.hypot(shot.rest.x - pin.x, shot.rest.z - pin.z), from = Math.hypot(shot.from.x - pin.x, shot.from.z - pin.z), score = strokes - hole.par;
  const wet = shot.penalty > 0, near = !shot.holed && shot.closest < 0.42 && from > 1.6;
  let kind = '', size = 0, at = T;
  if (shot.holed) { kind = 'cheer'; size = clamp((putt ? 0.42 + from * 0.035 : 1) + (score < 0 ? 0.35 : 0) + (strokes === 1 ? 1 : 0), 0.35, 1.2); at = shot.events.find((e) => e.type === 'cup')?.t ?? T; }
  else if (near) { kind = 'ooh'; size = putt ? 0.75 : 1; at = shot.closestT + 0.05; }
  else if (wet) { kind = 'groan'; size = 0.75; } else if (!putt && from > 25 && rest < 9) { kind = 'clap'; size = clamp(1.05 - rest / 11, 0.3, 1); at = T - 0.5; } else if (!putt && strokes === 1 && shot.perfect) { kind = 'clap'; size = 0.3; at = 1.2; } else if (!putt && shot.surface === S.GREEN && from > 60) { kind = 'clap'; size = 0.35; }
  // How early the murmur starts: longer for shots that end by the hole.
  const lead = kind === 'cheer' || near ? Math.min(at, putt ? 1.8 : 2.6) : kind === 'clap' && rest < 9 ? Math.min(at, 1.8) : 0;
  drama = kind ? { kind, size, at, lead, rose: false } : null;
}
function runDrama() {
  if (!drama) return;
  const D = drama, d = cur.pos.distanceTo(pinObj.group.position), vol = clamp(1.15 - d / 260, 0.22, 1);
  if (D.lead && !D.rose && playT > D.at - D.lead) { D.rose = true; crowd.swell(D.lead / 0.8, D.size * vol); cheerWant = 0.12; }
  if (playT >= D.at) { crowd[D.kind](D.size * vol); cheerWant = D.kind === 'cheer' ? D.size : D.kind === 'clap' ? D.size * 0.55 : D.kind === 'ooh' ? 0.3 : 0; drama = null; }
}
function play(dt) {
  // Near the cup, time stretches a little. Presentation only: the result is fixed.
  let want = putt || clubI === PUTTER - 1 ? 1 : 1.32;
  const missed = shot.closest < 0.4 || shot.holed, tc = shot.holed ? shot.path.length / 3 * shot.dt - 0.5 : shot.closestT;
  const len = Math.hypot(shot.from.x - pin.x, shot.from.z - pin.z);
  if (missed && len > 1.6 && playT > tc - 0.42 && playT < tc + 0.12) want = shot.holed && !putt ? 0.3 : 0.36;
  else if (held && playT > 0.9) want = 3;
  rate += (want - rate) * Math.min(1, dt * 9);
  playT += dt * rate;
  const t = Math.min(playT, plan.T);
  while (evI < shot.events.length && shot.events[evI].t <= t) onEvent(shot.events[evI++]);
  plan.ballAt(t, ballPos);
  const b = ballPos, sim = course.height(b.x, b.z), off = ground(b.x, b.z) - sim;
  if (!shot.holed || Math.hypot(b.x - pin.x, b.z - pin.z) > CUP) b.y += off * clamp(1 - (b.y - sim) / 4, 0, 1);
  plan.ballAt(t + 0.02, tmp); plan.ballAt(t, tmp2); tmp.sub(tmp2);
  // Only a ball moving along the ground or through the air sideways rolls. One dropping straight into the cup has no axis to turn
  // about, and turning it about nothing wears its shape down to a sliver for the rest of the round.
  if (tmp.x * tmp.x + tmp.z * tmp.z > 1e-9) { const sp = tmp.length() / 0.02; tmp2.set(tmp.z, 0, -tmp.x).normalize(); ballMesh.rotateOnWorldAxis(tmp2, (sp * dt * rate) / (b.y - sim > 0.2 ? 0.6 : BALL_R)); ballMesh.quaternion.normalize(); }
  plan.pose(playT, cur); runDrama();
  // Lean in while time is stretched.
  zoomIn += ((want < 0.5 ? 1 : 0) - zoomIn) * Math.min(1, dt * 4.5); cur.fov = 50 - (putt ? 4 : 9) * zoomIn;
  if (trail.mesh.visible) { trail.update(plan.ballAt, t, 0.75, cur.pos); if (t >= plan.T) trail.mesh.visible = false; }
  if (playT > plan.T + 0.15) finish();
}
const NAMES = { '-3': 'Albatross', '-2': 'Eagle', '-1': 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double bogey', 3: 'Triple bogey' };
function finish() {
  const before = { x: shot.from.x, z: shot.from.z };
  strokes += shot.penalty; ball = { ...shot.end };
  const max = maxScore(hole);
  if (run && (shot.holed || strokes >= max)) { endHole(run, seat.who, Math.min(max, strokes)); store.saveRun(run); }
  if (shot.holed) {
    const n = strokes === 1 ? 'Hole in one' : NAMES[strokes - hole.par] || `${strokes} shots`;
    toast(n, `${strokes} on a par ${hole.par}`, strokes <= hole.par ? 'gold' : '', 2100); if (strokes <= hole.par) sfx.good();
    if (strokes < hole.par) { tmp.copy(pinObj.group.position); confetti.fire(tmp, uniforms.wind.value, strokes === 1); buzz(strokes === 1 ? [30, 60, 30, 60, 30, 60, 120] : [20, 50, 20, 50, 60]); }
    setState('rest'); return;
  }
  if (strokes >= max) { strokes = max; toast('Pick it up', `${max} is the most you can score here`, '', 2100); setState('rest'); return; }
  const s = surf(), left = Math.hypot(pin.x - ball.x, pin.z - ball.z);
  const far = left < 30 ? `${Math.max(1, Math.round(left / FT))} ft to go` : `${yards(left)} yd to go`;
  if (shot.penalty) toast(shot.events.some((e) => e.type === 'splash') ? themeOf(hole).water.say : 'Out of bounds', 'One extra shot. Drop on dry land', 'bad', 1900);
  else if (shot.putt) { if (shot.events.some((e) => e.type === 'lip')) toast('Lipped out', far, 'bad', 1300); else toast(far, '', '', 1100); } else toast(shot.plug || ball.plug ? 'Plugged' : SURFACE_NAME[s], `${yards(Math.hypot(ball.x - before.x, ball.z - before.z))} yd · ${far}`, '', 1500);
  setState('rest');
}
/** Which side of the flag to stand on, so the hole's landmark is behind it. */
function sightline() { const g = pinObj.group.position, q = themeOf(hole).sight; return q ? Math.atan2(g.x - q[0], g.z + q[1]) : Math.atan2(hole.tee.x - g.x, -hole.tee.d - g.z); }
/** The one to screenshot: the flag, the view behind it and a sky full of paper. */
function ace() {
  const g = pinObj.group.position, l = log[0]; orbitPin = true; cut = true; titleT = 0.02; around = sightline();
  const me = run ? run.players[seat.who].name : store.me().name; aceCard = { name: me, hole: hole.name, facts: [[`${yards(Math.hypot(shot.from.x - pin.x, shot.from.z - pin.z))} yd`, 'Distance'], [CLUBS[l.c].name, 'Club'], [`${Math.round(env.mph)} mph`, 'Wind']] };
  $('eWho').textContent = me ? `${me} \u00b7 ${hole.name}` : hole.name; aceCard.facts.forEach(([a, b], i) => { const d = $('eFacts').children[i]; d.firstElementChild.textContent = a; d.lastElementChild.textContent = b; });
  $('toast').classList.remove('show'); setState('ace'); drama = { kind: 'cheer', size: 1.2, at: 0, lead: 0, rose: true }; runDrama();
}
let aceCard = null;
const LINES = { '-3': 'You will be telling people about that one for years.', '-2': 'Two under. The gallery is still clapping.', '-1': 'One under. Beautifully played.', 0: 'Solid golf. Birdie is out there.', 1: 'One over. One better swing does it.', 2: 'Two over. The safe line is there for a reason.' };
function result() {
  $('dHole').textContent = `${hole.name} · Par ${hole.par}`;
  $('done').classList.toggle('good', shot.holed && strokes < hole.par);
  const holed = shot.holed;
  $('dName').textContent = strokes === 1 ? 'Hole in one!' : !holed ? 'Picked up' : NAMES[strokes - hole.par] || `${strokes - hole.par} over`;
  const dots = []; let n = 0;
  for (const l of log) { dots.push(''); n++; if (l.pen) { dots.push('pen'); n++; } }
  while (n < strokes) { dots.push('pen'); n++; }
  $('dNum').innerHTML = dots.slice(0, hole.par * 2).map((c, i, a) => `<i class="${c}${holed && i === a.length - 1 ? ' in' : ''}"></i>`).join('');
  $('dScore').textContent = strokes; $('dVs').textContent = strokes === hole.par ? 'Level' : `${strokes > hole.par ? '+' : '\u2212'}${Math.abs(strokes - hole.par)}`;
  const drive = log[0] && log[0].far ? yards(log[0].far) : 0, putts = log.filter((l) => l.c === PUTTER).length, pure = log.filter((l) => l.pure).length;
  [drive ? `${drive} yd` : '\u2013', putts, pure].forEach((v, i) => ($('dStats').children[i].firstElementChild.textContent = v));
  orbitPin = true; titleT = 0.02; { const g = pinObj.group.position; around = Math.atan2(cur.pos.x - g.x, cur.pos.z - g.z); } $('done').classList.toggle('run', !!run); $('bHome').hidden = !!run; $('dRound').hidden = !run;
  $('dLine').textContent = !holed ? `${strokes} is the most you can score here. On to the next one.` : strokes === 1 ? 'One swing. In the cup.' : LINES[strokes - hole.par] || 'Tough one. The wind and the pin move every time, so try again.';
  if (run) { const n = turn(run); if (n) sow(run.round.holes[n.hole].h); } // start laying out the next hole behind the scorecard
  if (run) flow.card(); else $('bAgain').textContent = 'Play it again';
  setState('done');
}

/* ---------------------------------------------------------------- flyover */
function startFly() {
  $('hInfo').textContent = `Par ${hole.par} · ${longName()} yards`;
  setState('fly'); toast(hole.name, `Par ${hole.par} · ${longName()} yards`, '', 2600);
  const g = pinObj.group.position;
  fly = [
    [[g.x + 20, g.y + 13, g.z - 26], [g.x, g.y, g.z]],
    [[g.x + 26, g.y + 17, g.z + 16], [g.x - 4, g.y, g.z + 6]],
    ...themeOf(hole).fly,
  ].map(([a, b]) => [new THREE.Vector3(...a), new THREE.Vector3(...b)]);
  const e = shotPoseForTee(); fly.push([e.pos, e.look.clone().sub(e.pos).normalize().multiplyScalar(150).add(e.pos)]);
  flyC = [0, 1].map((k) => new THREE.CatmullRomCurve3(fly.map((f) => f[k]), false, 'centripetal'));
}
let fly, flyC;
function shotPoseForTee() { aim = Math.atan2(hole.route[0][0] - ball.x, hole.route[0][1] + ball.z); aimYaw = aim; putt = false; dist = 200; pose(); return shotPose(); }
function skipFly() { if (stateT < 0.4) return; $('toast').classList.remove('show'); setupShot(true); }

/* -------------------------------------------------------------- frame loop */
/** Leave out everything this view can't see. */
function seen() { camera.matrixWorldInverse.copy(camera.matrixWorld).invert(); grass.cull(camera, Math.max(0.2, camera.position.y - ground(camera.position.x, camera.position.z))); world.trees.cull(camera); }
let dropped = 0, titleT = 0, around = 0, orbitPin = false, cut = false;
const SHEETS = ['title', 'ace', 'holes', 'done', 'who', 'pass', 'hand', 'invite', 'board', 'list', 'oops'];
function step(dt) {
  now += dt; stateT += dt;
  if (toastLeft > 0 && (toastLeft -= dt) <= 0) $('toast').classList.remove('show');
  if (readLeft > 0 && ((readLeft -= dt) <= 0 || state === 'aim')) { readLeft = 0; $('read').classList.remove('show'); }
  if (meterLeft > 0 && (meterLeft -= dt) <= 0) meter.hide();
  uniforms.time.value = (uniforms.time.value + dt) % 3600;
  if (SHEETS.includes(state)) {
    titleT += dt * 0.05; const T = themeOf(hole).title, g = orbitPin ? pinObj.group.position : tmp.set(T.x, T.y, -T.d), big = state === 'ace', r = big ? 19 : orbitPin ? 9 : T.r, hh = big ? 2.1 : orbitPin ? 3 : T.h, a = (orbitPin ? around : T.turn) + Math.sin(titleT) * (big ? 0.12 : 0.4); if (big) cheerWant = Math.max(cheerWant, 0.7);
    const to = { pos: tmp2.set(g.x + Math.sin(a) * r, g.y + hh, g.z + Math.cos(a) * r), look: new THREE.Vector3(g.x, g.y + (big ? 3.9 : orbitPin ? -1.5 : T.up), g.z) };
    to.pos.y = Math.max(to.pos.y, ground(to.pos.x, to.pos.z) + 1.5);
    const k = titleT < 0.02 || cut ? 1 : 1 - Math.exp(-dt * 2); cur.pos.lerp(to.pos, k); cur.look.lerp(to.look, k); cur.fov += (50 - cur.fov) * k; cut = false;
  } else if (state === 'fly') {
    const u = ease(clamp(stateT / 5.4, 0, 1)) * 0.5 + clamp(stateT / 5.4, 0, 1) * 0.5;
    flyC[0].getPoint(u, cur.pos); flyC[1].getPoint(u, cur.look); cur.pos.y = Math.max(cur.pos.y, ground(cur.pos.x, cur.pos.z) + 2); cur.fov = 50;
    if (stateT > 5.4) setupShot(true);
  } else if (state === 'play') play(dt);
  else if (state === 'rest') {
    playT += dt; plan.pose(playT, cur); runDrama(); zoomIn *= Math.exp(-dt * 2); cur.fov = 50 - (putt ? 4 : 9) * zoomIn;
    if (shot.penalty && log.length) log[log.length - 1].pen = 1;
    if (stateT > (shot.holed || strokes >= hole.par * 2 ? 2.1 : held ? 0.35 : 1.05)) { if (shot.holed && strokes === 1) ace(); else if (shot.holed || strokes >= hole.par * 2) result(); else { placeBall(); setupShot(); } }
  }
  if (tween) {
    tween.t += dt; const u = clamp(tween.t / tween.d, 0, 1), k = ease(u), a = tween.from, b = tween.to;
    cur.pos.lerpVectors(a.pos, b.pos, k); cur.pos.y = Math.max(cur.pos.y, ground(cur.pos.x, cur.pos.z) + 0.7);
    // Turn the view by direction, not by point, so swings stay even.
    tmp.subVectors(a.look, a.pos).normalize(); tmp2.subVectors(b.look, b.pos).normalize();
    const c = clamp(tmp.dot(tmp2), -1, 1), th = Math.acos(c);
    if (th > 0.001 && th < 3.1) { const sn = Math.sin(th); tmp.multiplyScalar(Math.sin((1 - k) * th) / sn).addScaledVector(tmp2, Math.sin(k * th) / sn); } else tmp.lerp(tmp2, k);
    cur.look.copy(cur.pos).addScaledVector(tmp, 30); cur.fov = lerp(a.fov, b.fov, k);
    if (u >= 1) { const d = tween.done; tween = null; d && d(); }
  } else if (state === 'aim' || state === 'timing' || state === 'swing') {
    // The camera trails the aim, so the marker follows your finger first.
    const k = 1 - Math.exp(-dt * (ptr && ptr.mode === 'aim' ? 2.2 : 6)); aimYaw += (aim - aimYaw) * k; pose();
    if (state !== 'swing') {
      const to = look ? overviewPose(ball.x, ball.z, Math.sin(aimYaw), -Math.cos(aimYaw), putt ? dist : reach(), ground) : shotPose(), q = 1 - Math.exp(-dt * (look || lookOut > 0 ? 5 : 14));
      cur.pos.lerp(to.pos, q); cur.look.lerp(to.look, q); cur.fov += (to.fov - cur.fov) * q; lookOut = Math.max(0, lookOut - dt);
    }
  }
  if (state === 'timing') { meter.setNeedle(needleAt(manual ? now : frameAt)); }

  // Club
  const target = state === 'aim' ? -power * (putt ? 0.42 : 2.1) - (power ? 0 : 0) : state === 'timing' ? -power * 2.1 : clubAng;
  if (state === 'aim' || state === 'timing') clubAng += (target - clubAng) * Math.min(1, dt * 16);
  if (state === 'swing' && job) runJob(manual ? 1e4 : 6);
  if (state === 'swing') { const d = putt ? 0.16 : 0.1; const u = Math.min(plan ? 1 : 0.8, stateT / d); clubAng = -power * (putt ? 0.42 : 2.1) * (1 - u * u); if (u >= 1) impact(); }
  else if (state === 'play') clubAng = lerp(clubAng, putt ? 0.5 : 2.3, Math.min(1, dt * 11));
  const wantClub = (state === 'aim' && !look && !swapTo) || state === 'timing' || state === 'swing' || (state === 'play' && stateT < 0.22);
  clubShow = clamp(clubShow + (wantClub ? 1 : -1) * dt * (swapTo ? 11 : 7), 0, 1);
  if (swapTo && clubShow === 0) { club.set(swapTo); swapTo = null; }
  if (clubShow === 0 && state !== 'swing') clubAng = 0; // the next club starts at the ball, not halfway through the last swing
  club.root.visible = clubShow > 0.02;
  const showK = clubShow * clubShow * (3 - 2 * clubShow);
  if (club.root.visible) {
    const src = state === 'play' ? shot.from : ball, a = aim, y = ground(src.x, src.z) + (surf() === S.TEE && clubI < 3 ? 0.022 : 0.004);
    const { bx, back, L, lift, lie: tilt } = club.fit;
    club.root.rotation.set(0, -a, tilt, 'YXZ'); club.swing.rotation.x = clubAng;
    const ox = -Math.sin(tilt) * L - bx, oy = Math.cos(tilt) * L + lift;
    club.root.position.set(src.x + Math.cos(a) * ox - Math.sin(a) * back, y + oy + (1 - showK) * 0.35, src.z + Math.sin(a) * ox + Math.cos(a) * back);
    club.root.scale.setScalar(Math.max(0.001, 0.55 + 0.45 * showK));
    course.slope(src.x, src.z, grad); club.cast(showK > 0.5, SUN, src.x, ground(src.x, src.z) + 0.012, src.z, grad[0], grad[1]);
  } else club.shade.visible = false;

  // Aim marks
  const showAim = state === 'aim' || state === 'timing';
  aimView.group.visible = showAim;
  slopeShow += (((state === 'aim' || state === 'timing' || state === 'swing') && (putt || dist < 28) ? 1 : 0) - slopeShow) * Math.min(1, dt * 6);
  world.slope.mesh.visible = slopeShow > 0.02; world.slope.mat.uniforms.uA.value = slopeShow; if (putt) world.slope.mat.uniforms.uC.value.set((ball.x + pin.x) / 2, ground(pin.x, pin.z), (ball.z + pin.z) / 2); else world.slope.mat.uniforms.uC.value.copy(pinObj.group.position);
  uniforms.grid.value = putt ? slopeShow : 0;
  fx.update(Math.min(dt, 0.05) * (state === 'play' ? Math.min(1, rate) : 1));
  shake *= Math.exp(-dt * 14);

  camera.position.copy(cur.pos);
  if (shake > 0.01) camera.position.y += Math.sin(now * 90) * 0.018 * shake;
  camera.lookAt(cur.look);
  // Start the depth range as far out as the closest thing allows: it keeps distant leaves from fighting over which is in front.
  const nearest = nearFor(Math.min(camera.position.distanceTo(ballPos), camera.position.y - ground(camera.position.x, camera.position.z)));
  if (Math.abs(camera.fov - cur.fov) > 0.01 || Math.abs(camera.near / nearest - 1) > 0.05) { camera.near = nearest; camera.fov = cur.fov; camera.updateProjectionMatrix(); }
  grass.update(cur.pos, cur.look); world.dressing.update(uniforms.time.value, camera.position); { const c = world.dressing.cheer; c.value += (cheerWant - c.value) * Math.min(1, dt * (cheerWant > c.value ? 6 : 1.1)); if (c.value > cheerWant * 0.93) cheerWant *= Math.exp(-dt * 0.55); } confetti.update(dt); uniforms.ball.value.set(ballPos.x, ballPos.y, ballPos.z, 0.38);
  camera.updateMatrixWorld(); sky.position.copy(camera.position); seen();
  if (showAim) {
    const L = power ? (putt ? power * putMax : locked ? tgt : reachAt(power)) : reach();
    aimView.update(ball.x, ball.z, dir.x, dir.z, Math.max(L, putt ? 0.15 : 2), camera.position, putt, putt ? 0.09 : clamp(tgt * 0.022, 0.5, 4), ground, power && !putt ? tgt : 0, !putt && power > 0 && locked); landLen = L;
  }
  // Keep ball and flag readable at any distance.
  const px = H / (2 * Math.tan((camera.fov * Math.PI) / 360)), bd = camera.position.distanceTo(ballPos);
  const inHole = shot && shot.holed && state !== 'aim' && Math.hypot(ballPos.x - pin.x, ballPos.z - pin.z) < 0.2;
  // One size on screen for the whole hole, a touch bigger for short putts. It shrinks to fit as it drops in the cup.
  const real = (BALL_R * px) / bd; dropped = inHole ? Math.min(1, dropped + dt * 7) : 0;
  const bs = lerp(clamp(real, ballPoints(H), ballPoints(H) * 1.42) / real, 1, dropped); ballLook.size(real * bs); ballMesh.scale.setScalar(bs);
  const gy = ground(ballPos.x, ballPos.z), alt = Math.max(0, ballPos.y - gy - BALL_R);
  // An enlarged ball is lifted by the extra radius, so it always sits on the turf, never in it.
  if (state !== 'play' && state !== 'rest' && !(orbitPin && SHEETS.includes(state))) ballPos.y = gy + BALL_R;
  ballMesh.position.copy(ballPos); if (!inHole) ballMesh.position.y = Math.max(ballPos.y + BALL_R * (bs - 1), gy + BALL_R * bs);
  ballShadow.visible = ballMesh.visible && !(inHole && ballPos.y < gy); { const o = alt * 0.6 + BALL_R * bs * 1.7; ballShadow.position.set(ballPos.x - SUN.x * o, 0, ballPos.z - SUN.z * o); ballShadow.rotation.y = Math.atan2(SUN.x, SUN.z); }
  ballShadow.position.y = ground(ballShadow.position.x, ballShadow.position.z) + 0.006 + bd * 0.0006;
  ballShadow.scale.setScalar(BALL_R * 3.3 * bs * (1 + Math.min(alt, 30) * 0.05)); ballShadow.scale.z *= 1.7; ballShadow.material.opacity = 1 / (1 + alt * 0.05);
  const pd = camera.position.distanceTo(pinObj.group.position); pinObj.top.scale.setScalar(clamp((34 * pd) / px / 2.3, 1, 7) * 1);
  pinObj.halo.scale.setScalar(Math.max(CUP * 1.02, (7 * pd) / px)); pinObj.halo.material.opacity = 1 - pinShow;
  const hidePin = putt && dist < 40 && ['aim', 'timing', 'swing', 'play', 'settle', 'rest'].includes(state);
  pinShow += ((hidePin ? 0 : 1) - pinShow) * Math.min(1, dt * 5); pinObj.top.visible = pinShow > 0.03; pinObj.top.position.y = (1 - pinShow) * 1.6; pinObj.top.scale.multiplyScalar(0.3 + 0.7 * pinShow);
  if (ghosts.count) { if (state === 'fly' || state === 'settle' || state === 'aim' || state === 'rest') ghosts.work(2); ghosts.update(dt * (state === 'play' ? rate : held && state === 'rest' ? 2 : 1), camera, W, H, !SHEETS.includes(state) && state !== 'fly', ballMesh.position); }
  labels(showAim);
}
let top = 1, pulledOff = 0, dialX = 0, dialY = 0, wish = 0, tgt = 0, full = 1, spin = 0, zone = 1, locked = false, swapTo = null, meterLeft = 0, landLen = 0, lookOut = 0;
const nearFor = (d) => clamp(d * 0.4, 0.08, 2);
const reach = () => (putt ? dist : tgt);
function toggleLook() { look = !look; lookOut = 0.8; $('bLook').classList.toggle('sel', look); $('bLook').lastElementChild.textContent = look ? 'Done' : putt ? 'Hole' : 'Landing'; if (look) seenLook = true; else if (seenLook && !putt) taught(4); hints(); }

let lastLab = '';
function place(el, x, y, z, show, dy = 0) {
  tmp.set(x, y, z).project(camera);
  const vis = show && tmp.z < 1 && Math.abs(tmp.x) < 1.15 && Math.abs(tmp.y) < 1.1;
  el.classList.toggle('show', vis); if (!vis) return null;
  const hw = el.offsetWidth / 2 || 40, sx = clamp((tmp.x * 0.5 + 0.5) * W, hw + 8, W - hw - 8), sy = clamp((-tmp.y * 0.5 + 0.5) * H + dy, 128, H - 150);
  return [sx, sy, hw];
}
function labels(on) {
  const p = pinObj.group.position, sc = pinObj.top.scale.y;
  const up2 = Math.round((ground(pin.x, pin.z) - ground(ball.x, ball.z)) / FT), key = [putt, yards(dist), up2, Math.round(landLen * 10), look, locked, Math.round(aim * 500)].join();
  if (on && key !== lastLab) {
    lastLab = key;
    $('pinLab').firstElementChild.textContent = putt ? `${(dist / FT).toFixed(dist < 3 ? 1 : 0)} ft` : `${yards(dist)} yd`;
    const inch = Math.round((ground(pin.x, pin.z) - ground(ball.x, ball.z)) * 39.37);
    $('pinLab').lastElementChild.textContent = putt ? (Math.abs(inch) < 1 ? 'level' : `${inch > 0 ? 'up' : 'down'} ${Math.abs(inch)} in`) : Math.abs(up2) < 2 ? 'level' : `${up2 > 0 ? 'up' : 'down'} ${Math.abs(up2)} ft`;
    $('landLab').classList.toggle('lock', !putt && power > 0 && locked);
    const lx = ball.x + dir.x * landLen, lz = ball.z + dir.z * landLen;
    $('landLab').lastElementChild.textContent = look && !putt ? `${SURFACE_NAME[course.surface(lx, lz)]} \u00b7 leaves ${yards(Math.hypot(pin.x - lx, pin.z - lz))} yd` : '';
    $('landLab').firstElementChild.textContent = putt ? `${Math.round(landLen / FT)} ft` : `${yards(landLen)} yd`;
  }
  const a = place($('pinLab'), p.x, putt ? p.y + 0.05 : p.y + 2.3 * sc, p.z, on, putt ? -26 : 0);
  const lx = ball.x + dir.x * landLen, lz = ball.z + dir.z * landLen, b = place($('landLab'), lx, ground(lx, lz), lz, on && !putt, look ? 62 : 13);
  // On short screens the dial already says the distance, so the label steps aside.
  if (b && power > 0 && b[1] + 30 > dialY - meter.R - 18) $('landLab').classList.remove('show');
  if (a) { if (b && Math.abs(a[0] - b[0]) < a[2] + b[2] + 4) b[1] = Math.max(b[1], a[1] + 12); $('pinLab').style.transform = `translate(${a[0]}px,${a[1] - 9}px) translate(-50%,-100%)`; }
  if (b) $('landLab').style.transform = `translate(${b[0]}px,${b[1]}px) translate(-50%,0)`;
}

function rehearse(list) {
  const was = [], show = (m, v) => { was.push([m, m.visible, m.frustumCulled]); m.visible = v; if (v) m.frustumCulled = false; }, n = marks.mesh.count, clubs = list.includes(club.root);
  for (const m of [...scene.children, ...world.group.children]) if ((m.isMesh || m.isGroup || m.isPoints) && m !== world.group && !list.includes(m)) show(m, false);
  for (const g of list) if (clubs) { show(g, true); g.traverse((m) => m !== g && m.visible && show(m, true)); } else g.traverse((m) => show(m, true)); marks.mesh.count = Math.max(1, n);
  renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); renderer.render(scene, camera); renderer.setScissorTest(false);
  marks.mesh.count = n; for (const [m, v, f] of was.reverse()) { m.visible = v; m.frustumCulled = f; }
}
/** One chore per few frames while nothing is being judged: the start screen, the fly-over, the walk to the ball. */
function doChores() {
  if (!chores.length || !(SHEETS.includes(state) || state === 'fly' || state === 'settle') || (state === 'title' && stateT < 0.5)) return;
  if (++warmTick % (state === 'title' ? 4 : 2) === 0) chores.shift()();
}
let warmTick = 0;

/** How smooth the last stretch of play was, for the settings sheet: the only place it can be measured is on the phone itself. */
const pace = { n: 0, late: 0, sum: 0, worst: 0, where: '', add(dt) { if (dt > 0.5) return; this.n++; this.sum += dt; if (dt > LATE) this.late++; if (dt > this.worst) { this.worst = dt; this.where = state; } } };
const PLACE = { play: 'ball in flight', swing: 'swing', timing: 'timing', aim: 'aiming', settle: 'walking up', rest: 'after a shot', fly: 'fly-over' };
const paceText = () => (pace.n < 120 ? 'Play a hole to measure smoothness.' : `Smoothness: ${Math.round(pace.n / pace.sum)} frames a second, ${((100 * pace.late) / pace.n).toFixed(1)}% late, longest ${Math.round(pace.worst * 1000)} ms (${PLACE[pace.where] || 'menu'}), step ${quality.step + 1}.`);

let manual = query.has('manual'), last = 0, frameAt = 0, even = 1 / 60, skip = false;
function loop(t) {
  requestAnimationFrame(loop);
  if (document.hidden || state === 'sorry') { last = t; return; }
  // Nothing much moves if you put the phone down for a while, so half the frames will do.
  const sheet = SHEETS.includes(state), idle = menuOpen || (state === 'aim' && !ptr && !tween && !dirty && !look && !ghosts.flying && stateT > 0.6 && now - touchedAt > 8) || (sheet && stateT > 12);
  if (idle && (skip = !skip) && t - last < 24) return;
  const raw = Math.max(0, (t - last) / 1000); last = t; frameAt = t / 1000; dirty = false;
  // Phones report frame times rounded and uneven. Evening them out keeps the ball and camera gliding.
  even = Math.abs(raw - even) < 0.004 ? even + (raw - even) * 0.12 : raw;
  if (visiting) return arrive(Math.min(raw, 0.1));
  if (sprout && sheet && stateT > 0.8) tend(4);
  step(menuOpen ? 0 : Math.min(even, 0.1)); const busy = chores.length; doChores();
  renderer.render(scene, camera);
  if (!idle && !busy && !sheet) { quality.frame(raw, state !== 'play' && state !== 'timing' && state !== 'swing' && !ptr); pace.add(raw); }
}

/** The hole behind the start screen: the first one of the challenge or half-played round this page will show. */
function openWith() {
  if (query.has('hole')) return clamp(+query.get('hole') || 0, 0, HOLES.length - 1);
  try { if (location.hash.startsWith('#c=')) return decode(location.hash.slice(3)).round.holes[0].h; } catch {}
  // Start on any par 4: the first round begins on the hole behind the start screen, so it is drawn here.
  if (query.has('seed')) return 0; const openers = HOLES.map((h, i) => i).filter((i) => HOLES[i].role === 'open'), n = Math.floor(Math.random() * openers.length); return openers[n];
}

/* ----------------------------------------------------------------- buttons */
/** First touch: browsers only allow sound after one. */
function wake() { unlock(); if (!visiting) ambience(env.mph, hole.water.length > 0); }
const flow = createFlow({
  wake, sfx, toast, show(name, pinView) { hint(''); tween = null; if (pinView !== undefined && pinView !== orbitPin) { orbitPin = pinView; cut = true; } setState(name); },
  begin(r, quick) { unplayed = false; run = r; store.saveRun(r); startSeat(quick); wake(); }, free(i = HOLES.indexOf(hole)) { unplayed = false; unlock(); visit(i, () => { newHole(i); wake(); query.has('at') ? setupShot(true) : startFly(); }); }, idle() { newHole(); }, visit, sow,
  newRound: () => newRound(seedRng(), undefined, unplayed && hole.role === 'open' ? HOLES.indexOf(hole) : -1), run: () => run, seat: () => seat, confetti() { orbitPin = true; tmp.copy(pinObj.group.position); confetti.fire(tmp, uniforms.wind.value); },
  /** A clean picture of the green for the results card. */
  photo(big) {
    const p = pinObj.group.position, turn = sightline(), r = big ? 19 : 20, was = [camera.position.clone(), camera.quaternion.clone(), camera.fov, confetti.mesh.visible], c = document.createElement('canvas');
    camera.position.set(p.x + Math.sin(turn) * r, p.y + (big ? 2.1 : 2.6), p.z + Math.cos(turn) * r); camera.position.y = Math.max(camera.position.y, ground(camera.position.x, camera.position.z) + 1.6); camera.lookAt(p.x, p.y + (big ? 3.2 : -0.1), p.z); camera.fov = big ? 50 : 54; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); sky.position.copy(camera.position);
    const hid = [ballMesh, ballShadow, club.root, club.shade, ghosts.group].map((m) => [m, m.visible]); hid.forEach(([m]) => (m.visible = false)); pinObj.top.visible = true; pinObj.top.scale.setScalar(1.25); pinObj.top.position.y = 0;
    grass.update(camera.position, p); seen(); renderer.render(scene, camera); c.width = renderer.domElement.width; c.height = renderer.domElement.height; c.getContext('2d').drawImage(renderer.domElement, 0, 0);
    hid.forEach(([m, v]) => (m.visible = v)); camera.position.copy(was[0]); camera.quaternion.copy(was[1]); camera.fov = was[2]; camera.updateProjectionMatrix(); return c;
  },
});
$('bAgain').onclick = () => { sfx.tap(); if (run) return flow.next(); if (window.__newer) return location.replace(window.__newer); newHole(); setupShot(true); };
$('eGo').onclick = () => { sfx.tap(); result(); };
$('ePic').onclick = () => { sfx.tap(); flow.picture(drawAce({ photo: flow.G.photo(true), ...aceCard })); };
$('bHome').onclick = () => { sfx.tap(); flow.home(); };
$('cPrev').onclick = () => { if (clubI > 0) { clubI--; sfx.tap(); clubHud(); hints(); dirty = true; } };
$('cNext').onclick = () => { if (clubI < PUTTER - 1) { clubI++; sfx.tap(); clubHud(); hints(); dirty = true; } };
$('bLook').onclick = () => { sfx.tap(); toggleLook(); };
function spinHud() { const b = $('bSpin'); b.hidden = !canSpin(clubI); b.dataset.s = spin; b.lastElementChild.textContent = ['Spin', 'Some spin', 'Max spin'][spin]; }
$('bSpin').onclick = () => { spin = (spin + 1) % 3; sfx.tap(); taught(16); spinHud(); hints(); dirty = true; };
/* Settings. The game waits while the sheet is open. */
let menuOpen = false;
function menu(open) { if (open && (state === 'timing' || state === 'swing')) return; menuOpen = open; app.classList.toggle('menu', open); $('mLeave').hidden = SHEETS.includes(state); $('mRestart').hidden = SHEETS.includes(state) || !!run; $('mName').hidden = state !== 'title'; $('mLeaveText').textContent = run ? 'Save and leave' : 'Back to the start screen'; dirty = true; if (open) settingsHud(); }
function settingsHud() {
  app.classList.toggle('muted', isMuted()); $('mSound').setAttribute('aria-checked', !isMuted());
  for (const b of $('mGfx').children) b.classList.toggle('sel', b.dataset.q === quality.choice);
  $('mGfxNote').textContent = quality.choice === 'auto' ? `Auto picked ${LEVELS[level].name} for this phone.` : 'You picked this. Auto adjusts by itself.'; $('mPace').textContent = paceText();
}
const toggleSound = () => { unlock(); setMuted(!isMuted()); sfx.tap(); settingsHud(); };
$('bMenu').onclick = () => { unlock(); sfx.tap(); menu(true); };
$('bMute').onclick = $('mSound').onclick = toggleSound;
$('mClose').onclick = () => { sfx.tap(); menu(false); };
$('menu').onclick = (e) => { if (e.target === $('menu')) menu(false); };
$('mGfx').onclick = (e) => { const q = e.target.closest('button')?.dataset.q; if (!q) return; sfx.tap(); quality.choose(q); settingsHud(); };
$('mHints').onclick = () => { sfx.tap(); seenHints = 0; aimed = false; try { localStorage.removeItem('tp.taught'); } catch {} menu(false); if (state === 'aim') hints(); };
$('mRestart').onclick = () => { sfx.tap(); menu(false); const h = freeHole; setHole(h, [], [], store.me().color); setupShot(true); };
$('mLeave').onclick = () => { sfx.tap(); menu(false); flow.home(); };
$('mName').onclick = () => { sfx.tap(); menu(false); flow.rename(); };
addEventListener('pagehide', () => { if (run && turn(run)) store.saveRun(run); }); // a shot hit in the last moment before closing still counts
document.addEventListener('visibilitychange', () => { sleep(document.hidden); quality.reset(); });

new ResizeObserver(resize).observe(app);
{ const g = growWorld(HOLES[openWith()]); let q; do q = g.next(); while (!q.done); enter(q.value); } mark('hole');
const quality = createQuality({ renderer, bootMs: performance.now() - T0, apply: applyLevel }); quality.start(); settingsHud();
mark('capture'); newHole(); resize(); flow.boot(); step(0.001); mark('ready');
if (!manual) { renderer.compile(scene, camera); requestAnimationFrame((t) => { last = t; loop(t); }); }
window.__tp = { get visiting() { return !!visiting; },
  quality, uniforms, club, fitCard, ballMesh, hideBall() { ballMesh.visible = ballShadow.visible = false; }, near: nearFor, bank: __bank, applyLevel,
  store, ghosts, flow, camera, chores, pace, get run() { return run; },
  step(dt, draw) { if (visiting) return arrive(dt); if (sprout && SHEETS.includes(state)) tend(50); step(dt); if (draw) doChores(); if (draw) renderer.render(scene, camera); }, THREE, renderer, get course() { return course; }, get hole() { return hole; }, get world() { return world; }, visit, HOLES,
  scene, get s() { return { state, clubShow, drawn: club.id, tgt, full, spin, zone, locked, look, v: timing && timing.v, clubY: club.root.position.y, ballY: ballMesh.position.y, ballR: BALL_R * ballMesh.scale.x, gy: ground(ballPos.x, ballPos.z), ball, pin, strokes, aim, clubI, putt, dist, power, shot, putMax, playT, T: plan && plan.T, scale, cam: cur.pos.toArray(), look: cur.look.toArray(), info: renderer.info.render }; },
  needle: () => (timing ? needleAt(now) : null),
  shoot(s) { aim = (s.a / 65536) * TAU; clubI = s.c; power = putt ? s.p / 100 / putMax : s.p / 1000; timing = timing || { ms: 0 }; locked = !putt && onTarget(power); pendingShot = s; hint(''); setState('swing'); prepare(); },
};
