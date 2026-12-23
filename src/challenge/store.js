// What this phone remembers: who you are, rounds in progress, and every challenge it has seen.
import { merge, roundKey, COLORS, cleanName, encode, decode } from './codec.js';
import { checkRun, randomId } from './round.js';

const KEEP = 40, memory = new Map(); // memory: private browsing can refuse to save
const read = (k) => { try { const v = localStorage.getItem(k); if (v !== null) return JSON.parse(v); } catch {} return memory.get(k) ?? null; };
const write = (k, v) => { memory.set(k, v); try { localStorage.setItem(k, JSON.stringify(v)); } catch { trim(5); try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const drop = (k) => { memory.delete(k); try { localStorage.removeItem(k); } catch {} };
const keys = (start) => { const s = new Set([...memory.keys()]); try { for (let i = 0; i < localStorage.length; i++) s.add(localStorage.key(i)); } catch {} return [...s].filter((k) => k.startsWith(start)); };

/** You, on this phone. The name may still be empty. */
export function me() {
  let m = read('tp.me'); if (!m || !Number.isInteger(m.id) || !(m.color >= 0 && m.color < COLORS)) { m = { id: randomId(30), name: '', color: 0 }; write('tp.me', m); }
  return { id: m.id, name: cleanName(m.name), color: m.color };
}
export const saveMe = (m) => write('tp.me', { id: m.id, name: cleanName(m.name), color: m.color });

/** A challenge is kept as the same text a link carries, plus which of its players used this phone. */
function open(key) { const v = read('tp.c.' + key); if (!v) return null; try { const d = decode(v.link); return { ...d, key, mine: (v.mine || []).filter(Number.isInteger), at: v.at || 0 }; } catch { return null; } }
export const challenge = open;
/** Adds results without losing or repeating any. Returns the challenge and who is new. */
export function addResults(round, results, mine = []) {
  const key = roundKey(round), old = open(key), all = merge(old ? old.results : [], results), known = new Set((old ? old.results : []).map((q) => q.id));
  const c = { round, results: all, key, mine: [...new Set([...(old ? old.mine : []), ...mine])], at: Date.now() };
  write('tp.c.' + key, { link: encode(round, all, Infinity), mine: c.mine, at: c.at }); trim(KEEP);
  return { ...c, fresh: old ? all.filter((q) => !known.has(q.id)).map((q) => q.id) : [] };
}
export const challenges = () => keys('tp.c.').map((k) => open(k.slice(5))).filter(Boolean).sort((a, b) => b.at - a.at);
function trim(n) { const all = keys('tp.c.').map((k) => [k, read(k)?.at || 0]).sort((a, b) => b[1] - a[1]); for (const [k] of all.slice(n)) drop(k); }

/** Rounds in progress, one per set of holes. */
export const saveRun = (run) => { write('tp.r.' + roundKey(run.round), run); for (const r of runs().slice(8)) dropRun(r); };
export const dropRun = (run) => drop('tp.r.' + roundKey(run.round));
export const loadRun = (key) => { const v = read('tp.r.' + key); return v ? checkRun(v) : null; };
export const runs = () => keys('tp.r.').map((k) => checkRun(read(k))).filter(Boolean).sort((a, b) => b.at - a.at);
export function visits() { const n = (read('tp.n') | 0) + 1; write('tp.n', n); return n; }
