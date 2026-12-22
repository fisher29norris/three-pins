import * as THREE from 'three';
import { buildCourse, S, SURFACE_NAME } from './sim/course.js';
import hole from './sim/holes/old-oak.js';
import { simulate, lieEffect, canSpin, R as BALL_R, PERFECT, GOOD, CUP } from './sim/ball.js';
import { CLUBS, PUTTER, YD } from './sim/clubs.js';
import { rng } from './sim/dmath.js';
import { buildTerrain } from './view/terrain.js';
import { buildTrees, buildPin, buildClub } from './view/props.js';
import { buildAim, buildSlope, buildTrail, buildParticles } from './view/overlay.js';
import { setupPose, overviewPose, planShot } from './view/camera.js';
import { createMeter } from './ui/meter.js';
import { sfx, unlock, setMuted, isMuted, sleep, buzz } from './ui/audio.js';

const $ = (id) => document.getElementById(id);
const app = $('app');
const query = new URLSearchParams(location.search);
const FT = 0.3048, TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

$('bReload').onclick = () => location.reload();
function fail(why) { console.error(why); app.dataset.state = 'sorry'; }

/* ------------------------------------------------------------------ scene */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: (devicePixelRatio || 1) < 2.5, powerPreference: 'high-performance', stencil: false });
} catch (e) { fail(e); throw e; }
$('gl').addEventListener('webglcontextlost', (e) => { e.preventDefault(); $('sorryText').textContent = 'Your phone needed the graphics memory for something else. Your hole will start again.'; fail('context lost'); });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;

const scene = new THREE.Scene();
const HORIZON = new THREE.Color('#d9e6d2');
scene.fog = new THREE.Fog(HORIZON, 230, 960);
const camera = new THREE.PerspectiveCamera(50, 1, 0.08, 1600);
const uniforms = { time: { value: 0 }, wind: { value: new THREE.Vector2() }, cup: { value: new THREE.Vector4(0, 0, CUP * CUP, 0) }, grid: { value: 0 } };

const course = buildCourse(hole);
const terrain = buildTerrain(course, uniforms);
const ground = terrain.meshHeight;
scene.add(terrain.mesh, buildTrees(course, terrain, uniforms));

scene.add(new THREE.HemisphereLight(0xcfe6ee, 0x6b7a3c, 1.75));
const sun = new THREE.DirectionalLight(0xffe7bd, 2.9);
const SUN = new THREE.Vector3(-0.62, 0.62, -0.34).normalize();
{
  const [x0, x1, d0, d1] = hole.bounds, cx = (x0 + x1) / 2, cz = -(d0 + d1) / 2, w = (d1 - d0) / 2 + 22;
  sun.position.set(cx, 0, cz).addScaledVector(SUN, 480); sun.target.position.set(cx, 0, cz);
  Object.assign(sun.shadow.camera, { left: -w, right: w, top: w * 0.86, bottom: -w * 0.86, near: 100, far: 900 });
}
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.35; sun.shadow.radius = 2;
sun.castShadow = true;
scene.add(sun, sun.target);
renderer.shadowMap.needsUpdate = true;

const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 24, 14), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uS: { value: SUN }, uH: { value: HORIZON } },
  vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 v; uniform vec3 uS; uniform vec3 uH; void main(){ vec3 d = normalize(v); float h = max(d.y, 0.);
    vec3 c = mix(uH, vec3(.36, .62, .74), smoothstep(0., .42, h)); c = mix(c, vec3(.16, .4, .58), smoothstep(.35, 1., h));
    float s = max(dot(d, uS), 0.); c += vec3(1., .78, .42) * (pow(s, 6.) * .12 + pow(s, 60.) * .22 + smoothstep(.9993, .9996, s));
    gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n}`,
}));
scene.add(sky);

for (const w of hole.water) {
  const g = new THREE.PlaneGeometry(w.rx * 2 + 20, w.rd * 2 + 20); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uT: uniforms.time, uWind: uniforms.wind, uS: { value: SUN }, uH: { value: HORIZON } },
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 w; uniform float uT; uniform vec2 uWind; uniform vec3 uS; uniform vec3 uH;
      void main(){ float d = distance(w, cameraPosition), f = 1. / (1. + d * .018); vec2 p = w.xz - uWind * uT * .12;
        vec3 n = normalize(vec3((cos(p.x * 1.7 + p.y * .6 + uT) * .5 + cos(p.x * .7 - p.y * 1.9 + uT * 1.3) * .5 + cos(p.x * 4.1 + p.y * 3.3 - uT * 2.) * .3) * .07 * f, 1., (sin(p.y * 1.9 + p.x * .5 + uT * .9) * .5 + sin(p.y * 3.7 - p.x * 2.9 + uT * 1.9) * .35) * .07 * f));
        vec3 v = normalize(cameraPosition - w); float fr = .06 + .94 * pow(1. - max(dot(n, v), 0.), 4.);
        vec3 r = reflect(-v, n); vec3 c = mix(vec3(.05, .24, .27), mix(uH, vec3(.36, .62, .74), smoothstep(0., .5, r.y)), clamp(fr * 1.15, 0., 1.));
        c += vec3(1., .85, .55) * pow(max(dot(r, uS), 0.), 220.) * 1.4;
        gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n}`,
  }));
  m.position.set(w.x, hole.waterLevel, -w.d); scene.add(m);
}

const pinObj = buildPin(uniforms); scene.add(pinObj.group);
const club = buildClub(); scene.add(club.root);
const aimView = buildAim(terrain); scene.add(aimView.group);
const slopeView = buildSlope(course, terrain, uniforms); scene.add(slopeView.mesh);
const trail = buildTrail(); scene.add(trail.mesh);
const fx = buildParticles(); scene.add(fx.mesh);
const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 20, 14), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x9a9a92 }));
ballMesh.add(new THREE.Mesh(new THREE.TorusGeometry(BALL_R * 0.99, BALL_R * 0.07, 6, 24), new THREE.MeshLambertMaterial({ color: 0xf0583a, emissive: 0x501708 })));
scene.add(ballMesh);
const ballPos = new THREE.Vector3(); // true centre of the ball; the drawn one may be enlarged
for (const s of [-1, 1]) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 10), new THREE.MeshLambertMaterial({ color: 0xf0583a, emissive: 0x501708 }));
  m.position.set(hole.tee.x + s * 2.1, 0, -hole.tee.d - 0.5); m.position.y = ground(m.position.x, m.position.z) + 0.07; scene.add(m);
}
const blobTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 31);
  g.addColorStop(0, 'rgba(12,28,12,.75)'); g.addColorStop(0.55, 'rgba(12,28,12,.42)'); g.addColorStop(1, 'rgba(12,28,12,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
const blobGeo = new THREE.PlaneGeometry(1, 1); blobGeo.rotateX(-Math.PI / 2);
const ballShadow = new THREE.Mesh(blobGeo, new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
ballShadow.renderOrder = 3; scene.add(ballShadow);

/* ------------------------------------------------------------------ sizing */
let W = 1, H = 1, scale = Math.min(devicePixelRatio || 1, 2);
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
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3();

function setState(s) { state = s; stateT = 0; app.dataset.state = s; dirty = true; }

function newHole() {
  const seed = query.has('seed') ? +query.get('seed') : (Math.random() * 1e9) | 0, R = rng(seed);
  const p = hole.pins[Math.floor(R() * hole.pins.length)];
  pin = { x: p[0], z: -p[1] };
  const mph = 2 + Math.floor(R() * 12), a = Math.floor(R() * 16) / 16 * TAU;
  env = { pin, wind: { x: (Math.round(Math.sin(a) * mph * 447) / 1000), z: (Math.round(-Math.cos(a) * mph * 447) / 1000) }, mph, ang: a };
  uniforms.wind.value.set(env.wind.x, env.wind.z);
  uniforms.cup.value.set(pin.x, pin.z, CUP * CUP, 0);
  pinObj.group.position.set(pin.x, ground(pin.x, pin.z), pin.z);
  pinObj.top.rotation.y = Math.atan2(-env.wind.z, env.wind.x);
  ball = { x: hole.tee.x, z: -hole.tee.d, plug: false }; ballPos.set(ball.x, ground(ball.x, ball.z) + BALL_R, ball.z); strokes = 0; log = [];
  if (query.has('at')) { const q = query.get('at').split(',').map(Number); ball = { x: q[0], z: -q[1], plug: false }; }
  $('windN').textContent = mph; $('wind').classList.toggle('calm', mph < 1);
  placeBall(); hud();
}
const surf = () => course.surface(ball.x, ball.z);
function placeBall() { ballPos.set(ball.x, ground(ball.x, ball.z) + BALL_R, ball.z); ballMesh.visible = true; trail.mesh.visible = false; }
function yards(m) { return Math.round(m / YD); }
function longName() { let d = 0; const q = [[hole.tee.x, hole.tee.d], ...hole.route]; for (let i = 1; i < q.length; i++) d += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); return yards(d); }
function hud() {
  $('hName').textContent = hole.name;
  $('hInfo').textContent = `Par ${hole.par} · Shot ${Math.min(strokes + 1, hole.par * 2)}`;
}

/** Fresh shot: pick a target, a club and a camera. */
function setupShot(first) {
  const s = surf();
  dist = Math.hypot(pin.x - ball.x, pin.z - ball.z);
  putt = s === S.GREEN || (s === S.FRINGE && dist < 14);
  let tx = pin.x, tz = pin.z, d = dist;
  if (!putt && dist > 245) {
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
  goto(to, first ? 1.6 : 1.15, () => {
    if (peek) { tween = { from: clonePose(cur), to: clonePose(cur), t: 0, d: 0.8, done: () => goto(shotPose(), 0.95, ready) }; } else ready();
  });
  setState('settle');
}
const clonePose = (p) => ({ pos: p.pos.clone(), look: p.look.clone(), fov: p.fov });
function shotPose() { return setupPose(tmp3.set(ball.x, ground(ball.x, ball.z) + BALL_R, ball.z), Math.sin(aimYaw), -Math.cos(aimYaw), putt, dist, ground); }
function goto(to, d, done) { tween = { from: clonePose(cur), to, t: 0, d, done }; }
function ready() { setState('aim'); skipReady = 0; hints(); }

function suggest(d, s) {
  if (d < 26 && s !== S.SAND) { clubI = PUTTER - 1; return; }
  // Leave room for the ball to run out after landing.
  const want = d / YD - Math.min(7, d / YD * 0.07);
  clubI = 0;
  for (let i = 0; i < PUTTER - 1; i++) if (carry(i, s) >= want) clubI = i;
  if (s === S.SAND) clubI = Math.max(clubI, d > 125 ? 5 : 9);
  if (s !== S.TEE && clubI === 0) clubI = 1;
}
const carry = (i, s = surf()) => CLUBS[i].carry * lieEffect(s, i, ball.plug).power;
function clubHud() {
  const s = surf();
  // The target stays where it was put when the club changes, as far as the new club can reach.
  full = carry(clubI, s) * YD; tgt = putt ? dist : Math.min(wish, full);
  if (!canSpin(clubI)) spin = 0;
  spinHud();
  $('cName').textContent = CLUBS[clubI].name;
  const lie = ball.plug ? 'Plugged lie' : SURFACE_NAME[s], info = $('cInfo');
  if (putt) { info.textContent = `${lie} · ${Math.round(dist / FT)} ft to hole`; } else {
    const pc = Math.round(lieEffect(s, clubI, ball.plug).power * 100);
    const part = tgt < full * 0.995;
    info.innerHTML = `${part ? yards(tgt) + ' of ' : ''}${yards(full)} yd · <span class="${pc < 100 ? 'bad' : ''}">${part && pc === 100 ? Math.round(tgt / full * 100) + '%' : lie}${pc < 100 ? ' ' + pc + '%' : ''}</span>`;
  }
  $('cPrev').disabled = putt || clubI === 0; $('cNext').disabled = putt || clubI === PUTTER - 1;
  const id = CLUBS[clubI].id;
  if (club.root.visible && club.id !== id) swapTo = id; else { club.set(id, CLUBS[clubI].short); swapTo = null; }
}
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
  unlock(); held = true;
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
    const was = Math.round(tgt / YD); wish = clamp(tgt - dy * mpp * 1.15 * gain, Math.min(6, full * 0.3), full); clubHud(); pose();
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
document.addEventListener('touchmove', (e) => { if (!e.target.closest('button')) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', (e) => e.preventDefault());

function ballScreen() { tmp.copy(ballPos).project(camera); return [(tmp.x * 0.5 + 0.5) * W, (-tmp.y * 0.5 + 0.5) * H]; }
/** Within 3% of the target counts as on it. */
const onTarget = (p) => Math.abs(p * full - tgt) <= tgt * 0.03;
/**
 * How big the timing zone is. One rule for each thing the player chooses:
 * land the pull on the mark to keep it full size, swing within yourself to widen it,
 * overswing or add spin to shrink it.
 */
function timingZone(p, on) {
  const off = Math.abs(p * full - tgt) / tgt;
  const match = on ? 1 : 1 - 0.4 * clamp((off - 0.03) / 0.2, 0, 1);
  const easy = p > 1 ? 1 - 2.5 * (p - 1) : 1 + 0.25 * clamp((1 - p) / 0.12, 0, 1) * clamp((p - 0.45) / 0.2, 0, 1);
  return match * easy * [1, 0.78, 0.6][spin];
}
function startPull() {
  if (look) toggleLook();
  const [bx, by] = ballScreen(), tp = tgt / full;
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
  const y = yards(locked ? tgt : power * full), off = y - yards(tgt);
  meter.setPull(power, `${y} yd`, locked ? 'On target' : power > 1 ? 'Overswing' : `${off > 0 ? '+' : '\u2212'}${Math.abs(off)} yd`, locked);
}
function makeShot(k) {
  let a = Math.round((aim / TAU) * 65536);
  return { c: clubI, a, p: putt ? Math.max(5, Math.round(power * putMax * 100)) : Math.round(power * 1000), k, s: putt ? 0 : spin };
}
function release() {
  app.classList.remove('pulling'); $('bar').style.opacity = ''; sfx.lock();
  if (putt) { pendingShot = makeShot(0); taught(2); hint(''); meter.hide(); setState('swing'); prepare(); return; }
  const s = surf();
  if (locked) power = tgt / full;
  zone = timingZone(power, locked);
  const off = yards(power * full) - yards(tgt);
  meter.showDial(dialX, dialY, zone, locked ? 'On target' : power > 1 ? 'Overswing' : `${Math.abs(off)} yd ${off > 0 ? 'long' : 'short'}`, locked); meter.setNeedle(-1);
  // Needle speed, in half-widths per second. More power or a bad lie makes it quicker.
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
/** Work the whole shot out while the club is still coming down. */
function prepare() {
  shot = simulate(course, ball, pendingShot, env);
  shot.input = pendingShot; shot.from = { ...ball }; shot.lie = surf();
  aimYaw = aim; pose(); plan = null;
}
function planCamera() {
  plan = planShot(shot, ball, { pos: cur.pos, look: cur.look }, dir.x, dir.z, pin, course, ground);
}
/** What the swing actually did, in plain numbers. */
function readout(q) {
  const el = $('read'), c = el.children, off = yards(power * full) - yards(tgt), i = shot.input, ms = timing.ms;
  const put = (n, text, cls) => { const b = c[n].lastElementChild; b.textContent = text; b.className = cls; };
  put(0, locked || !off ? 'On target' : `${Math.abs(off)} yd ${off > 0 ? 'long' : 'short'}`, locked || !off ? 'gold' : '');
  put(1, q === 'perfect' ? 'Perfect' : `${Math.abs(ms)} ms ${ms > 0 ? 'late' : 'early'}`, q === 'perfect' ? 'gold' : q === 'mishit' ? 'bad' : '');
  c[2].style.display = i.s ? '' : 'none';
  if (i.s) { const got = 1 - clamp((Math.abs(i.k) / 1000) * 1.6, 0, 1); put(2, got > 0.8 ? 'Full' : got > 0.4 ? 'Partial' : 'Lost', got > 0.8 ? 'gold' : got > 0.4 ? '' : 'bad'); }
  el.classList.add('show'); readLeft = 3.2;
}
function impact() {
  strokes++; log.push(pendingShot);
  const i = shot.input, ak = Math.abs(i.k), quality = putt ? 'normal' : shot.perfect ? 'perfect' : ak > 520 ? 'mishit' : 'normal';
  const s = shot.lie, surface = s === S.SAND ? 'sand' : s === S.ROUGH || s === S.DEEP ? 'rough' : 'turf';
  const pw = putt ? clamp(i.p / 1500, 0.1, 1) : i.p / 1000;
  sfx.strike({ power: pw, quality, club: putt ? 'putter' : i.c < 3 ? 'wood' : 'iron', surface });
  buzz(quality === 'perfect' ? [18, 40, 30] : quality === 'mishit' ? [8, 20, 8, 20, 8] : putt ? 6 : 16);
  const p = ballPos, y = p.y - BALL_R;
  if (!putt) {
    if (surface === 'sand') fx.burst(p.x, y, p.z, 46, { spread: 1.3, up: 3.4, life: 0.9, size: 0.055, colors: ['#e8cf96', '#d8ba7c', '#f3e0b4'], dx: dir.x * 2.2, dz: dir.z * 2.2, floor: y });
    else if (s !== S.TEE || i.c > 2) fx.burst(p.x, y, p.z, surface === 'rough' ? 24 : 14, { spread: 0.8, up: 2.6, life: 0.7, size: 0.035, colors: ['#6f9b35', '#4d7a2a', '#5e4327'], dx: dir.x * 2.4, dz: dir.z * 2.4, floor: y });
    if (quality === 'perfect') { fx.burst(p.x, p.y, p.z, 26, { spread: 2.4, up: 2.2, life: 0.5, size: 0.04, colors: ['#ffd45e', '#fff6df'], g: 2, drag: 3 }); toast('Perfect', '', 'gold', 1000); shake = 1; }
    else if (quality === 'mishit') toast(i.k < 0 ? 'Hook' : 'Slice', '', 'bad', 1100);
    readout(quality);
  }
  trail.mat.uniforms.uC.value.set(quality === 'perfect' ? 0xffd45e : 0xfff6df);
  playT = 0; evI = 0; rate = 1; setState('play'); trail.mesh.visible = !putt;
  meterLeft = 0.17;
  if (putt) meter.hide();
}

/* ---------------------------------------------------------------- playback */
const SNAME = { [S.SAND]: 'sand', [S.GREEN]: 'green', [S.FRINGE]: 'green', [S.ROUGH]: 'rough', [S.DEEP]: 'rough' };
function onEvent(e) {
  if (e.type === 'bounce') {
    if (e.v > 0.8) sfx.bounce(e.v, SNAME[e.surface]);
    const gy = ground(e.x, e.z), sand = e.surface === S.SAND;
    if (e.v > 5) fx.burst(e.x, gy, e.z, sand ? 34 : 7, { spread: sand ? 1.7 : 0.7, up: sand ? 3 : 1.6, life: 0.7, size: sand ? 0.07 : 0.045, colors: sand ? ['#e8cf96', '#d8ba7c', '#f3e0b4'] : ['#7faa3c', '#557f2c'], floor: gy });
  } else if (e.type === 'splash') {
    sfx.splash(e.v); buzz(20);
    fx.burst(e.x, hole.waterLevel, e.z, 54, { spread: 1.7, up: 5.5, life: 1.1, size: 0.11, colors: ['#ffffff', '#cfeaf0', '#9fcdd6'], floor: hole.waterLevel - 0.3 }); ballMesh.visible = false;
  } else if (e.type === 'leaves') { sfx.leaves(); fx.burst(e.x, e.y, e.z, 20, { spread: 1.6, up: 1, life: 1.5, size: 0.16, colors: ['#7aa83c', '#4d7f33', '#a9b645'], g: 2.4, drag: 1.6 }); } else if (e.type === 'trunk') sfx.trunk();
  else if (e.type === 'pin') { sfx.pin(); buzz(25); shake = 0.6; } else if (e.type === 'cup') { sfx.cup(e.v); buzz([12, 40, 12]); } else if (e.type === 'lip') { sfx.lip(); buzz(15); }
}
function play(dt) {
  // Near the cup, time stretches a little. Presentation only: the result is fixed.
  let want = putt || clubI === PUTTER - 1 ? 1 : 1.32;
  const missed = shot.closest < 0.4 || shot.holed, tc = shot.holed ? shot.path.length / 3 * shot.dt - 0.5 : shot.closestT;
  const len = Math.hypot(shot.from.x - pin.x, shot.from.z - pin.z);
  if (missed && len > 1.6 && playT > tc - 0.42 && playT < tc + 0.12) want = 0.42;
  else if (held && playT > 0.9) want = 3;
  rate += (want - rate) * Math.min(1, dt * 9);
  playT += dt * rate;
  const t = Math.min(playT, plan.T);
  while (evI < shot.events.length && shot.events[evI].t <= t) onEvent(shot.events[evI++]);
  plan.ballAt(t, ballPos);
  const b = ballPos, sim = course.height(b.x, b.z), off = ground(b.x, b.z) - sim;
  if (!shot.holed || Math.hypot(b.x - pin.x, b.z - pin.z) > CUP) b.y += off * clamp(1 - (b.y - sim) / 4, 0, 1);
  plan.ballAt(t + 0.02, tmp); plan.ballAt(t, tmp2); tmp.sub(tmp2);
  if (tmp.lengthSq() > 1e-9) { const sp = tmp.length() / 0.02; tmp2.set(tmp.z, 0, -tmp.x).normalize(); ballMesh.rotateOnWorldAxis(tmp2, (sp * dt * rate) / (b.y - sim > 0.2 ? 0.6 : BALL_R)); }
  plan.pose(playT, cur);
  if (trail.mesh.visible) { trail.update(plan.ballAt, t, 0.75, cur.pos); if (t >= plan.T) trail.mesh.visible = false; }
  if (playT > plan.T + 0.15) finish();
}
const NAMES = { '-3': 'Albatross', '-2': 'Eagle', '-1': 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double bogey', 3: 'Triple bogey' };
function finish() {
  const before = { x: shot.from.x, z: shot.from.z };
  strokes += shot.penalty; ball = { ...shot.end };
  const max = hole.par * 2;
  if (shot.holed) {
    const n = strokes === 1 ? 'Hole in one' : NAMES[strokes - hole.par] || `${strokes} shots`;
    toast(n, `${strokes} on a par ${hole.par}`, strokes <= hole.par ? 'gold' : '', 2100); if (strokes <= hole.par) sfx.good();
    setState('rest'); return;
  }
  if (strokes >= max) { strokes = max; toast('Pick it up', `${max} is the most you can score here`, '', 2100); setState('rest'); return; }
  const s = surf(), left = Math.hypot(pin.x - ball.x, pin.z - ball.z);
  const far = left < 30 ? `${Math.max(1, Math.round(left / FT))} ft to go` : `${yards(left)} yd to go`;
  if (shot.penalty) toast(shot.events.some((e) => e.type === 'splash') ? 'In the water' : 'Out of bounds', 'One extra shot. Drop on dry land', 'bad', 1900);
  else if (shot.putt) { if (shot.events.some((e) => e.type === 'lip')) toast('Lipped out', far, 'bad', 1300); else toast(far, '', '', 1100); } else toast(shot.plug || ball.plug ? 'Plugged' : SURFACE_NAME[s], `${yards(Math.hypot(ball.x - before.x, ball.z - before.z))} yd · ${far}`, '', 1500);
  setState('rest');
}
function result() {
  $('dHole').textContent = `${hole.name} · Par ${hole.par}`;
  const holed = shot.holed;
  $('dName').textContent = strokes === 1 ? 'Hole in one!' : !holed ? 'Picked up' : NAMES[strokes - hole.par] || `${strokes - hole.par} over`;
  const dots = []; let n = 0;
  for (const l of log) { dots.push(''); n++; if (l.pen) { dots.push('pen'); n++; } }
  while (n < strokes) { dots.push('pen'); n++; }
  $('dNum').innerHTML = dots.slice(0, hole.par * 2).map((c, i, a) => `<i class="${c}${holed && i === a.length - 1 ? ' in' : ''}"></i>`).join('');
  $('dLine').textContent = `${strokes} ${strokes === 1 ? 'shot' : 'shots'}${log.some((l) => l.pen) ? ', blue ones are water or out of bounds penalties' : ''}. The pin and the wind move every time you play.`;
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
    [[36, 50, -222], [20, 0, -300]],
    [[5, 32, -72], [14, 2, -250]],
  ].map(([a, b]) => [new THREE.Vector3(...a), new THREE.Vector3(...b)]);
  const e = shotPoseForTee(); fly.push([e.pos, e.look.clone().sub(e.pos).normalize().multiplyScalar(150).add(e.pos)]);
  flyC = [0, 1].map((k) => new THREE.CatmullRomCurve3(fly.map((f) => f[k]), false, 'centripetal'));
}
let fly, flyC;
function shotPoseForTee() { aim = Math.atan2(hole.route[0][0] - ball.x, hole.route[0][1] + ball.z); aimYaw = aim; putt = false; dist = 200; pose(); return shotPose(); }
function skipFly() { if (stateT < 0.4) return; $('toast').classList.remove('show'); setupShot(true); }

/* -------------------------------------------------------------- frame loop */
let titleT = 0;
function step(dt) {
  now += dt; stateT += dt;
  if (toastLeft > 0 && (toastLeft -= dt) <= 0) $('toast').classList.remove('show');
  if (readLeft > 0 && ((readLeft -= dt) <= 0 || state === 'aim')) { readLeft = 0; $('read').classList.remove('show'); }
  if (meterLeft > 0 && (meterLeft -= dt) <= 0) meter.hide();
  uniforms.time.value = (uniforms.time.value + dt) % 3600;
  if (state === 'title' || state === 'done') {
    titleT += dt * 0.05; const g = state === 'done' ? pinObj.group.position : tmp.set(hole.heroTrees[0][0] + 10, 3, 12 - hole.heroTrees[0][1]), r = state === 'done' ? 9 : 46, hh = state === 'done' ? 3 : 5, a = 0.35 + Math.sin(titleT) * 0.4;
    const to = { pos: tmp2.set(g.x + Math.sin(a) * r, g.y + hh, g.z + Math.cos(a) * r), look: new THREE.Vector3(g.x, g.y + (state === 'done' ? -1.5 : 17), g.z) };
    to.pos.y = Math.max(to.pos.y, ground(to.pos.x, to.pos.z) + 1.5);
    const k = state === 'title' && stateT < 0.1 && titleT < 0.02 ? 1 : 1 - Math.exp(-dt * 2); cur.pos.lerp(to.pos, k); cur.look.lerp(to.look, k); cur.fov += (50 - cur.fov) * k;
  } else if (state === 'fly') {
    const u = ease(clamp(stateT / 5.4, 0, 1)) * 0.5 + clamp(stateT / 5.4, 0, 1) * 0.5;
    flyC[0].getPoint(u, cur.pos); flyC[1].getPoint(u, cur.look); cur.pos.y = Math.max(cur.pos.y, ground(cur.pos.x, cur.pos.z) + 2); cur.fov = 50;
    if (stateT > 5.4) setupShot(true);
  } else if (state === 'play') play(dt);
  else if (state === 'rest') {
    playT += dt; plan.pose(playT, cur);
    if (shot.penalty && log.length) log[log.length - 1].pen = 1;
    if (stateT > (shot.holed || strokes >= hole.par * 2 ? 2.1 : held ? 0.35 : 1.05)) { if (shot.holed || strokes >= hole.par * 2) result(); else { placeBall(); setupShot(); } }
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
  if (state === 'timing') { meter.setNeedle(needleAt(manual ? now : performance.now() / 1000)); }

  // Club
  const target = state === 'aim' ? -power * (putt ? 0.42 : 2.1) - (power ? 0 : 0) : state === 'timing' ? -power * 2.1 : clubAng;
  if (state === 'aim' || state === 'timing') clubAng += (target - clubAng) * Math.min(1, dt * 16);
  if (state === 'swing' && !plan) planCamera();
  if (state === 'swing') { const d = putt ? 0.16 : 0.1; const u = Math.min(1, stateT / d); clubAng = -power * (putt ? 0.42 : 2.1) * (1 - u * u); if (u >= 1) { impact(); } }
  else if (state === 'play') clubAng = lerp(clubAng, putt ? 0.5 : 2.3, Math.min(1, dt * 11));
  const wantClub = (state === 'aim' && !look && !swapTo) || state === 'timing' || state === 'swing' || (state === 'play' && stateT < 0.22);
  clubShow = clamp(clubShow + (wantClub ? 1 : -1) * dt * (swapTo ? 11 : 7), 0, 1);
  if (swapTo && clubShow === 0) { club.set(swapTo, CLUBS[clubI].short); swapTo = null; }
  club.root.visible = clubShow > 0.02;
  const showK = clubShow * clubShow * (3 - 2 * clubShow);
  if (club.root.visible) {
    const src = state === 'play' ? shot.from : ball, tilt = putt ? 0.3 : 0.46, a = aim, y = ground(src.x, src.z) + (surf() === S.TEE && clubI < 3 ? 0.035 : 0.012);
    const { bx, back, L } = club.fit;
    club.root.rotation.set(0, -a, tilt, 'YXZ'); club.swing.rotation.x = clubAng;
    const ox = -Math.sin(tilt) * L - bx * Math.cos(tilt), oy = Math.cos(tilt) * L - bx * Math.sin(tilt) + 0.03;
    club.root.position.set(src.x + Math.cos(a) * ox - Math.sin(a) * back, y + oy + (1 - showK) * 0.35, src.z + Math.sin(a) * ox + Math.cos(a) * back);
    club.root.scale.setScalar(Math.max(0.001, 0.55 + 0.45 * showK));
  }

  // Aim marks
  const showAim = state === 'aim' || state === 'timing';
  aimView.group.visible = showAim;
  slopeShow += (((state === 'aim' || state === 'timing' || state === 'swing') && (putt || dist < 28) ? 1 : 0) - slopeShow) * Math.min(1, dt * 6);
  slopeView.mesh.visible = slopeShow > 0.02; slopeView.mat.uniforms.uA.value = slopeShow; if (putt) slopeView.mat.uniforms.uC.value.set((ball.x + pin.x) / 2, ground(pin.x, pin.z), (ball.z + pin.z) / 2); else slopeView.mat.uniforms.uC.value.copy(pinObj.group.position);
  uniforms.grid.value = putt ? slopeShow : 0;
  fx.update(Math.min(dt, 0.05) * (state === 'play' ? Math.min(1, rate) : 1));
  shake *= Math.exp(-dt * 14);

  camera.position.copy(cur.pos);
  if (shake > 0.01) camera.position.y += Math.sin(now * 90) * 0.018 * shake;
  camera.lookAt(cur.look); if (Math.abs(camera.fov - cur.fov) > 0.01) { camera.fov = cur.fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld(); sky.position.copy(camera.position);
  if (showAim) {
    const L = power ? (putt ? power * putMax : locked ? tgt : power * full) : reach();
    aimView.update(ball.x, ball.z, dir.x, dir.z, Math.max(L, putt ? 0.15 : 2), camera.position, putt, putt ? 0.09 : clamp(tgt * 0.022, 0.5, 4), ground, power && !putt ? tgt : 0, !putt && power > 0 && locked); landLen = L;
  }
  // Keep ball and flag readable at any distance.
  const px = H / (2 * Math.tan((camera.fov * Math.PI) / 360)), bd = camera.position.distanceTo(ballPos);
  const inHole = shot && shot.holed && state !== 'aim' && Math.hypot(ballPos.x - pin.x, ballPos.z - pin.z) < 0.2;
  const bs = inHole ? 1 : Math.max(1, (4.6 * bd) / px / BALL_R); ballMesh.scale.setScalar(bs);
  const gy = ground(ballPos.x, ballPos.z), alt = Math.max(0, ballPos.y - gy - BALL_R);
  // An enlarged ball is lifted by the extra radius, so it always sits on the turf, never in it.
  if (state !== 'play' && state !== 'rest' && state !== 'done') ballPos.y = gy + BALL_R;
  ballMesh.position.copy(ballPos); if (!inHole) ballMesh.position.y = Math.max(ballPos.y + BALL_R * (bs - 1), gy + BALL_R * bs);
  ballShadow.visible = ballMesh.visible && !(inHole && ballPos.y < gy); ballShadow.position.set(ballPos.x - SUN.x * alt * 0.6, 0, ballPos.z - SUN.z * alt * 0.6);
  ballShadow.position.y = ground(ballShadow.position.x, ballShadow.position.z) + 0.006 + bd * 0.0006;
  ballShadow.scale.setScalar(BALL_R * 3.4 * bs * (1 + Math.min(alt, 30) * 0.05)); ballShadow.material.opacity = 1 / (1 + alt * 0.05);
  const pd = camera.position.distanceTo(pinObj.group.position); pinObj.top.scale.setScalar(clamp((34 * pd) / px / 2.3, 1, 7) * 1);
  pinObj.halo.scale.setScalar(Math.max(CUP * 1.02, (7 * pd) / px)); pinObj.halo.material.opacity = 1 - pinShow;
  const hidePin = putt && dist < 40 && ['aim', 'timing', 'swing', 'play', 'settle', 'rest'].includes(state);
  pinShow += ((hidePin ? 0 : 1) - pinShow) * Math.min(1, dt * 5); pinObj.top.visible = pinShow > 0.03; pinObj.top.position.y = (1 - pinShow) * 1.6; pinObj.top.scale.multiplyScalar(0.3 + 0.7 * pinShow);
  labels(showAim);
}
let dialX = 0, dialY = 0, wish = 0, tgt = 0, full = 1, spin = 0, zone = 1, locked = false, swapTo = null, meterLeft = 0, landLen = 0, lookOut = 0;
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

let manual = query.has('manual'), last = 0, slow = 0, count = 0, skip = false;
function loop(t) {
  requestAnimationFrame(loop);
  if (document.hidden || state === 'sorry') { last = t; return; }
  // Nothing much is moving while you line up, so half the frames will do.
  const idle = (state === 'aim' && !ptr && !tween && !dirty && !look && stateT > 0.6) || state === 'done' || state === 'title';
  if (idle && (skip = !skip) && t - last < 24) return;
  const raw = (t - last) / 1000; last = t; dirty = false;
  step(Math.min(raw, 0.1)); renderer.render(scene, camera);
  // If the phone can't keep up, soften the picture before the swing suffers.
  if (!idle && raw < 0.25) { slow += raw; if (++count === 45) { if (slow / 45 > 1 / 42 && scale > 0.8) { scale = Math.max(0.8, scale * 0.82); resize(); } count = 0; slow = 0; } }
}

/* ----------------------------------------------------------------- buttons */
$('bPlay').onclick = () => { unlock(); sfx.tap(); newHole(); query.has('at') ? setupShot(true) : startFly(); };
$('bAgain').onclick = () => { sfx.tap(); if (window.__newer) return location.replace(window.__newer); newHole(); setupShot(true); };
$('cPrev').onclick = () => { if (clubI > 0) { clubI--; sfx.tap(); clubHud(); hints(); dirty = true; } };
$('cNext').onclick = () => { if (clubI < PUTTER - 1) { clubI++; sfx.tap(); clubHud(); hints(); dirty = true; } };
$('bLook').onclick = () => { sfx.tap(); toggleLook(); };
function spinHud() { const b = $('bSpin'); b.hidden = !canSpin(clubI); b.dataset.s = spin; b.lastElementChild.textContent = ['Spin', 'Some spin', 'Max spin'][spin]; }
$('bSpin').onclick = () => { spin = (spin + 1) % 3; sfx.tap(); taught(16); spinHud(); hints(); dirty = true; };
$('bMute').onclick = () => { unlock(); setMuted(!isMuted()); app.classList.toggle('muted', isMuted()); sfx.tap(); };
app.classList.toggle('muted', isMuted());
document.addEventListener('visibilitychange', () => sleep(document.hidden));

new ResizeObserver(resize).observe(app);
newHole(); resize(); setState('title'); step(0.001);
if (!manual) { renderer.compile(scene, camera); requestAnimationFrame((t) => { last = t; loop(t); }); }
window.__tp = {
  step(dt, draw) { step(dt); if (draw) renderer.render(scene, camera); }, THREE, renderer, course,
  scene, get s() { return { state, clubShow, drawn: club.id, tgt, full, spin, zone, locked, look, v: timing && timing.v, clubY: club.root.position.y, ballY: ballMesh.position.y, ballR: BALL_R * ballMesh.scale.x, gy: ground(ballPos.x, ballPos.z), ball, pin, strokes, aim, clubI, putt, dist, power, shot, putMax, playT, T: plan && plan.T, scale, cam: cur.pos.toArray(), look: cur.look.toArray(), info: renderer.info.render }; },
  needle: () => (timing ? needleAt(now) : null),
  shoot(s) { aim = (s.a / 65536) * TAU; clubI = s.c; power = putt ? s.p / 100 / putMax : s.p / 1000; timing = timing || { ms: 0 }; locked = !putt && onTarget(power); pendingShot = s; hint(''); setState('swing'); prepare(); },
};
