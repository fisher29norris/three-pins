// Small painted building blocks for scenery made of plain shapes.
import * as THREE from 'three';

export const tint = (geo, color) => {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
};
export const box = (w, h, d, x, y, z, c, ry = 0, rx = 0) => tint(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).translate(x, y, z), c);
export const rod = (r0, r1, h, x, y, z, c, seg = 8) => tint(new THREE.CylinderGeometry(r1, r0, h, seg).translate(x, y + h / 2, z), c);

