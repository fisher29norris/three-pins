// A whole challenge packed into the end of a web address: the holes, the weather, and every
// player's name, color, scores and shots. Everything read back is checked before it is used.
import { RULES, WINDS } from '../sim/play.js';
import { canSpin } from '../sim/ball.js';
import { PUTTER } from '../sim/clubs.js';
import { HOLES } from '../sim/holes/index.js';

export const FORMAT = 1, ROUND = 3, COLORS = 8, MAX_PLAYERS = 100;
/** Longest link we like to send. Texting apps cope with far more, but short ones never get split. */
export const LINK_LIMIT = 1000;
const EPOCH = Date.UTC(2026, 0, 1), AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const stamp = (ms = Date.now()) => Math.max(0, Math.min(2 ** 26 - 1, Math.floor((ms - EPOCH) / 60000)));

/** Why a link could not be used: 'damaged', or 'newer' when it was made by a later version of the game. */
export class LinkError extends Error { constructor(kind, why) { super(why || kind); this.kind = kind; } }
const bad = (why) => { throw new LinkError('damaged', why); };

function writer() {
  const bits = [];
  return { put(v, n) { for (let i = n - 1; i >= 0; i--) bits.push(Math.floor(v / 2 ** i) % 2); }, bytes() { const out = new Uint8Array(Math.ceil(bits.length / 8)); bits.forEach((b, i) => { if (b) out[i >> 3] |= 128 >> (i & 7); }); return out; } };
}
function reader(bytes) {
  let at = 0;
  return { get(n) { let v = 0; for (let i = 0; i < n; i++, at++) { if (at >= bytes.length * 8) bad('ran out'); v = v * 2 + ((bytes[at >> 3] >> (7 - (at & 7))) & 1); } return v; }, left: () => bytes.length * 8 - at };
}
function check(bytes, n = bytes.length) { let h = 0x811c9dc5; for (let i = 0; i < n; i++) h = Math.imul(h ^ bytes[i], 0x01000193); h ^= h >>> 15; return (h >>> 0) % 0x1000000; }
function toText(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 3) { const v = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0), n = Math.min(3, bytes.length - i) + 1; for (let k = 0; k < n; k++) s += AZ[(v >> (18 - 6 * k)) & 63]; } return s; }
function fromText(s) {
  const out = []; let v = 0, n = 0;
  for (const c of s) { const i = AZ.indexOf(c); if (i < 0) bad('odd character'); v = ((v << 6) | i) & 0xffffff; n += 6; if (n >= 8) { n -= 8; out.push((v >> n) & 255); } }
  if (v & ((1 << n) - 1)) bad('loose ends');
  return Uint8Array.from(out);
}

/** Names come from strangers: no invisible or direction-flipping characters, no long ones. */
export function cleanName(s) {
  const t = String(s ?? '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\p{M}{3,}/gu, '').replace(/\s+/g, ' ').trim();
  let out = '', bytes = 0, n = 0; for (const c of t) { const b = new TextEncoder().encode(c).length; if (n >= 12 || bytes + b > 31) break; out += c; bytes += b; n++; }
  return out.trim();
}

function putHead(w, round) {
  w.put(FORMAT, 4); w.put(round.rules, 4); w.put(round.id, 24);
  for (const h of round.holes) { w.put(h.h, 6); w.put(h.pin, 4); w.put(h.mph, 5); w.put(h.dir, 4); }
}
/** The same three holes in the same weather always give the same key. */
export function roundKey(round) { const w = writer(); putHead(w, round); return toText(w.bytes()); }

function putShot(w, [c, a, p, k, s]) {
  w.put(c, 4); w.put(a + 32768, 16);
  if (c === PUTTER) return w.put(p, 12);
  w.put(p, 11); w.put(k + 1000, 11); if (canSpin(c)) w.put(s, 2);
}
function getShot(r) {
  const c = r.get(4), a = r.get(16) - 32768; if (c > PUTTER) bad('club');
  if (c === PUTTER) { const p = r.get(12); return p < 1 ? bad('putt') : [c, a, p, 0, 0]; }
  const p = r.get(11), k = r.get(11) - 1000, s = canSpin(c) ? r.get(2) : 0;
  if (p < 1 || p > 1100 || k > 1000 || s > 2) bad('shot'); return [c, a, p, k, s];
}

function pack(round, results) {
  const w = writer(); putHead(w, round); w.put(results.length, 7);
  for (const q of results) {
    const name = new TextEncoder().encode(cleanName(q.name)); w.put(q.id, 30); w.put(q.color, 3); w.put(q.t, 26); w.put(name.length, 5); for (const b of name) w.put(b, 8);
    for (const s of q.scores) w.put(s, 4); w.put(q.shots ? 1 : 0, 1);
    if (q.shots) for (const hole of q.shots) { w.put(hole.length, 4); hole.forEach((s) => putShot(w, s)); }
  }
  const body = w.bytes(), all = new Uint8Array(body.length + 3), c = check(body); all.set(body); all.set([c >> 16, (c >> 8) & 255, c & 255], body.length);
  return toText(all) + 'z'; // never ends in a dash, which some apps leave out of a link
}
/** Pack for sending. Everyone's scores stay; the oldest ghosts go first if it would be too long. */
export function encode(round, results, room = LINK_LIMIT) {
  const list = [...results].sort((a, b) => a.t - b.t || a.id - b.id).slice(-MAX_PLAYERS).map((q) => ({ ...q }));
  let text = pack(round, list);
  for (const q of list) { if (text.length <= room) break; if (q.shots) { q.shots = null; text = pack(round, list); } }
  return text;
}

export function decode(text) {
  const s = String(text).trim().replace(/[^A-Za-z0-9_-]+$/, ''); if (s.length < 20 || s.length > 60000 || !s.endsWith('z')) bad('cut short');
  const all = fromText(s.slice(0, -1)), n = all.length - 3; if (n < 12) bad('too short');
  if (check(all, n) !== all[n] * 65536 + all[n + 1] * 256 + all[n + 2]) bad('checksum');
  const r = reader(all.subarray(0, n)), format = r.get(4), rules = r.get(4);
  if (format > FORMAT || rules > RULES) throw new LinkError('newer'); if (!format || !rules) bad('version');
  const round = { rules, id: r.get(24), holes: [] };
  for (let i = 0; i < ROUND; i++) {
    const h = { h: r.get(6), pin: r.get(4), mph: r.get(5), dir: r.get(4) };
    if (h.h >= HOLES.length) throw new LinkError('newer'); if (h.pin >= HOLES[h.h].pins.length || h.mph > 30 || h.dir >= WINDS) bad('hole'); round.holes.push(h);
  }
  const count = r.get(7), results = []; if (count > MAX_PLAYERS) bad('crowd');
  for (let i = 0; i < count; i++) {
    const id = r.get(30), color = r.get(3), t = r.get(26), len = r.get(5), raw = new Uint8Array(len); for (let k = 0; k < len; k++) raw[k] = r.get(8);
    const q = { id, color, t, name: cleanName(new TextDecoder().decode(raw)) || 'Golfer', scores: [], shots: null };
    for (const h of round.holes) { const v = r.get(4); if (v < 1 || v > HOLES[h.h].par * 2) bad('score'); q.scores.push(v); }
    if (r.get(1)) q.shots = q.scores.map((v) => { const m = r.get(4); if (m < 1 || m > v) bad('shots'); return Array.from({ length: m }, () => getShot(r)); });
    results.push(q);
  }
  if (r.left() >= 8) bad('left over');
  return { round, results: merge([], results) };
}

const core = (q) => JSON.stringify([q.t, q.scores, q.name, q.color]);
const before = (a, b) => (a.t !== b.t ? a.t < b.t : core(a) < core(b));
/** Join two lists of results. Any order, any number of times, gives the same answer. A player's first round is the one kept. */
export function merge(a, b) {
  const by = new Map();
  for (const q of [...a, ...b]) {
    const old = by.get(q.id);
    if (!old || (core(old) !== core(q) && before(q, old))) by.set(q.id, q); else if (core(old) === core(q) && !old.shots && q.shots) by.set(q.id, q);
  }
  return [...by.values()].sort((p, q) => p.t - q.t || p.id - q.id);
}
export const total = (q) => q.scores.reduce((a, b) => a + b, 0);
/** Lowest total first. Equal totals share a place. */
export function standings(results) {
  const list = [...results].sort((a, b) => total(a) - total(b) || a.t - b.t || a.id - b.id);
  return list.map((q) => ({ ...q, total: total(q), place: 1 + list.filter((o) => total(o) < total(q)).length, tied: list.some((o) => o !== q && total(o) === total(q)) }));
}
