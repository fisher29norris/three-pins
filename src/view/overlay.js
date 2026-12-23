import * as THREE from 'three';

const COL = { cream: 0xfff6df, coral: 0xf0583a };

/** Dotted aim line and landing ring laid over the ground. */
export function buildAim() {
  const N = 46, g = new THREE.Group();
  const dg = new THREE.CircleGeometry(1, 10); dg.rotateX(-Math.PI / 2);
  const dm = new THREE.MeshBasicMaterial({ color: COL.cream, transparent: true, opacity: 0.9, depthTest: false, toneMapped: false, fog: false });
  const dots = new THREE.InstancedMesh(dg, dm, N);
  dots.frustumCulled = false; dots.renderOrder = 5;
  const RN = 48, ringPos = new Float32Array((RN + 1) * 2 * 3), idx = [];
  for (let i = 0; i < RN; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.BufferAttribute(ringPos, 3)); rg.setIndex(idx);
  const ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: COL.coral, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthTest: false, toneMapped: false, fog: false }));
  ring.frustumCulled = false; ring.renderOrder = 6;
  // Marks where the current pull would land, separate from the target ring.
  const spot = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: COL.cream, transparent: true, opacity: 0.95, depthTest: false, toneMapped: false, fog: false }));
  spot.renderOrder = 7; g.add(dots, ring, spot);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  return {
    group: g,
    update(x, z, dirx, dirz, len, cam, putt, r, hAt, target, locked) {
      const step = putt ? Math.max(0.16, len / 34) : Math.max(1.5, len / 38), start = putt ? 0.12 : 2.5;
      let n = 0;
      for (let i = 0; i < N; i++) {
        const d = start + i * step;
        if (d > len - (putt ? 0.02 : target ? 0 : r)) break;
        p.set(x + dirx * d, 0, z + dirz * d); p.y = hAt(p.x, p.z) + (putt ? 0.004 : 0.05);
        const cd = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z);
        const k = Math.max(putt ? 0.011 : 0.03, cd * 0.0021);
        s.set(k, 1, k * (putt ? 1.6 : 2.6)); m.compose(p, q, s); dots.setMatrixAt(n++, m);
      }
      dots.count = n; dots.instanceMatrix.needsUpdate = true;
      const at = target || len, cx = x + dirx * at, cz = z + dirz * at;
      spot.visible = !!target;
      if (target) { const sx = x + dirx * len, sz = z + dirz * len, k = Math.max(0.25, Math.hypot(sx - cam.x, sz - cam.z) * 0.0075); spot.position.set(sx, hAt(sx, sz) + 0.1, sz); spot.scale.setScalar(k); }
      ring.material.color.set(locked ? 0xf2b632 : COL.coral);
      const w = Math.max(r * (putt ? 0.2 : 0.07), Math.hypot(cx - cam.x, cz - cam.z) * 0.0024);
      for (let i = 0, k = 0; i <= RN; i++) {
        const a = (i / RN) * 6.28319, c = Math.cos(a), t = Math.sin(a);
        for (const rr of [r - w, r + w]) { const px = cx + c * rr, pz = cz + t * rr; ringPos[k++] = px; ringPos[k++] = hAt(px, pz) + (putt ? 0.005 : 0.08); ringPos[k++] = pz; }
      }
      rg.attributes.position.needsUpdate = true;
    },
  };
}

/** Streaks that slide downhill across the green: longer and warmer means steeper. */
export function buildSlope(course, terrain, uniforms) {
  const pts = [], g = [0, 0], def = course.def.green, st = 0.66;
  for (let x = def.x - 19; x <= def.x + 19; x += st) for (let d = def.d - 19; d <= def.d + 19; d += st) {
    if (course.sd.green(x, d) > 0.3) continue;
    course.slope(x, -d, g);
    pts.push([x, terrain.meshHeight(x, -d), -d, g[0], g[1]]);
  }
  const base = new THREE.PlaneGeometry(1, 1); base.rotateX(-Math.PI / 2);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; geo.setAttribute('position', base.attributes.position);
  geo.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(pts.flatMap((p) => p.slice(0, 3))), 3));
  geo.setAttribute('aG', new THREE.InstancedBufferAttribute(new Float32Array(pts.flatMap((p) => p.slice(3))), 2));
  geo.instanceCount = pts.length;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uT: uniforms.time, uA: { value: 0 }, uC: { value: new THREE.Vector3() } },
    vertexShader: `attribute vec3 aP; attribute vec2 aG; uniform float uT; uniform vec3 uC; varying vec2 vU; varying float vS; varying float vF;
      void main(){ float s = length(aG); vec2 dn = s > .0001 ? -aG / s : vec2(0., 1.);
        float ph = fract(sin(dot(aP.xz, vec2(12.99, 78.23))) * 43758.5);
        float t = fract(uT * (.25 + s * 7.) + ph);
        float len = .05 + min(s, .08) * 5.5, trav = .2 + min(s, .08) * 10.;
        vec2 o = dn * ((t - .5) * trav + position.z * -len) + vec2(-dn.y, dn.x) * position.x * .034;
        vU = vec2(position.x, position.z) * 2.; vS = s;
        vec3 w = aP + vec3(o.x, dot(aG, o) + .012, o.y);
        vF = sin(t * 3.14159) * smoothstep(1.2, 2.2, distance(w, cameraPosition)) * (1. - smoothstep(9., 17., distance(aP, uC)));
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `uniform float uA; varying vec2 vU; varying float vS; varying float vF;
      void main(){ float e = 1. - smoothstep(.55, 1., length(vec2(vU.x, vU.y)));
        vec3 c = mix(vec3(1., .98, .86), vec3(1., .78, .22), smoothstep(.01, .026, vS)); c = mix(c, vec3(.96, .3, .16), smoothstep(.028, .05, vS));
        gl_FragColor = vec4(c, e * vF * uA * .95);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 4;
  return { mesh, mat, dispose() { geo.dispose(); mat.dispose(); } };
}

/** Fading ribbon behind the ball. */
export function buildTrail() {
  const N = 48, pos = new Float32Array(N * 6), al = new Float32Array(N * 2), idx = [];
  for (let i = 0; i < N; i++) al[i * 2] = al[i * 2 + 1] = i / (N - 1);
  for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('al', new THREE.BufferAttribute(al, 1)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(COL.cream) }, uO: { value: 0.8 } },
    vertexShader: 'attribute float al; varying float v; void main(){ v = al; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 uC; uniform float uO; varying float v; void main(){ gl_FragColor = vec4(uC, v * v * uO);\n#include <colorspace_fragment>\n}',
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 7;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), v = new THREE.Vector3(), s = new THREE.Vector3();
  return {
    mesh, mat,
    update(at, t, span, cam) {
      for (let i = 0; i < N; i++) {
        const tt = Math.max(0, t - span * (1 - i / (N - 1)));
        at(tt, a); at(tt + 0.02, b);
        s.subVectors(b, a); v.subVectors(a, cam); s.cross(v);
        const L = s.length(), w = Math.max(0.012, v.length() * 0.0024) * (0.25 + (0.75 * i) / N);
        if (L > 1e-7) s.multiplyScalar(w / L); else s.set(0, 0, 0);
        pos.set([a.x + s.x, a.y + s.y, a.z + s.z, a.x - s.x, a.y - s.y, a.z - s.z], i * 6);
      }
      g.attributes.position.needsUpdate = true;
    },
  };
}

/** One pooled burst system for sand, turf, leaves, water and sparks. Kinds: 0 grain, 1 soft puff, 2 blade or leaf, 3 droplet. */
export function buildParticles() {
  const N = 320, pos = new Float32Array(N * 3), col = new Float32Array(N * 4), size = new Float32Array(N * 3);
  const P = Array.from({ length: N }, () => ({ life: 0 }));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.BufferAttribute(col, 4)); g.setAttribute('aS', new THREE.BufferAttribute(size, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uH: { value: 800 } },
    vertexShader: 'attribute vec4 aC; attribute vec3 aS; varying vec4 v; varying vec2 k; uniform float uH; void main(){ v = aC; k = aS.yz; vec4 m = viewMatrix * vec4(position, 1.); gl_PointSize = clamp(aS.x * uH / -m.z, 0., aS.y > .5 && aS.y < 1.5 ? 220. : 70.); if (aC.a < .01) gl_PointSize = 0.; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec4 v; varying vec2 k; void main(){ vec2 p = gl_PointCoord - .5; float a, c = cos(k.y), s = sin(k.y);
      if (k.x < .5) a = smoothstep(.5, .36, length(p)); else if (k.x < 1.5) { a = smoothstep(.5, 0., length(p)); a *= a * .55; }
      else { p = vec2(p.x * c - p.y * s, p.x * s + p.y * c); a = k.x < 2.5 ? smoothstep(.5, .42, length(p * vec2(3.2, 1.05))) : smoothstep(.5, .3, length(p * vec2(1.9, 1.05))); }
      a *= v.a; if (a < .01) discard; gl_FragColor = vec4(v.rgb, a);\n#include <colorspace_fragment>\n}`,
  });
  const mesh = new THREE.Points(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 8;
  let head = 0, alive = 0; const c = new THREE.Color();
  const api = {
    mesh, mat, density: 1, get alive() { return alive; },
    burst(x, y, z, n, o) {
      n = Math.ceil(n * api.density);
      for (let i = 0; i < n; i++) {
        const p = P[head]; head = (head + 1) % N;
        const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * o.spread;
        p.x = x + Math.cos(a) * (o.ring || 0); p.y = y; p.z = z + Math.sin(a) * (o.ring || 0); p.g = o.g ?? 9.8; p.drag = o.drag ?? 0.6; p.k = o.kind || 0; p.rot = Math.random() * 6.28; p.spin = (Math.random() - 0.5) * 16; p.grow = o.grow || 0;
        p.vx = Math.cos(a) * r + (o.dx || 0) * (0.5 + Math.random()); p.vz = Math.sin(a) * r + (o.dz || 0) * (0.5 + Math.random()); p.vy = o.up * (0.35 + Math.random() * 0.8);
        p.max = p.life = o.life * (0.6 + Math.random() * 0.6); p.s = o.size * (0.5 + Math.random());
        c.set(o.colors[(Math.random() * o.colors.length) | 0]); p.r = c.r; p.gg = c.g; p.b = c.b; p.floor = o.floor ?? -1e9;
      }
      alive = 1;
    },
    update(dt) {
      if (!alive) return; alive = 0;
      for (let i = 0; i < N; i++) {
        const p = P[i], a = i * 3, b = i * 4;
        if (p.life > 0) {
          p.life -= dt; alive++; const k = Math.max(0, 1 - p.drag * dt);
          p.vy -= p.g * dt; p.vx *= k; p.vy *= k; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt; p.s += p.grow * dt;
          if (p.y < p.floor) { p.y = p.floor; p.vx = p.vz = p.vy = p.spin = 0; }
          pos[a] = p.x; pos[a + 1] = p.y; pos[a + 2] = p.z; col[b] = p.r; col[b + 1] = p.gg; col[b + 2] = p.b; col[b + 3] = Math.max(0, Math.min(1, (p.life / p.max) * 2.2)); size[a] = p.s; size[a + 1] = p.k; size[a + 2] = p.rot;
        } else size[a] = col[b + 3] = 0;
      }
      g.attributes.position.needsUpdate = g.attributes.aC.needsUpdate = g.attributes.aS.needsUpdate = true;
    },
  };
  return api;
}
