import * as THREE from 'three';
import { SKY_GLSL, SKY_UNIFORMS, waterColors } from './look.js';

/** Tiling ripple normals, made from a handful of whole-number waves so the edges meet. */
let ripple = null;
function rippleTexture() {
  if (ripple) return ripple;
  const N = 256, out = new Uint8Array(N * N * 4), W = [];
  let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) { const a = r() * 6.283, f = 2 + r() * 13; W.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), r() * 6.283, 1 / (1 + f * 0.35)]); }
  const sin = new Float32Array(1024).map((_, i) => Math.cos((i / 1024) * Math.PI * 2));
  for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let dx = 0, dy = 0; for (const [a, b, p, m] of W) { const c = sin[(((a * x + b * y) * 4 + p * 163) | 0) & 1023] * m; dx += c * a; dy += c * b; }
    out[k++] = 128 + dx * 4.6; out[k++] = 128 + dy * 4.6; out[k++] = 255; out[k++] = 255;
  }
  const t = new THREE.DataTexture(out, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return (ripple = t);
}

export function buildWater(course, terrain, uniforms) {
  const def = course.def, group = new THREE.Group(), rip = rippleTexture();
  const U = { uRip: { value: rip }, uCube: { value: null }, uCubeOn: { value: 0 }, uCubeAt: { value: new THREE.Vector3() }, uRing: { value: new THREE.Vector4(0, 0, -99, 0) } };
  const cam = {}; let rt = null;
  for (const w of def.sea ? [def.sea] : def.water) {
    const g = new THREE.PlaneGeometry(w.rx * 2 + 20, w.rd * 2 + 20); g.rotateX(-Math.PI / 2);
    U.uCubeAt.value.set(w.x, def.waterLevel + 1.3, -w.d);
    const mat = new THREE.ShaderMaterial({
      transparent: true, fog: true,
      uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), U, terrain.shared, SKY_UNIFORMS, waterColors, { uT: uniforms.time, uWind: uniforms.wind }),
      vertexShader: `varying vec3 w; varying vec3 vFogV; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; vec4 mvPosition = viewMatrix * p; vFogV = mvPosition.xyz; gl_Position = projectionMatrix * mvPosition; }`,
      fragmentShader: `varying vec3 w; uniform float uT; uniform vec2 uWind; uniform sampler2D uRip; uniform sampler2D uGeo; uniform vec4 uB; uniform samplerCube uCube; uniform float uCubeOn; uniform vec3 uCubeAt; uniform vec4 uRing; uniform vec3 uDeep; uniform vec3 uShallow; uniform float uFoam; uniform float uShine; uniform float uKind;
        float h1(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float n1(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
        ${SKY_GLSL}
        #include <fog_pars_fragment>
        float rd0(vec2 a, vec2 b){ return distance(a, b); }
        void main(){
          vec3 e = cameraPosition - w; float d = length(e); vec3 v = e / d;
          vec2 q = vec2(w.x, -w.z); float depth = w.y - texture2D(uGeo, (q - uB.xy) / uB.zw).r;
          if (depth < -.03) discard;
          if (uKind > .5) {
            vec3 c; float al = 1.;
            if (uKind < 1.5) {
              // Lava: dark plates drifting apart, bright in the cracks and hottest along the shore.
              vec2 p = w.xz * .16 + vec2(uT * .02, uT * .013) + 90.; p += (n1(p * .7) - .5) * 1.6; float far = smoothstep(40., 260., d);
              float a1 = abs(n1(p) - .5), a2 = abs(n1(p * 2.7 + 7.) - .5), crack = min(a1 * 1.5, a2 * 2.1 + .05), beat = .8 + .2 * sin(uT * .9 + p.x * 2.);
              float hot = 1. - smoothstep(.015, .17, crack); hot = mix(hot, .34 + .3 * n1(p * .4), far); hot = max(hot, 1. - smoothstep(.05, .75, depth)); hot = max(hot, exp(-abs(rd0(w.xz, uRing.xy) - 1.5) * .8) * exp(-max(0., uT - uRing.z) * .7) * step(0., uT - uRing.z));
              c = mix(uDeep * (.5 + n1(p * 6.)), mix(uShallow, vec3(2.6, 1.5, .4), hot * hot * .55), smoothstep(.12, .7, hot)) * mix(1., beat, hot);
            } else {
              // A sea of cloud: slow, soft billows lit from the side.
              vec2 p = w.xz * .021 + vec2(uT * .006, 0.) + 60.; float a1 = n1(p) * .55 + n1(p * 2.3 + 5.) * .3 + n1(p * 5.1) * .15, a2 = n1(p + uSunD.xz * .35) * .55 + n1(p * 2.3 + 5. + uSunD.xz * .4) * .3 + n1(p * 5.1) * .15;
              c = mix(uDeep, uShallow, clamp(.45 + (a1 - a2) * 2.4 + (a1 - .5) * .9, 0., 1.)); float to = max(dot(normalize(vec3(-v.x, 0., -v.z)), normalize(vec3(uSunD.x, 0., uSunD.z))), 0.); c = mix(c, uGlow, to * to * to * .35 * smoothstep(60., 500., d));
              al = smoothstep(-.03, 1.1, depth + (a1 - .5) * .8);
            }
            gl_FragColor = vec4(c, al); vec3 clear = c;
            #include <fog_fragment>
            gl_FragColor.rgb = mix(clear, gl_FragColor.rgb, .55);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            return;
          }
          float wd = length(uWind); vec2 dir = uWind * .035 + .012;
          vec2 a = texture2D(uRip, w.xz * .085 - dir * uT).rg - .5, b = texture2D(uRip, w.zx * vec2(.21, -.21) + dir.yx * uT * 1.7 + .3).rg - .5, c = texture2D(uRip, w.xz * .021 - dir * uT * .2).rg - .5;
          float amp = (.05 + .022 * min(wd, 6.)) / (1. + d * .008) * (.45 + 1.4 * smoothstep(-.12, .2, c.x));
          vec2 n2 = (a + b * .8) * amp * 2.4;
          // Rings spreading from the last splash.
          float rt = uT - uRing.z, rd = distance(w.xz, uRing.xy), rw = rt * 1.9;
          float ring = sin((rd - rw) * 7.) * exp(-abs(rd - rw * .7) * .9) * exp(-rt * .75) * step(0., rt) * step(rd, rw + .6) * uRing.w;
          n2 += (w.xz - uRing.xy) / max(rd, .05) * ring * .45;
          vec3 n = normalize(vec3(n2.x, 1., n2.y));
          float fr = .03 + .97 * pow(1. - max(dot(n, v), 0.), 4.5);
          vec3 r = reflect(-v, n); r.y = abs(r.y) + .01;
          vec3 sky = skyBase(normalize(r));
          if (uCubeOn > .5) {
            // The reflection was pictured from mid-pond, so aim it at a dome of about the treeline's distance.
            vec3 o = (w - uCubeAt) / 95.; float bq = dot(o, r); vec3 hit = o + r * (-bq + sqrt(max(0., bq * bq - dot(o, o) + 1.)));
            sky = textureCube(uCube, vec3(-hit.x, hit.y, hit.z)).rgb;
          }
          vec3 deep = mix(uShallow, uDeep, smoothstep(.05, 1.1, depth));
          vec3 col = mix(deep, sky, clamp(fr * 1.1 + .06, 0., uShine));
          float sp = pow(max(dot(r, uSunD), 0.), 420.); col += uHalo * vec3(1., 1.11, 1.39) * sp * 5.;
          // A bright, breathing line where the water meets the bank.
          float lap = .05 + .035 * sin(uT * 1.1 + a.x * 16.) + a.y * .08; col += vec3(.5, .52, .45) * (1. - smoothstep(0., .05, abs(depth - lap))) * uFoam;
          gl_FragColor = vec4(col, smoothstep(-.02, .16, depth) * mix(.72, .97, smoothstep(0., .6, depth)));
          vec3 clear = gl_FragColor.rgb;
          #include <fog_fragment>
          gl_FragColor.rgb = mix(clear, gl_FragColor.rgb, mix(.3, 1., uShine)); // open sea keeps its color out to the horizon
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const m = new THREE.Mesh(g, mat); m.position.set(w.x, def.waterLevel, -w.d); m.renderOrder = 1; group.add(m);
  }
  return {
    group, U,
    /** Photograph the surroundings once from the middle of the pond. */
    capture(renderer, scene, size, hide) {
      if (rt) { rt.dispose(); rt = null; }
      U.uCubeOn.value = 0; if (!size || !def.water.length) return;
      rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      const c = new THREE.CubeCamera(0.3, 1700, rt), seen = hide.map((h) => h.visible); c.position.copy(U.uCubeAt.value); hide.forEach((h) => (h.visible = false)); group.visible = false;
      c.update(renderer, scene); hide.forEach((h, i) => (h.visible = seen[i])); group.visible = true;
      U.uCube.value = rt.texture; U.uCubeOn.value = 1;
    },
    dispose() { if (rt) rt.dispose(); group.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); },
    splash(x, z, t) { U.uRing.value.set(x, z, t, 1); },
  };
}
