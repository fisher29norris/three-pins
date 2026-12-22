// Names, colors, invitations and leaderboards. Everything a player typed is put on screen as plain text, never as markup.
import { PLAYER } from './colors.js';
import { cleanName, standings, total } from '../challenge/codec.js';
import { vsPar, parOf } from '../challenge/round.js';
import { HOLES } from '../sim/holes/index.js';

const $ = (id) => document.getElementById(id);
export function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
const dot = (color) => { const d = el('i', 'dot'); d.style.background = PLAYER[color].hex; return d; };

/** Rows of [place] color name scores total. */
export function table(box, results, round, { mine = [], fresh = [], upTo = 3, limit = 99, places = true } = {}) {
  const pars = round.holes.map((h) => HOLES[h.h].par), rows = upTo === 3 ? standings(results) : [...results].sort((a, b) => total(a) - total(b)); box.replaceChildren(); box.className = 'table n' + upTo;
  const head = el('div', 'tr th'); head.append(el('span', 'nm', 'Hole')); for (let i = 0; i < upTo; i++) head.append(el('span', 'sc', String(i + 1))); head.append(el('span', 'tot', 'Total')); box.append(head);
  let shown = rows.slice(0, limit); const me = rows.find((q) => mine.includes(q.id)); if (me && !shown.includes(me)) shown = [...shown.slice(0, limit - 1), me];
  for (const q of shown) {
    const r = el('div', 'tr' + (mine.length === 1 && mine[0] === q.id ? ' me' : '')), n = el('span', 'nm'); if (places && q.place) n.append(el('em', '', String(q.place))); n.append(dot(q.color), el('b', q.name.length > 8 ? 'long' : '', q.name || 'You')); if (fresh.includes(q.id)) r.classList.add('fresh'); r.append(n);
    for (let i = 0; i < upTo; i++) { const d = q.scores[i] - pars[i], s = el('span', 'sc', String(q.scores[i])); if (d < 0) s.classList.add('under'); r.append(s); }
    const t = el('span', 'tot'), sum = q.scores.slice(0, upTo).reduce((a, b) => a + b, 0); t.append(el('b', '', String(sum)), el('small', '', vsPar(sum - parOf(round, upTo)))); r.append(t); box.append(r);
  }
}

/** A name box with a color button. Calls change() with the latest { name, color }. */
export function colorRow(box, get, set) {
  box.replaceChildren(...PLAYER.map((c, i) => { const b = el('button', 'sw8'); b.style.background = c.hex; b.setAttribute('aria-label', c.name); b.classList.toggle('sel', i === get()); b.onclick = () => { set(i); [...box.children].forEach((o, k) => o.classList.toggle('sel', k === i)); }; return b; }));
}
/** Ask for one name. o: { title, note, me, go, done(player), check(name) => message or '' } */
export function askName(o) {
  const p = { ...o.me }, input = $('wName'), go = $('wGo'); $('wTitle').textContent = o.title; $('wNote').textContent = o.note || ''; go.textContent = o.go; input.value = p.name; $('wTwin').hidden = true;
  const ok = () => { p.name = cleanName(input.value); go.disabled = !p.name; }; input.oninput = ok; ok(); colorRow($('wColors'), () => p.color, (i) => (p.color = i));
  const send = () => { ok(); if (!p.name) return input.focus(); input.blur(); const twin = o.twin && o.twin(p.name); if (twin && $('wTwin').hidden) { $('wTwin').hidden = false; $('wTwinText').textContent = `${twin.name} already has a score on these holes. Is that you?`; $('wYes').onclick = () => o.same(twin); $('wNo').onclick = () => { $('wTwin').hidden = true; o.done(p); }; return; } o.done(p); };
  go.onclick = send; input.onkeydown = (e) => { if (e.key === 'Enter') send(); };
}
/** Two to four names on one phone. */
export function askPlayers(first, done) {
  const box = $('pRows'); let list = [{ ...first }, { name: '', color: (first.color + 2) % 8 }];
  const ready = () => { const names = list.map((p) => cleanName(p.name)); $('pGo').disabled = names.some((n) => !n); $('pAdd').hidden = list.length > 3; };
  const nextColor = (c) => { for (let i = 1; i <= 8; i++) { const k = (c + i) % 8; if (!list.some((p) => p.color === k)) return k; } return c; };
  const draw = () => {
    box.replaceChildren(...list.map((p, i) => {
      const r = el('div', 'prow'), c = el('button', 'sw8 big'), n = el('input'); c.style.background = PLAYER[p.color].hex; c.setAttribute('aria-label', 'Change color'); c.onclick = () => { p.color = nextColor(p.color); c.style.background = PLAYER[p.color].hex; };
      Object.assign(n, { value: p.name, placeholder: `Player ${i + 1}`, maxLength: 12, autocomplete: 'off', spellcheck: false, enterKeyHint: 'done' }); n.oninput = () => { p.name = n.value; ready(); }; n.onkeydown = (e) => { if (e.key === 'Enter') { const next = [...box.querySelectorAll('input')].find((q) => !q.value.trim()); next ? next.focus() : n.blur(); } }; r.append(c, n);
      if (list.length > 2) { const x = el('button', 'xb', '\u00d7'); x.setAttribute('aria-label', 'Remove player'); x.onclick = () => { list.splice(i, 1); draw(); }; r.append(x); } return r;
    })); ready();
  };
  $('pAdd').onclick = () => { list.push({ name: '', color: nextColor(list[list.length - 1].color) }); draw(); }; $('pGo').onclick = () => { document.activeElement?.blur(); done(list.map((p) => ({ ...p, name: cleanName(p.name) }))); }; draw();
}
