// The mood of the hole in one place: light, air, sky and the shared painted textures.
// Everything is generated on the phone, so there is nothing extra to download.
import * as THREE from 'three';
import { rng } from '../sim/dmath.js';

/** A value every material shares. three.js copies uniforms when it sets a material up; these stay one and the same. */
const live = (v) => { v.clone = () => v; return v; };
const color = () => live(new THREE.Color());
/** The light and air of the hole on screen. Changing hole changes these numbers, never the materials, so nothing is rebuilt. */
export const MOOD = {
  sun: live(new THREE.Vector3(-0.7, 0.5, -0.51).normalize()), sunColor: new THREE.Color(),
  horizon: color(), glow: color(), mid: color(), top: color(), halo: color(), cloudLo: color(), cloudHi: color(), cloudSun: color(), wisp: color(),
  air: live(new THREE.Vector3()), sky: live(new THREE.Vector4()), // mist, mist top, unused; cloud banks, stars, sun disc, northern lights
};
const TURF = ['roughLo', 'roughHi', 'dry', 'fairLo', 'fairHi', 'fringe', 'greenLo', 'greenHi', 'teeLo', 'teeHi', 'sand', 'earth', 'bank', 'rock', 'rockLo'];
export const turfColors = { value: TURF.map(() => new THREE.Vector3()) };
/** Names for the turf colors inside shaders. */
export const TURF_DEFS = 'uniform vec3 uTurf[15]; uniform vec4 uLand;\n' + TURF.map((n, i) => `#define ${n} uTurf[${i}]`).join('\n') + '\n';
/** Steepness where rock starts, how much of it shows, height of the shore band, height of the snow line. blades: length of the rough. */
export const landShape = { uLand: { value: live(new THREE.Vector4()) }, uBlade: { value: 1 }, uStrata: { value: 0 } };
export const waterColors = { uDeep: { value: color() }, uShallow: { value: color() }, uShine: { value: 1 }, uFoam: { value: 0.3 }, uKind: { value: 0 } };
export const SKY_UNIFORMS = { uSunD: { value: MOOD.sun }, uHorizon: { value: MOOD.horizon }, uGlow: { value: MOOD.glow }, uMid: { value: MOOD.mid }, uTop: { value: MOOD.top }, uHalo: { value: MOOD.halo }, uCloudLo: { value: MOOD.cloudLo }, uCloudHi: { value: MOOD.cloudHi }, uCloudSun: { value: MOOD.cloudSun }, uWisp: { value: MOOD.wisp }, uSky: { value: MOOD.sky } };
const AIR = { uSunD: { value: MOOD.sun }, uGlow: { value: MOOD.glow }, uAir: { value: MOOD.air } };

export function setMood(t) {
  MOOD.sun.set(...t.sun).normalize(); MOOD.sunColor.setRGB(...t.sunColor);
  for (const k of ['horizon', 'glow', 'mid', 'top', 'halo', 'cloudLo', 'cloudHi', 'cloudSun', 'wisp']) MOOD[k].setRGB(...t[k]);
  MOOD.air.set(t.mist, t.mistTop, 0); MOOD.sky.set(t.clouds, t.stars, t.disc, t.aurora);
  landShape.uLand.value.set(...t.land); landShape.uBlade.value = t.blades; landShape.uStrata.value = t.strata;
  TURF.forEach((n, i) => turfColors.value[i].set(...t.turf[n])); waterColors.uDeep.value.setRGB(...t.water.deep); waterColors.uShallow.value.setRGB(...t.water.shallow); waterColors.uFoam.value = t.water.foam; waterColors.uShine.value = t.water.shine; waterColors.uKind.value = t.water.kind;
}

/** Rewrites three.js's fog and tone curve so every material shares the same air. */
export function installLook() {
  const C = THREE.ShaderChunk;
  Object.assign(THREE.UniformsLib.fog, AIR); for (const k of ['basic', 'lambert', 'standard', 'physical', 'phong', 'points', 'sprite']) if (THREE.ShaderLib[k]) Object.assign(THREE.ShaderLib[k].uniforms, AIR);
  C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogV;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\nvFogV = mvPosition.xyz;\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG
    uniform vec3 fogColor; varying vec3 vFogV; uniform float fogNear; uniform float fogFar;
    #ifndef HAS_SKY
    uniform vec3 uSunD; uniform vec3 uGlow;
    #endif
    uniform vec3 uAir;
    vec3 airColor(float s){ return mix(fogColor, uGlow, pow(max(s, 0.), 3.) * .7); }
    #endif`;
  C.fog_fragment = `#ifdef USE_FOG
    { float fd = length(vFogV); vec3 sv = (viewMatrix * vec4(uSunD, 0.)).xyz;
      float hy = cameraPosition.y + dot(vFogV, viewMatrix[1].xyz);
      float ff = 1. - exp(-max(0., fd - fogNear) * fogFar);
      // Mist lies in the low ground.
      float mist = (1. - exp(-max(0., fd - 110.) * .003)) * (1. - smoothstep(uAir.y * .15, uAir.y, hy)) * uAir.x;
      gl_FragColor.rgb = mix(gl_FragColor.rgb, airColor(dot(vFogV / fd, sv)), clamp(ff + mist * (1. - ff), 0., 1.)); }
    #endif`;
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
    vec3 CustomToneMapping( vec3 color ) {
      color *= toneMappingExposure;
      color = mix(vec3(dot(color, vec3(.2126, .7152, .0722))), color, 1.04);
      color = max(color, 0.);
      return clamp((color * (2.51 * color + .03)) / (color * (2.43 * color + .59) + .14), 0., 1.);
    }`);
}

export const NOISE = `
  float h2(vec2 p){ p = fract(p * vec2(.1031,.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }`;

/** A tiling cloud sheet, drawn once by the graphics chip. */
function cloudTile(renderer) {
  const rt = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const mat = new THREE.ShaderMaterial({
    depthTest: false, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 u; ${NOISE}
      float pn(vec2 p, float r){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec2 a=mod(i,r), b=mod(i+1.,r);
        return mix(mix(h2(a+7.),h2(vec2(b.x,a.y)+7.),f.x), mix(h2(vec2(a.x,b.y)+7.),h2(b+7.),f.x), f.y); }
      float fb(vec2 p){ float s=0., a=.5, r=5.; for(int i=0;i<6;i++){ s+=a*pn(p*r, r); a*=.52; r*=2.; } return s; }
      void main(){ float d = fb(u + .06 * vec2(fb(u), fb(u.yx))); float l = fb(u + vec2(-.02, .035)); gl_FragColor = vec4(d, clamp(.5 + (d - l) * 3., 0., 1.), 0., 1.); }`,
  });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), s = new THREE.Scene(); s.add(q);
  renderer.setRenderTarget(rt); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(null);
  mat.dispose(); q.geometry.dispose();
  return rt.texture;
}

/** Sky without clouds. Used by the sky itself and by water. */
export const SKY_GLSL = `
  #define HAS_SKY
  uniform vec3 uSunD; uniform vec3 uHorizon; uniform vec3 uGlow; uniform vec3 uMid; uniform vec3 uTop; uniform vec3 uHalo;
  vec3 skyBase(vec3 d){ float h = max(d.y, 0.); float s = max(dot(d, uSunD), 0.);
    vec3 c = mix(uHorizon, uMid, smoothstep(-.02, .15, h)); c = mix(c, uTop, smoothstep(.2, .95, h));
    return mix(c, uGlow, pow(s, 3.) * .85 * (1. - smoothstep(0., .6, h)) ) + uHalo * (pow(s, 18.) * .35 + pow(s, 160.) * .8); }`;

export function buildSky(renderer, uniforms) {
  const tile = cloudTile(renderer);
  const m = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth, fog: false, uniforms: { ...SKY_UNIFORMS, uC: { value: tile }, uT: uniforms.time },
    vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .999999; }',
    fragmentShader: `varying vec3 v; uniform sampler2D uC; uniform float uT; uniform vec3 uCloudLo; uniform vec3 uCloudHi; uniform vec3 uCloudSun; uniform vec3 uWisp; uniform vec4 uSky; ${SKY_GLSL}
      void main(){ vec3 d = normalize(v); vec3 c = skyBase(d); float s = max(dot(d, uSunD), 0.), h = max(d.y, 0.);
        if (uSky.y > .01) {
          // Stars: one in a few of the cells of a grid wrapped round the sky, each with its own slow twinkle.
          vec3 g = d * 90., id = floor(g), f = fract(g) - .5; float r = fract(sin(dot(id, vec3(12.99, 78.23, 37.72))) * 43758.5);
          vec3 off = (vec3(fract(r * 7.1), fract(r * 13.7), fract(r * 23.3)) - .5) * .6; float star = smoothstep(.11, .0, length(f - off)) * step(.93, r);
          c += vec3(.95, .95, 1.1) * star * uSky.y * smoothstep(.04, .4, h) * (.65 + .35 * sin(uT * (1. + fract(r * 31.) * 2.) + r * 60.)) * (.4 + fract(r * 51.));
        }
        if (uSky.w > .01) {
          // Northern lights: two curtains that fold and drift, sharp along the hem and fading upwards.
          for (int i = 0; i < 2; i++) {
            float k = float(i), az0 = atan(d.x, -d.z), wave = texture2D(uC, vec2(az0 * .16 + k * .37 + uT * .0012, .3 + k * .4)).r - .5;
            float hem = .2 + k * .17 + wave * .75 + .05 * sin(az0 * 3. + k * 2.), up = h - hem;
            float rays = .45 + .9 * texture2D(uC, vec2(az0 * 1.5 + wave * 1.4 + uT * .003 * (1. - 2. * k), .7 + h * .05)).r, body = smoothstep(-.012, .035, up) * exp(-max(up, 0.) * (6.5 - k * 2.));
            float patchy = smoothstep(.36, .62, texture2D(uC, vec2(az0 * .23 - uT * .0009, .11 + k * .5)).r);
            c += mix(vec3(.08, .95, .5), vec3(.42, .16, .8), smoothstep(.05, .34, up)) * body * rays * rays * patchy * (.85 - .3 * k) * uSky.w;
          }
        }
        // High thin cloud, stretched by the breeze.
        vec2 p = d.xz / (h + .16); vec4 a = texture2D(uC, p * vec2(.09, .16) + uT * .0006);
        c = mix(c, mix(uWisp, uCloudSun * vec3(.885, .933, 1.057), s * s), smoothstep(.52, .8, a.r) * .5 * smoothstep(.04, .22, h));
        // A bank of cumulus sitting on the horizon.
        float az = atan(d.x, -d.z); vec4 b = texture2D(uC, vec2(az * .42 + uT * .0004, h * 1.5 + .13));
        float cover = smoothstep(.0, .09, b.r - .43 - h * 1.05) * smoothstep(.0, .05, h);
        vec3 lit = mix(uCloudLo, uCloudHi, clamp(b.g * 1.15 + h * .7 - .1, 0., 1.)); lit = mix(lit, uCloudSun, pow(s, 4.) * .7);
        c = mix(c, lit, cover * .8 * uSky.x * (1. - smoothstep(.2, .42, h)));
        c += uCloudSun * smoothstep(.9990, .9995, s) * 2. * uSky.z;
        gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  }));
  m.renderOrder = 10; m.frustumCulled = false; // last of the solid things, so hidden sky is never painted
  return m;
}

/* ------------------------------------------------------- painted textures */
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** Tiling close-up detail: R long grass, G mown turf, B sand, A soft clumping. */
export function detailTexture() {
  const N = 512, R = rng(5), layer = (paint) => { const c = canvas(N), x = c.getContext('2d', { willReadFrequently: true }); paint(x); return x.getImageData(0, 0, N, N).data; };
  const wrap = (x, px, py, r, f) => { for (const ox of [0, N, -N]) for (const oy of [0, N, -N]) if (px + ox > -r && px + ox < N + r && py + oy > -r && py + oy < N + r) f(px + ox, py + oy); };
  const blades = (n, len, wid, base) => layer((x) => {
    x.fillStyle = `rgb(${base},${base},${base})`; x.fillRect(0, 0, N, N); x.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const px = R() * N, py = R() * N, a = -Math.PI / 2 + (R() - 0.5) * 1.9, l = len * (0.5 + R()), v = Math.round(70 + (i / n) * 90 + R() * 85);
      x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = wid * (0.6 + R() * 0.8);
      wrap(x, px, py, l, (qx, qy) => { x.beginPath(); x.moveTo(qx, qy); x.quadraticCurveTo(qx + Math.cos(a) * l * 0.5, qy + Math.sin(a) * l * 0.6, qx + Math.cos(a + 0.18) * l, qy + Math.sin(a) * l); x.stroke(); });
    }
  });
  const long = blades(5200, 34, 2.6, 80), short = blades(15000, 9, 1.3, 105);
  const out = new Uint8Array(N * N * 4), low = new Float32Array(32 * 32).map(() => R());
  const at = (i, j) => low[(j & 31) * 32 + (i & 31)], sm = (t) => t * t * (3 - 2 * t);
  for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k += 4) {
    const u = x / 16, v = y / 16, i = u | 0, j = v | 0, f = sm(u - i), g = sm(v - j);
    const n = (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
    out[k] = long[k]; out[k + 1] = short[k]; out[k + 2] = 128 + (R() - 0.5) * 120 + (n - 0.5) * 50 - (R() < 0.012 ? 80 : 0); out[k + 3] = n * 255;
  }
  const t = new THREE.DataTexture(out, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** Foliage sheet. Cells: broad leaves, pine bough, meadow plants, reeds. */
export function foliageTexture() {
  const N = 1024, H = N / 2, c = canvas(N), x = c.getContext('2d'), R = rng(12);
  const grey = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
  // Broad leaves: clustered sprays, dark underneath and bright on top.
  for (let i = 0; i < 330; i++) {
    const q = i / 330, a = R() * 6.283, r = Math.sqrt(R()) * 205 * (1 - 0.12 * Math.sin(a * 5 + 1)), px = 256 + Math.cos(a) * r, py = 256 + Math.sin(a) * r * 0.94, l = 25 + R() * 20, t = R() * 6.283;
    x.save(); x.translate(px, py); x.rotate(t); const v = Math.round(92 + q * 105 + R() * 50);
    x.fillStyle = grey(v); x.beginPath(); x.moveTo(-l, 0); x.quadraticCurveTo(-l * 0.1, -l * 0.62, l, 0); x.quadraticCurveTo(-l * 0.1, l * 0.62, -l, 0); x.fill();
    x.strokeStyle = grey(Math.max(40, v - 45), 0.6); x.lineWidth = 2; x.beginPath(); x.moveTo(-l * 0.8, 0); x.lineTo(l * 0.8, 0); x.stroke(); x.restore();
  }
  // Pine bough: grows from the left edge outwards, drooping sprays of needles.
  const spray = (x0, y0, a, len, w, depth) => {
    const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len;
    x.strokeStyle = grey(70); x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
    const n = Math.round(len / 5);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const t = (i + R()) / n, bx = x0 + (x1 - x0) * t, by = y0 + (y1 - y0) * t, b = a + s * (0.55 + R() * 0.5), l = (30 - depth * 5) * (1 - t * 0.45) * (0.75 + R() * 0.5);
      x.strokeStyle = grey(Math.round(95 + R() * 130)); x.lineWidth = 4; x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + Math.cos(b) * l, by + Math.sin(b) * l); x.stroke();
    }
    if (depth < 1) for (let i = 1; i < 8; i++) for (const s of [-1, 1]) spray(x0 + (x1 - x0) * i / 8.5, y0 + (y1 - y0) * i / 8.5, a + s * 0.72, len * 0.42 * (1 - i / 11), w * 0.5, depth + 1);
  };
  x.lineCap = 'round'; x.save(); x.beginPath(); x.rect(H + 4, 4, H - 8, H - 8); x.clip(); spray(H + 8, 256, 0, 450, 9, 0); x.restore();
  // Meadow plants: arching blades with seed heads, roots at the bottom of the cell.
  const tuft = (ox, oy, n, hgt, lean, wid, head) => { for (let i = 0; i < n; i++) {
    const px = ox + 256 + (R() - 0.5) * 230, h = hgt * (0.55 + R() * 0.45), b = (R() - 0.5) * lean + (px - ox - 256) * 0.5, v = Math.round(105 + R() * 125), ty = oy + 506 - h, tx = px + b;
    const g = x.createLinearGradient(0, oy + 508, 0, ty); g.addColorStop(0, grey(Math.round(v * 0.45))); g.addColorStop(1, grey(v)); x.fillStyle = g;
    x.beginPath(); x.moveTo(px - wid, oy + 508); x.quadraticCurveTo(px - wid * 0.4 + b * 0.15, oy + 506 - h * 0.6, tx, ty); x.quadraticCurveTo(px + wid * 1.2 + b * 0.2, oy + 506 - h * 0.6, px + wid, oy + 508); x.fill();
    if (head && i % 5 === 0) { x.save(); x.translate(tx, ty + 14); x.rotate(b * 0.003); x.fillStyle = grey(i % 2 ? 62 : 74); x.beginPath(); x.ellipse(0, 0, 9, 36, 0, 0, 7); x.fill(); x.restore(); }
  } };
  tuft(0, H, 70, 430, 190, 8, false); tuft(H, H, 40, 490, 90, 9, true);
  const im = x.getImageData(0, 0, N, N), d = im.data;
  // Bleed colour outwards so smaller mip levels don't pick up dark fringes.
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) d[i] = d[i + 1] = d[i + 2] = 120;
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), N, N, THREE.RGBAFormat); t.flipY = false;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true;
  return t;
}
/** Cell corners in the foliage sheet: [u0, vTop, u1, vBottom]. Row 0 of the picture is v = 0. */
export const CELL = { leaf: [0, 0, 0.5, 0.5], pine: [0.5, 0, 1, 0.5], meadow: [0, 0.5, 0.5, 1], reed: [0.5, 0.5, 1, 1] };
