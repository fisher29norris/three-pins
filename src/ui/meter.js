// The swing dial. It sits above the ball, clear of the thumb: first it shows power while
// you pull, then the same arc becomes the timing marker, so your eyes never have to move.
const NS = 'http://www.w3.org/2000/svg';
const el = (p, n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
const INK = '#17352b', CREAM = '#f6eedb', CORAL = '#f0583a', GOLD = '#f2b632', TRACK = '#5d7a6c';
const R = 116, SPREAD = 64; // radius, and degrees either side of the top
const polar = (r, deg) => { const a = ((deg - 90) * Math.PI) / 180; return [Math.cos(a) * r, Math.sin(a) * r]; };
const arc = (r, a, b) => { const p = polar(r, a), q = polar(r, b); return `M${p[0].toFixed(2)} ${p[1].toFixed(2)}A${r} ${r} 0 0 1 ${q[0].toFixed(2)} ${q[1].toFixed(2)}`; };
const OUT = { stroke: INK, 'stroke-linejoin': 'round', 'paint-order': 'stroke', 'text-anchor': 'middle' };

export function createMeter(svg, perfect, good) {
  const root = el(svg, 'g', { opacity: 0 });
  el(root, 'path', { d: arc(R, -SPREAD, SPREAD), stroke: INK, 'stroke-width': 30, fill: 'none', 'stroke-linecap': 'round' });
  el(root, 'path', { d: arc(R, -SPREAD, SPREAD), stroke: TRACK, 'stroke-width': 22, fill: 'none', 'stroke-linecap': 'round' });

  const pull = el(root, 'g', {});
  const over = el(pull, 'path', { stroke: '#a8432f', 'stroke-width': 22, fill: 'none', 'stroke-linecap': 'round' });
  const fill = el(pull, 'path', { stroke: CREAM, 'stroke-width': 22, fill: 'none', 'stroke-linecap': 'round' });
  const spoke = (w, c, a, b) => el(pull, 'line', { x1: 0, x2: 0, y1: -R - a, y2: -R + b, stroke: c, 'stroke-width': w, 'stroke-linecap': 'round' });
  const fullTick = spoke(3, INK, 10, 10), fullText = el(pull, 'text', { ...OUT, fill: CREAM, 'stroke-width': 4, 'font-size': 14, 'font-weight': 750 });
  const markO = spoke(13, INK, 21, 21), mark = spoke(7, GOLD, 20, 20);
  const tipO = spoke(13, INK, 15, 15), tip = spoke(7, CREAM, 14, 14);
  const big = el(pull, 'text', { ...OUT, y: -R + 60, fill: CREAM, 'stroke-width': 7, 'font-size': 38, 'font-weight': 800 });
  const sub = el(pull, 'text', { ...OUT, y: -R + 83, fill: CREAM, 'stroke-width': 5, 'font-size': 17, 'font-weight': 750 });

  const dial = el(root, 'g', {});
  const okay = el(dial, 'path', { stroke: CREAM, 'stroke-width': 22, fill: 'none' });
  const sweet = el(dial, 'path', { stroke: GOLD, 'stroke-width': 30, fill: 'none' });
  const note = el(dial, 'text', { ...OUT, y: -R + 50, fill: CREAM, 'stroke-width': 5, 'font-size': 18, 'font-weight': 800 });
  for (const [x, t] of [[-46, 'Hook'], [46, 'Slice']]) { const p = polar(R + 31, x); el(dial, 'text', { ...OUT, x: p[0], y: p[1], fill: CREAM, 'stroke-width': 4, 'font-size': 15, 'font-weight': 750 }).textContent = t; }
  const needle = el(dial, 'g', {});
  el(needle, 'line', { x1: 0, x2: 0, y1: -R - 22, y2: -R + 22, stroke: INK, 'stroke-width': 12, 'stroke-linecap': 'round' });
  const nl = el(needle, 'line', { x1: 0, x2: 0, y1: -R - 21, y2: -R + 21, stroke: CORAL, 'stroke-width': 6, 'stroke-linecap': 'round' });

  let max = 1;
  const at = (p) => -SPREAD + (2 * SPREAD * Math.min(Math.max(p / max, 0), 1));
  const turn = (e, deg) => e.setAttribute('transform', `rotate(${deg.toFixed(2)})`);
  const show = (e, on) => (e.style.display = on ? '' : 'none');
  const place = (x, y) => { root.setAttribute('transform', `translate(${x} ${y})`); root.setAttribute('opacity', 1); };
  return {
    R,
    /** top: power at the end of the arc (1.1 = overswing). target: power at the gold mark, 0 for none. */
    showPull(x, y, top, target) {
      max = top; place(x, y); show(pull, true); show(dial, false);
      show(over, max > 1); if (max > 1) over.setAttribute('d', arc(R, at(1), SPREAD));
      for (const e of [markO, mark]) { show(e, target); turn(e, at(target)); }
      const full = max >= 1 && target; show(fullTick, full); show(fullText, full && at(1) - at(target) > 5);
      turn(fullTick, at(1)); const p = polar(R + 27, at(1) + 4); fullText.setAttribute('x', p[0]); fullText.setAttribute('y', p[1]); fullText.textContent = 'Full';
    },
    setPull(p, main, small, locked) {
      const c = locked ? GOLD : p > 1.001 ? CORAL : CREAM, a = at(p);
      fill.setAttribute('d', arc(R, -SPREAD, Math.max(a, -SPREAD + 0.1))); fill.setAttribute('stroke', c); tip.setAttribute('stroke', c); turn(tip, a); turn(tipO, a);
      big.textContent = main; sub.textContent = small; sub.setAttribute('fill', locked ? GOLD : CREAM);
    },
    showDial(x, y, zone, text, locked) {
      place(x, y); show(pull, false); show(dial, true);
      okay.setAttribute('d', arc(R, -SPREAD * good * zone, SPREAD * good * zone)); sweet.setAttribute('d', arc(R, -SPREAD * perfect * zone - 0.4, SPREAD * perfect * zone + 0.4));
      note.textContent = text || ''; note.setAttribute('fill', locked ? GOLD : CREAM); nl.setAttribute('stroke', CORAL); sweet.setAttribute('stroke-width', 30);
    },
    setNeedle(k) { turn(needle, k * SPREAD); },
    freeze(perfectHit) { if (perfectHit) { sweet.setAttribute('stroke-width', 44); nl.setAttribute('stroke', GOLD); } },
    hide() { root.setAttribute('opacity', 0); },
  };
}
