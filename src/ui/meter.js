// The swing overlay: a power track under the ball, then a timing arc above it.
const NS = 'http://www.w3.org/2000/svg';
const el = (p, n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
const INK = '#17352b', CREAM = '#f6eedb', CORAL = '#f0583a', GOLD = '#f2b632';
const SPREAD = 62; // degrees either side
const polar = (r, deg) => { const a = ((deg - 90) * Math.PI) / 180; return [Math.cos(a) * r, Math.sin(a) * r]; };
const arc = (r, a, b) => { const p = polar(r, a), q = polar(r, b); return `M${p[0].toFixed(2)} ${p[1].toFixed(2)}A${r} ${r} 0 0 1 ${q[0].toFixed(2)} ${q[1].toFixed(2)}`; };

export function createMeter(svg, perfect, good) {
  const R = 104;
  const pull = el(svg, 'g', { opacity: 0 });
  const trackO = el(pull, 'line', { x1: 0, x2: 0, stroke: INK, 'stroke-width': 26, 'stroke-linecap': 'round' });
  const over = el(pull, 'line', { x1: 0, x2: 0, stroke: CORAL, 'stroke-width': 18, 'stroke-linecap': 'round', opacity: 0.55 });
  const track = el(pull, 'line', { x1: 0, x2: 0, stroke: '#3d5a4e', 'stroke-width': 18, 'stroke-linecap': 'round' });
  const fill = el(pull, 'line', { x1: 0, x2: 0, stroke: CREAM, 'stroke-width': 18, 'stroke-linecap': 'round' });
  const markO = el(pull, 'line', { x1: -21, x2: 21, stroke: INK, 'stroke-width': 13, 'stroke-linecap': 'round' });
  const ticks = [0.25, 0.5, 0.75, 1].map((v) => [v, el(pull, 'line', { stroke: INK, 'stroke-width': v === 1 ? 4 : 2.5 }), v === 1 ? el(pull, 'text', { fill: CREAM, stroke: INK, 'stroke-width': 4, 'paint-order': 'stroke', 'font-size': 15, 'font-weight': 750, 'dominant-baseline': 'middle' }) : null]);
  const mark = el(pull, 'line', { x1: -20, x2: 20, stroke: GOLD, 'stroke-width': 7, 'stroke-linecap': 'round' });
  const knob = el(pull, 'circle', { r: 19, fill: CREAM, 'fill-opacity': 0.92, stroke: INK, 'stroke-width': 3 });
  const big = el(pull, 'text', { fill: CREAM, stroke: INK, 'stroke-width': 7, 'stroke-linejoin': 'round', 'paint-order': 'stroke', 'font-size': 40, 'font-weight': 800, 'text-anchor': 'end' });
  const sub = el(pull, 'text', { fill: CREAM, stroke: INK, 'stroke-width': 5, 'stroke-linejoin': 'round', 'paint-order': 'stroke', 'font-size': 16, 'font-weight': 700, 'text-anchor': 'end' });

  const dial = el(svg, 'g', { opacity: 0 });
  el(dial, 'path', { d: arc(R, -SPREAD, SPREAD), stroke: INK, 'stroke-width': 30, fill: 'none', 'stroke-linecap': 'round' });
  el(dial, 'path', { d: arc(R, -SPREAD, SPREAD), stroke: '#5d7a6c', 'stroke-width': 22, fill: 'none', 'stroke-linecap': 'round' });
  const okay = el(dial, 'path', { stroke: CREAM, 'stroke-width': 22, fill: 'none' });
  const sweet = el(dial, 'path', { stroke: GOLD, 'stroke-width': 30, fill: 'none' });
  const note = el(dial, 'text', { y: -R + 48, fill: CREAM, stroke: INK, 'stroke-width': 5, 'stroke-linejoin': 'round', 'paint-order': 'stroke', 'font-size': 18, 'font-weight': 800, 'text-anchor': 'middle' });
  const mk = (x, t) => { const p = polar(R + 33, x); const e = el(dial, 'text', { x: p[0], y: p[1], fill: CREAM, stroke: INK, 'stroke-width': 4, 'paint-order': 'stroke', 'font-size': 15, 'font-weight': 750, 'text-anchor': 'middle' }); e.textContent = t; };
  mk(-44, 'Hook'); mk(44, 'Slice');
  const needle = el(dial, 'g', {});
  el(needle, 'line', { x1: 0, x2: 0, y1: -R - 22, y2: -R + 22, stroke: INK, 'stroke-width': 12, 'stroke-linecap': 'round' });
  const nl = el(needle, 'line', { x1: 0, x2: 0, y1: -R - 21, y2: -R + 21, stroke: CORAL, 'stroke-width': 6, 'stroke-linecap': 'round' });

  let full = 180;
  return {
    /** f: pixels for a full swing, max: top of the track (1.1 = overswing), target: where the mark sits. */
    showPull(x, y, f, max, target) {
      full = f;
      pull.setAttribute('transform', `translate(${x} ${y})`); pull.setAttribute('opacity', 1); dial.setAttribute('opacity', 0);
      const y0 = 26;
      for (const l of [trackO, over]) { l.setAttribute('y1', y0); l.setAttribute('y2', y0 + full * max); }
      track.setAttribute('y1', y0); track.setAttribute('y2', y0 + full * Math.min(1, max));
      for (const l of [markO, mark]) { l.setAttribute('y1', y0 + full * (target || 0)); l.setAttribute('y2', y0 + full * (target || 0)); l.style.display = target ? '' : 'none'; } fill.setAttribute('y1', y0);
      over.style.display = max > 1 ? '' : 'none';
      for (const [v, l, t] of ticks) { l.setAttribute('x1', -9); l.setAttribute('x2', 9); l.setAttribute('y1', y0 + full * v); l.setAttribute('y2', y0 + full * v); if (t) { t.setAttribute('x', 30); t.setAttribute('y', y0 + full); t.textContent = target ? 'Full' : 'Max'; }
        l.style.display = v <= max + 0.001 ? '' : 'none'; if (t) t.style.display = v <= max + 0.001 ? '' : 'none'; }
      this.max = max;
      big.setAttribute('x', -34); sub.setAttribute('x', -34);
    },
    setPull(p, main, small, locked) {
      const y = 26 + full * p;
      fill.setAttribute('y2', y); knob.setAttribute('cy', y); const c = locked ? GOLD : p > 1.001 ? CORAL : CREAM; fill.setAttribute('stroke', c); knob.setAttribute('fill', c); sub.setAttribute('fill', locked ? GOLD : CREAM);
      const ty = Math.min(Math.max(48, y + 6), 26 + full * Math.min(1, this.max) - 14); big.setAttribute('y', ty); sub.setAttribute('y', ty + 21); big.textContent = main; sub.textContent = small;
    },
    showDial(x, y, zone, text, locked) {
      okay.setAttribute('d', arc(R, -SPREAD * good * zone, SPREAD * good * zone)); sweet.setAttribute('d', arc(R, -SPREAD * perfect * zone - 0.4, SPREAD * perfect * zone + 0.4)); note.textContent = text || ''; note.setAttribute('fill', locked ? GOLD : CREAM); pull.setAttribute('opacity', 0); dial.setAttribute('transform', `translate(${x} ${y})`); dial.setAttribute('opacity', 1); nl.setAttribute('stroke', CORAL); sweet.setAttribute('stroke-width', 30); },
    setNeedle(k) { needle.setAttribute('transform', `rotate(${(k * SPREAD).toFixed(2)})`); },
    freeze(perfectHit) { if (perfectHit) { sweet.setAttribute('stroke-width', 44); nl.setAttribute('stroke', GOLD); } },
    hide() { pull.setAttribute('opacity', 0); dial.setAttribute('opacity', 0); },
  };
}
