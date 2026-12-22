import * as THREE from 'three';

function lines(ranges) {
  const out = [];
  for (const [a, b, step] of ranges) {
    const n = Math.max(1, Math.round((b - a) / step));
    for (let i = 0; i < n; i++) out.push(a + ((b - a) * i) / n);
  }
  out.push(ranges[ranges.length - 1][1]);
  return out;
}

/** One continuous mesh whose grid is fine around the green and coarse far away. */
export function buildTerrain(course, uniforms) {
  const def = course.def, [bx0, bx1, bd0, bd1] = def.bounds, g = def.green;
  const X = lines([[-620, -320, 100], [-320, bx0 - 40, 24], [bx0 - 40, bx0, 6], [bx0, g.x - 22, 2.6], [g.x - 22, g.x + 26, 0.6], [g.x + 26, bx1, 2.6], [bx1, bx1 + 40, 6], [bx1 + 40, 360, 24], [360, 660, 100]]);
  const D = lines([[-330, -130, 66], [-130, bd0, 14], [bd0, -9, 3], [-9, 9, 1], [9, g.d - 24, 2.4], [g.d - 24, g.d + 22, 0.6], [g.d + 22, bd1, 2.6], [bd1, bd1 + 60, 7], [bd1 + 60, 560, 28], [560, 960, 100]]);
  const nx = X.length, nd = D.length;
  const pos = new Float32Array(nx * nd * 3);
  for (let j = 0, k = 0; j < nd; j++) for (let i = 0; i < nx; i++) {
    let h = course.height(X[i], -D[j]);
    // Distant ground swells into hills that frame the hole. Never in play.
    const o = Math.max(0, bx0 - 30 - X[i], X[i] - bx1 - 30, bd0 - 30 - D[j], D[j] - bd1 - 40);
    h += Math.min(1, o / 200) * (26 + 16 * Math.sin(X[i] * 0.011 + 1) * Math.cos(D[j] * 0.009));
    pos[k++] = X[i]; pos[k++] = h; pos[k++] = -D[j];
  }
  const idx = new Uint32Array((nx - 1) * (nd - 1) * 6);
  for (let j = 0, k = 0; j < nd - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx[k++] = a; idx[k++] = b; idx[k++] = d; idx[k++] = a; idx[k++] = d; idx[k++] = c;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  // Distance to each surface edge, stored in a small texture. The shader turns this
  // into crisp edges at any zoom.
  const mw = 192, mh = 384;
  const data = new Uint8Array(mw * mh * 4);
  const enc = (v) => Math.max(0, Math.min(255, Math.round((v / 6) * 127.5 + 127.5)));
  for (let j = 0, k = 0; j < mh; j++) for (let i = 0; i < mw; i++) {
    const x = bx0 + ((i + 0.5) / mw) * (bx1 - bx0), d = bd0 + ((j + 0.5) / mh) * (bd1 - bd0);
    data[k++] = enc(Math.min(course.sd.fair(x, d)));
    data[k++] = enc(course.sd.green(x, d));
    data[k++] = enc(course.sd.sand(x, d));
    data[k++] = enc(course.sd.tee(x, d));
  }
  const mask = new THREE.DataTexture(data, mw, mh, THREE.RGBAFormat);
  mask.magFilter = mask.minFilter = THREE.LinearFilter;
  mask.needsUpdate = true;

  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uMask = { value: mask };
    s.uniforms.uB = { value: new THREE.Vector4(bx0, bd0, bx1 - bx0, bd1 - bd0) };
    s.uniforms.uCup = uniforms.cup; s.uniforms.uGrid = uniforms.grid;
    s.uniforms.uWater = { value: def.waterLevel };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform sampler2D uMask; uniform vec4 uB; uniform vec4 uCup; uniform float uWater; uniform float uGrid;
      float h2(vec2 p){ p = fract(p * vec2(.1031,.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }`)
      .replace('#include <color_fragment>', `
      vec2 q = vec2(vW.x, -vW.z);
      vec2 cq = vW.xz - uCup.xy;
      if (dot(cq, cq) < uCup.z) discard;
      vec4 sd = (texture2D(uMask, (q - uB.xy) / uB.zw) - .5) * 12.;
      if (q.x < uB.x || q.x > uB.x + uB.z || q.y < uB.y || q.y > uB.y + uB.w) sd = vec4(6.);
      float dist = length(vViewPosition);
      float aa = clamp(dist * .004, .02, 1.2);
      float n1 = vn(q * .09), n2 = vn(q * .55), n3 = vn(q * 5.);
      float near = 1. - smoothstep(12., 60., dist);
      vec3 col = mix(vec3(.105,.235,.052), vec3(.175,.32,.07), n1 * .7 + n2 * .3);
      col *= 1. + (n3 - .5) * .5 * near;
      float stripe = smoothstep(-.12, .12, sin((q.x + q.y * .16) * .62));
      vec3 fw = mix(vec3(.235,.44,.085), vec3(.3,.52,.115), stripe) * (1. + (n3 - .5) * .14 * near + (n1 - .5) * .1);
      col = mix(col, fw, 1. - smoothstep(-aa, aa, sd.r));
      vec3 fr = vec3(.25,.47,.1);
      col = mix(col, fr, 1. - smoothstep(1.8 - aa, 1.8 + aa, sd.g));
      float s2 = smoothstep(-.1, .1, sin((q.x * .8 - q.y * .6) * 1.9));
      vec3 gr = mix(vec3(.36,.6,.17), vec3(.405,.65,.2), s2) * (1. + (n3 - .5) * .05 * near);
      if (uGrid > .01) {
        vec2 e = abs(fract(q + .5) - .5), w = fwidth(q) * .75 + .008;
        float l = max(1. - smoothstep(w.x * .5, w.x * 1.5, e.x), 1. - smoothstep(w.y * .5, w.y * 1.5, e.y));
        gr = mix(gr, vec3(.16, .36, .1), l * .34 * uGrid * (1. - smoothstep(10., 24., dist)));
      }
      col = mix(col, gr, 1. - smoothstep(-aa, aa, sd.g));
      col = mix(col, mix(vec3(.3,.53,.13), vec3(.34,.58,.155), step(.5, fract(q.x * .5))), 1. - smoothstep(-aa, aa, sd.a));
      vec3 sand = vec3(.86,.74,.5) * (.94 + n2 * .1 + (n3 - .5) * .1 * near);
      col = mix(col, col * .62, 1. - smoothstep(.0, .35 + aa, sd.b));
      col = mix(col, sand, 1. - smoothstep(-aa, aa, sd.b + .06));
      col = mix(col, vec3(.17,.16,.09), 1. - smoothstep(uWater + .02, uWater + .42, vW.y));
      diffuseColor.rgb = col;`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;

  const find = (arr, v) => {
    let lo = 0, hi = arr.length - 2;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (arr[m] <= v) lo = m; else hi = m - 1; }
    return lo;
  };
  /** Height of the drawn mesh, so things sit on it exactly. */
  function meshHeight(x, z) {
    const d = -z, i = find(X, x), j = find(D, d);
    const u = (x - X[i]) / (X[i + 1] - X[i]), v = (d - D[j]) / (D[j + 1] - D[j]);
    const at = (a, b) => pos[(b * nx + a) * 3 + 1];
    const h00 = at(i, j), h10 = at(i + 1, j), h01 = at(i, j + 1), h11 = at(i + 1, j + 1);
    return u >= v ? h00 + (h10 - h00) * u + (h11 - h10) * v : h00 + (h11 - h01) * u + (h01 - h00) * v;
  }
  return { mesh, meshHeight, tris: idx.length / 3 };
}
