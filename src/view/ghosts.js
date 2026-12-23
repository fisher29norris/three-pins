// Friends' balls. Each one is the friend's real shots worked out again on this phone, never a recording,
// so it finishes on the same blade of grass. They hit when you hit.
import * as THREE from 'three';
import { buildTrail } from './overlay.js';
import { playHole } from '../sim/play.js';
import { PLAYER } from '../ui/colors.js';

const MAX = 8;
export function buildGhosts(ground, R, tagBox) {
  let course = null;
  const group = new THREE.Group(), geo = new THREE.SphereGeometry(R, 16, 12), rimGeo = new THREE.SphereGeometry(R * 1.3, 14, 10), p = new THREE.Vector3(), q = new THREE.Vector3();
  const pool = Array.from({ length: MAX }, () => {
    const ball = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ fog: false, toneMapped: false })), rim = new THREE.Mesh(rimGeo, new THREE.MeshBasicMaterial({ color: 0xfffaf0, side: THREE.BackSide, toneMapped: false, fog: false })), trail = buildTrail(), tag = document.createElement('div');
    tag.className = 'gtag'; tagBox.append(tag); trail.mat.uniforms.uO.value = 0.62; trail.mesh.visible = ball.visible = rim.visible = false; group.add(ball, rim, trail.mesh);
    return { ball, rim, trail, tag, on: false, pos: new THREE.Vector3() };
  });
  const at = (leg, t, out) => {
    const f = Math.max(0, Math.min(leg.T, t)) / leg.dt, i = Math.min(Math.floor(f), leg.path.length / 3 - 2), k = f - i, a = leg.path, j = i * 3;
    out.set(a[j] + (a[j + 3] - a[j]) * k, a[j + 1] + (a[j + 4] - a[j + 1]) * k, a[j + 2] + (a[j + 5] - a[j + 2]) * k);
    // The drawn ground differs from the exact one by a hair.
    const h = course.height(out.x, out.z); if (out.y > h) out.y += (ground(out.x, out.z) - h) * Math.max(0, 1 - (out.y - h) / 4); return out;
  };
  let shotNo = 0, clock = 0, flying = false, late = 0;
  const live = () => pool.filter((g) => g.on);
  return {
    group,
    /** list: [{ name, color, shots, score }] for this hole. Anything whose shots don't add up to its score is left out. */
    load(where, env, list, done = 0) {
      course = where;
      shotNo = done; flying = false; clock = 0;
      pool.forEach((g, i) => {
        const s = list[i]; g.on = !!s; g.legs = []; g.tag.classList.remove('show'); g.trail.mesh.visible = g.ball.visible = g.rim.visible = false; if (!s) return;
        const c = PLAYER[s.color]; g.ball.material.color.set(c.hex); g.ball.material.emissive.set(c.hex).multiplyScalar(0.55); g.trail.mat.uniforms.uC.value.set(c.hex); g.tag.textContent = s.name; g.tag.style.background = c.hex; g.tag.style.color = c.text;
        g.job = playHole(course, env, s.shots.map(([c, a, p, k, sp]) => ({ c, a, p, k, s: sp })), (l) => g.legs.push(l)); g.score = s.score;
      });
    },
    /** A little at a time, everyone's next shot first. True while there is more to do. */
    work(ms) {
      const t = performance.now();
      do {
        const g = live().filter((x) => x.job).sort((a, b) => a.legs.length - b.legs.length)[0]; if (!g) return false;
        const r = g.job.next(); if (r.done) { g.job = null; if (!r.value.done || r.value.extra || r.value.strokes !== g.score) { g.on = false; g.tag.classList.remove('show'); g.ball.visible = g.rim.visible = g.trail.mesh.visible = false; } }
      } while (performance.now() - t < ms);
      return true;
    },
    launch(n) { shotNo = n; clock = 0; flying = true; late = 0; },
    get count() { return live().length; }, get flying() { return flying; },
    /** Where each ghost ends up, for checks. */
    ends: () => live().map((g) => ({ name: g.tag.textContent, ready: !g.job, at: g.pos.toArray(), end: g.legs[g.legs.length - 1]?.end, legs: g.legs.length, shown: g.ball.visible })),
    update(dt, camera, W, H, show, mine) {
      if (flying) { clock += dt; let T = 0; for (const g of live()) T = Math.max(T, g.legs[shotNo] ? g.legs[shotNo].T : 0); if (clock > T + 1.6) { flying = false; shotNo++; clock = 0; } }
      const px = H / (2 * Math.tan((camera.fov * Math.PI) / 360)), tags = [];
      for (const g of live()) {
        const leg = flying ? g.legs[shotNo] : null, last = g.legs[Math.min(shotNo, g.legs.length) - 1]; let vis = true, moving = false;
        if (leg) { at(leg, clock, g.pos); moving = clock < leg.T; if (!moving && leg.penalty) vis = clock < leg.T + 0.1; if (!moving && leg.holed) vis = clock < leg.T + 1.4; } else if (last && !last.holed && !(g.legs.length <= shotNo && !g.job)) { g.pos.set(last.end.x, ground(last.end.x, last.end.z) + R, last.end.z); } else vis = false;
        vis = vis && show; const d = camera.position.distanceTo(g.pos), s = Math.max(1, (4.1 * d) / px / R), sunk = leg && leg.holed && !moving;
        g.ball.visible = vis && !sunk; g.rim.visible = g.ball.visible; if (vis) { g.ball.position.copy(g.pos); g.ball.position.y += R * (s - 1); g.ball.scale.setScalar(s); g.rim.position.copy(g.ball.position); g.rim.scale.setScalar(s); }
        g.trail.mesh.visible = vis && moving && leg.shot.c !== 13; if (g.trail.mesh.visible) g.trail.update((t, o) => at(leg, t, o), clock, 0.7, camera.position);
        // Name above the ball, unless it sits on top of yours.
        p.copy(g.ball.position).project(camera); q.copy(mine).project(camera); const x = (p.x * 0.5 + 0.5) * W, y = (-p.y * 0.5 + 0.5) * H, near = Math.hypot(x - (q.x * 0.5 + 0.5) * W, y - (-q.y * 0.5 + 0.5) * H) < 14 && !moving;
        if (vis && p.z < 1 && x > 8 && x < W - 8 && y > 96 && y < H - 60 && !near) tags.push({ g, x, y: y - 9 - 4 }); else g.tag.classList.remove('show');
      }
      // Tags that would cover each other stack upwards.
      tags.sort((a, b) => b.y - a.y); const put = [];
      for (const t of tags) {
        const w = (t.g.w ||= {})[t.g.tag.textContent] ||= t.g.tag.offsetWidth || 40; t.x = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, t.x));
        for (let i = 0; i < 9; i++) { const hit = put.find((o) => Math.abs(o.x - t.x) < (o.w + w) / 2 + 3 && Math.abs(o.y - t.y) < 23); if (!hit) break; t.y = hit.y - 23; }
        t.w = w; put.push(t); t.g.tag.style.transform = `translate(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px) translate(-50%,-100%)`; t.g.tag.classList.add('show');
      }
    },
  };
}
