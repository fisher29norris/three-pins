// The results picture people post. Drawn by hand on a canvas so it looks the same from every phone.
import { PLAYER } from './colors.js';
import { vsPar } from '../challenge/round.js';

export const PIC_W = 1080, PIC_H = 1350;
const INK = '#17352b', CREAM = '#f6eedb', SOFT = '#4a6357';
const pen = (x) => ({
  box(X, Y, W, H, r, fill, line) { x.beginPath(); x.roundRect ? x.roundRect(X, Y, W, H, r) : x.rect(X, Y, W, H); if (fill) { x.fillStyle = fill; x.fill(); } if (line) { x.lineWidth = line; x.strokeStyle = INK; x.stroke(); } },
  type(s, px, X, Y, fill = INK, align = 'left', weight = 800, max) { x.font = `${weight} ${px}px Bric, system-ui, sans-serif`; x.textAlign = align; x.textBaseline = 'alphabetic'; x.fillStyle = fill; max ? x.fillText(s, X, Y, max) : x.fillText(s, X, Y); },
  photo(p) { const k = Math.max(PIC_W / p.width, PIC_H / p.height); x.imageSmoothingQuality = 'high'; x.drawImage(p, (PIC_W - p.width * k) / 2, (PIC_H - p.height * k) / 2, p.width * k, p.height * k); },
});
/** The hole-in-one picture. o: { photo, name, hole, facts [[value, label]] } */
export function drawAce(o) {
  const c = document.createElement('canvas'); c.width = PIC_W; c.height = PIC_H; const x = c.getContext('2d'), { box, type, photo } = pen(x); photo(o.photo);
  x.save(); x.translate(PIC_W / 2, 0); x.rotate(-0.045); x.textAlign = 'center'; x.font = '800 290px Bric, system-ui, sans-serif'; x.lineJoin = 'round';
  for (const [s, y] of [['Hole', 285], ['in one', 520]]) { x.strokeStyle = INK; x.lineWidth = 30; x.strokeText(s, 0, y + 14); x.strokeText(s, 0, y); } for (const [s, y] of [['Hole', 285], ['in one', 520]]) { x.fillStyle = CREAM; x.fillText(s, 0, y); } x.restore();
  box(60, 1022, 960, 270, 44, INK); box(60, 1010, 960, 270, 44, '#f2b632', 5); type(o.name ? `${o.name} \u00b7 ${o.hole}` : o.hole, 46, 540, 1078, INK, 'center', 750, 880);
  o.facts.forEach(([a, b], i) => { const X = 220 + i * 320; type(a, 62, X, 1174, INK, 'center', 800, 300); type(b, 32, X, 1220, INK, 'center', 600); }); type('Three Pins', 28, 540, 1262, INK, 'center', 750);
  return c;
}
/** o: { photo (canvas), rows from standings(), pars [], par, mine [ids], url } */
export function drawPicture(o) {
  const c = document.createElement('canvas'); c.width = PIC_W; c.height = PIC_H; const x = c.getContext('2d');
  const { box, type, photo } = pen(x); photo(o.photo);
  // Name plate
  const flags = [['#f0583a', 0, 22], ['#f2b632', 34, 0], ['#2f7f86', 68, 30]]; box(60, 60, 500, 132, 28, CREAM, 5);
  for (const [f, dx, dy] of flags) { x.strokeStyle = INK; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(98 + dx, 166); x.lineTo(98 + dx, 88 + dy * 0.7); x.stroke(); x.fillStyle = f; x.beginPath(); x.moveTo(101 + dx, 86 + dy * 0.7); x.lineTo(127 + dx, 97 + dy * 0.7); x.lineTo(101 + dx, 109 + dy * 0.7); x.fill(); }
  type('Three Pins', 54, 214, 145);
  // Card
  const rows = o.rows.slice(0, 6), more = o.rows.length - rows.length, RH = rows.length > 4 ? 88 : 104, top = PIC_H - 60 - (250 + rows.length * RH + (more ? 46 : 0) + 34), H = PIC_H - 60 - top;
  box(60, top + 12, 960, H, 44, INK); box(60, top, 960, H, 44, CREAM, 5);
  const win = o.rows[0], tie = win.tied;
  type(o.rows.length < 2 ? `${win.name} shot ${win.total}` : tie ? `Tied at ${win.total}` : `${win.name} leads`, 76, 108, top + 104, INK, 'left', 800, 860);
  const cx = [590, 676, 762], tx = 962; type('Hole', 28, 108, top + 170, SOFT, 'left', 650); cx.forEach((X, i) => type(String(i + 1), 28, X, top + 170, SOFT, 'center', 650)); type('Total', 28, tx, top + 170, SOFT, 'right', 650);
  type('Par', 28, 108, top + 212, SOFT, 'left', 650); cx.forEach((X, i) => type(String(o.pars[i]), 28, X, top + 212, SOFT, 'center', 650)); type(String(o.par), 28, tx, top + 212, SOFT, 'right', 650);
  rows.forEach((q, i) => {
    const y = top + 236 + i * RH, m = y + RH / 2 + 15; if (o.mine.includes(q.id)) box(84, y + 5, 912, RH - 10, 22, '#fffaf0'); else if (i) { x.fillStyle = 'rgba(23,53,43,.14)'; x.fillRect(108, y - 1, 864, 3); }
    type(String(q.place), 40, 126, m, INK, 'center'); x.beginPath(); x.arc(184, y + RH / 2, 21, 0, 7); x.fillStyle = PLAYER[q.color].hex; x.fill(); x.lineWidth = 4; x.strokeStyle = INK; x.stroke(); type(q.name, 44, 226, m, INK, 'left', 750, 320);
    q.scores.forEach((s, h) => { const X = cx[h], d = s - o.pars[h]; if (d < 0) { x.beginPath(); x.arc(X, y + RH / 2, 32, 0, 7); x.fillStyle = '#f2b632'; x.fill(); } type(String(s), 42, X, m, INK, 'center', 700); });
    type(String(q.total), 58, tx - 82, m + 4, INK, 'right'); type(vsPar(q.total - o.par), 28, tx, m, SOFT, 'right', 700);
  });
  if (more) type(`and ${more} more`, 30, 108, top + 250 + rows.length * RH + 30, SOFT, 'left', 650);
  return c;
}
