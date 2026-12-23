// The swing dial. It sits above the ball, clear of the thumb: first it shows power while
// you pull, then the same arc becomes the timing marker, so your eyes never have to move.
// It lives in a small box that is only ever moved, and the parts that sweep are their own little pictures:
// the phone can slide and turn those without redrawing anything, which keeps the swing smooth.
const NS = 'http://www.w3.org/2000/svg';
const el = (p, n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
const INK = '#17352b', CREAM = '#f6eedb', CORAL = '#f0583a', GOLD = '#f2b632', TRACK = '#5d7a6c';
const R = 116, SPREAD = 64; // radius, and degrees either side of the top
const polar = (r, deg) => { const a = ((deg - 90) * Math.PI) / 180; return [Math.cos(a) * r, Math.sin(a) * r]; };
const arc = (r, a, b) => { const p = polar(r, a), q = polar(r, b); return `M${p[0].toFixed(2)} ${p[1].toFixed(2)}A${r} ${r} 0 0 1 ${q[0].toFixed(2)} ${q[1].toFixed(2)}`; };
const OUT = { stroke: INK, 'stroke-linejoin': 'round', 'paint-order': 'stroke', 'text-anchor': 'middle' };

const X = 168, TOP = 178, LOW = 22; // the box around the pivot: half width, above, below
/** A small picture that turns about the pivot. */
const hand = (box, w, a, b) => { const e = document.createElementNS(NS, 'svg'), h = a + b; e.setAttribute('viewBox', `${-w / 2} ${-R - a} ${w} ${h}`); e.style.cssText = `position:absolute;left:${X - w / 2}px;top:${TOP - R - a}px;width:${w}px;height:${h}px;transform-origin:50% ${R + a}px;will-change:transform`; box.append(e); return e; };

export function createMeter(box, perfect, good) {
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `${-X} ${-TOP} ${X * 2} ${TOP + LOW}`); svg.style.cssText = `position:absolute;inset:0;width:${X * 2}px;height:${TOP + LOW}px`; box.style.cssText = `width:${X * 2}px;height:${TOP + LOW}px`; box.append(svg);
  const root = el(svg, 'g', {});
  el(root, 'path', { d: arc(R, -SPREAD, SPREAD), stroke: INK, 'stroke-width': 30, fill: 'none', 'stroke-linecap': 'round' });
  el(root, 'path', { d: arc(R, -SPREAD, SPREAD), stroke: TRACK, 'stroke-width': 22, fill: 'none', 'stroke-linecap': 'round' });

  const pull = el(root, 'g', {});
  const over = el(pull, 'path', { stroke: '#a8432f', 'stroke-width': 22, fill: 'none', 'stroke-linecap': 'round' });
  const fill = el(pull, 'path', { stroke: CREAM, 'stroke-width': 22, fill: 'none', 'stroke-linecap': 'round' });
  const spoke = (w, c, a, b) => el(pull, 'line', { x1: 0, x2: 0, y1: -R - a, y2: -R + b, stroke: c, 'stroke-width': w, 'stroke-linecap': 'round' });
  const fullTick = spoke(3, INK, 10, 10), fullText = el(pull, 'text', { ...OUT, fill: CREAM, 'stroke-width': 4, 'font-size': 14, 'font-weight': 750 });
  const markO = spoke(13, INK, 21, 21), mark = spoke(7, GOLD, 20, 20);
  const tipH = hand(box, 16, 24, 24), line = (p, w, c, k) => el(p, 'line', { x1: 0, x2: 0, y1: -R - k, y2: -R + k, stroke: c, 'stroke-width': w, 'stroke-linecap': 'round' }); line(tipH, 13, INK, 15); const tip = line(tipH, 7, CREAM, 14);
  const big = el(pull, 'text', { ...OUT, y: -R + 60, fill: CREAM, 'stroke-width': 7, 'font-size': 38, 'font-weight': 800 });
  const sub = el(pull, 'text', { ...OUT, y: -R + 83, fill: CREAM, 'stroke-width': 5, 'font-size': 17, 'font-weight': 750 });

  const dial = el(root, 'g', {});
  const okay = el(dial, 'path', { stroke: CREAM, 'stroke-width': 22, fill: 'none' });
  const sweet = el(dial, 'path', { stroke: GOLD, 'stroke-width': 30, fill: 'none' });
  const note = el(dial, 'text', { ...OUT, y: -R + 50, fill: CREAM, 'stroke-width': 5, 'font-size': 18, 'font-weight': 800 });
  for (const [x, t] of [[-46, 'Hook'], [46, 'Slice']]) { const p = polar(R + 31, x); el(dial, 'text', { ...OUT, x: p[0], y: p[1], fill: CREAM, 'stroke-width': 4, 'font-size': 15, 'font-weight': 750 }).textContent = t; }
  const needle = hand(box, 16, 30, 30); line(needle, 12, INK, 22); const nl = line(needle, 6, CORAL, 21);

  let max = 1;
  const at = (p) => -SPREAD + (2 * SPREAD * Math.min(Math.max(p / max, 0), 1));
  const turn = (e, deg) => e.setAttribute('transform', `rotate(${deg.toFixed(2)})`);
  const spin = (e, deg) => (e.style.transform = `rotate(${deg.toFixed(2)}deg)`), text = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  const show = (e, on) => (e.style.display = on ? '' : 'none');
  const place = (x, y) => { box.style.transform = `translate(${(x - X).toFixed(1)}px,${(y - TOP).toFixed(1)}px)`; box.style.opacity = 1; };
  let lastA = 0, lastC = '';
  return {
    R,
    /** top: power at the end of the arc (1.1 = overswing). target: power at the gold mark, 0 for none. */
    showPull(x, y, top, target) {
      max = top; place(x, y); show(pull, true); show(tipH, true); show(dial, false); show(needle, false); lastC = '';
      show(over, max > 1); if (max > 1) over.setAttribute('d', arc(R, at(1), SPREAD));
      for (const e of [markO, mark]) { show(e, target); turn(e, at(target)); }
      const full = max >= 1 && target; show(fullTick, full); show(fullText, full && at(1) - at(target) > 5);
      turn(fullTick, at(1)); const p = polar(R + 27, at(1) + 4); fullText.setAttribute('x', p[0]); fullText.setAttribute('y', p[1]); fullText.textContent = 'Full';
    },
    setPull(p, main, small, locked) {
      const c = locked ? GOLD : p > 1.001 ? CORAL : CREAM, a = at(p);
      spin(tipH, a);
      if (c !== lastC || Math.abs(a - lastA) > 0.3) { fill.setAttribute('d', arc(R, -SPREAD, Math.max(a, -SPREAD + 0.1))); lastA = a; }
      if (c !== lastC) { lastC = c; fill.setAttribute('stroke', c); tip.setAttribute('stroke', c); sub.setAttribute('fill', locked ? GOLD : CREAM); }
      text(big, main); text(sub, small);
    },
    showDial(x, y, zone, text, locked) {
      place(x, y); show(pull, false); show(tipH, false); show(dial, true); show(needle, true);
      okay.setAttribute('d', arc(R, -SPREAD * good * zone, SPREAD * good * zone)); sweet.setAttribute('d', arc(R, -SPREAD * perfect * zone - 0.4, SPREAD * perfect * zone + 0.4));
      note.textContent = text || ''; note.setAttribute('fill', locked ? GOLD : CREAM); nl.setAttribute('stroke', CORAL); sweet.setAttribute('stroke-width', 30);
    },
    setNeedle(k) { spin(needle, k * SPREAD); },
    freeze(perfectHit) { if (perfectHit) { sweet.setAttribute('stroke-width', 44); nl.setAttribute('stroke', GOLD); } },
    hide() { box.style.opacity = 0; },
  };
}
