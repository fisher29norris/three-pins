// Everything around the golf: starting, sending, joining and finishing rounds.
import { encode, decode, standings, total, roundKey, ROUND, LinkError } from './challenge/codec.js';
import { newRun, turn, vsPar, parOf, randomId } from './challenge/round.js';
import * as store from './challenge/store.js';
import { HOLES } from './sim/holes/index.js';
import { PLAYER } from './ui/colors.js';
import { table, askName, askPlayers, el } from './ui/screens.js';
import { drawPicture } from './ui/picture.js';

const SAY = { 'white-quarry': 'Drop it to the quarry floor', 'organ-pipes': 'Round the bay, or right over it', 'harbor-lights': 'Skip across the harbor by the old pier', 'cloud-nine': 'A wedge to a rock in the sky', 'vintners-bend': 'Take the low road, or the top terrace', 'castaway-cove': 'Hop the sandbars past the wreck', 'ember-crater': 'A shallow shelf in a lake of lava', millwater: 'Pick a side of the canal', 'giants-hollow': 'Round the giants, or straight between them', stormkeep: 'Thread the pot bunkers, then clear the burn', 'northern-light': 'A thin green beside black water', 'sunken-temple': 'Water twice, or island to island', 'old-oak': 'Past the oak or over the pond', 'lantern-island': 'All carry, one small island', 'redleaf-river': 'The long way round, or jump the river', 'salt-wind': 'Hug the shore for a short approach', 'copper-canyon': 'A hundred feet straight down', snowline: 'Cut off as much lake as you dare' };
const $ = (id) => document.getElementById(id), HOME = location.origin + location.pathname;
const list = (n) => (n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1]);


export function createFlow(G) {
  // Focusing a name box can nudge the whole page sideways or up. Put it straight back.
  const app = $('app'), level = () => { app.scrollTop = app.scrollLeft = 0; if (!/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) scrollTo(0, 0); }; app.addEventListener('scroll', level); document.addEventListener('focusout', () => setTimeout(level, 60));
  let now = null, freshIds = [], note = '', file = null; // now: the challenge on screen
  const show = (...a) => { G.show(...a); level(); };
  const tap = (id, f) => { $(id).onclick = (e) => { G.sfx.tap(); f(e); }; };
  const address = (hash) => { if (location.hash === hash) return; try { history.replaceState(null, '', location.pathname + location.search + hash); } catch {} };
  const linkFor = (c) => '#c=' + encode(c.round, c.results);

  /* ---------------------------------------------------------------- start */
  function home() {
    if (window.__newer) { const u = new URL(window.__newer); u.hash = ''; return location.replace(u.href); }
    now = null; address(''); G.idle(); const r = store.runs()[0], left = r && turn(r); if (r && !left) return over(); // finished, but closed before it had a name
    $('bResume').hidden = !left;
    if (left) { $('bResume').textContent = `Carry on: hole ${left.hole + 1} of ${ROUND}`; tap('bResume', () => resume(r)); }
    $('bPlay').className = left ? 'alt' : 'cta'; $('bPlay').textContent = left ? 'New round' : 'Play 3 holes'; $('bList').hidden = !store.challenges().length; show('title', false);
  }
  const player = () => store.me();
  function start() { address(''); now = null; G.begin(newRun('round', G.newRound(), [player()])); }
  function resume(r) { now = store.challenge(roundKey(r.round)); if (now) address(linkFor(now)); if (r.players.length > 1) { G.wake(); return handOver(r); } G.begin(r, true); }
  tap('bPlay', start); tap('bFree', pickHole); tap('bList', showList);
  tap('bPass', () => { show('pass', false); askPlayers(player(), (people) => {
    G.sfx.tap(); const me = player(); if (!me.name) store.saveMe({ ...me, name: people[0].name, color: people[0].color });
    address(''); now = null; const run = newRun('pass', G.newRound(), people.map((p, i) => ({ ...p, id: i ? randomId(30) : me.id }))); store.saveRun(run); handOver(run);
  }); });
  tap('pBack', home);

  /* -------------------------------------------------- pass the phone around */
  function handOver(run) {
    const t = turn(run), p = run.players[t.who], h = HOLES[run.round.holes[t.hole].h], c = PLAYER[p.color]; $('aHole').textContent = `Hole ${t.hole + 1} of ${ROUND} \u00b7 Par ${h.par}`;
    $('aName').textContent = p.name; $('aName').style.background = c.hex; $('aName').style.color = c.text; const done = t.hole; $('aTable').hidden = !done; if (done) table($('aTable'), run.players, run.round, { upTo: done, places: false });
    tap('aGo', () => G.begin(run, t.hole > 0 || p.shots[t.hole].length > 0)); show('hand');
  }

  /* -------------------------------------------------------------- practice */
  function pickHole() {
    if (!$('hRows').firstChild) $('hRows').replaceChildren(...HOLES.map((h, i) => {
      const b = el('button', 'hrow'), im = el('img'), t = el('span'), yd = Math.round(h.route.reduce(([s, x, d], [a, c]) => [s + Math.hypot(a - x, c - d), a, c], [0, h.tee.x, h.tee.d])[0] / 0.9144); im.src = `./holes/${h.id}.jpg`; im.alt = ''; im.onerror = () => im.remove();
      const size = el('small', '', `Par ${h.par} \u00b7 ${yd} yd`); if (h.hard) size.append(el('em', '', 'Hard')); t.append(el('b', '', h.name), size, el('small', 'say', SAY[h.id])); b.append(im, t); b.onclick = () => { G.sfx.tap(); G.free(i); }; return b;
    })); show('holes', false);
  }
  tap('hBack', home);

  /* ----------------------------------------------------------- after a hole */
  /** Fills the round part of the scorecard. */
  function card() {
    const run = G.run(), seat = G.seat(), n = seat.hole + 1, me = run.players[seat.who], next = turn(run), c = run.kind === 'pass' ? null : store.challenge(roundKey(run.round));
    const others = run.kind === 'pass' ? run.players.filter((p) => p !== me && p.scores.length >= n) : (c ? c.results : []).filter((q) => run.kind === 'again' || q.id !== me.id).map((q) => (run.kind === 'again' && q.id === me.id ? { ...q, id: -1 } : q));
    table($('dRound'), [me, ...others], run.round, { upTo: n, mine: [me.id], limit: 4, places: false });
    $('dHole').textContent = `Hole ${n} of ${ROUND} \u00b7 Par ${HOLES[run.round.holes[seat.hole].h].par}`;
    const sum = (q) => q.scores.slice(0, n).reduce((a, b) => a + b, 0), best = others.length ? others.reduce((a, b) => (sum(b) < sum(a) ? b : a)) : null, gap = best ? sum(me) - sum(best) : 0;
    if (best) { const who = best.id === -1 ? 'your first round' : best.name; $('dLine').textContent = gap === 0 ? `Level with ${who}.` : gap < 0 ? `${-gap} ahead of ${who}.` : `${gap} behind ${who}.`; } $('dLine').hidden = !best;
    $('bAgain').textContent = !next ? 'See the leaderboard' : run.players.length > 1 ? `Next up: ${run.players[next.who].name}` : `Play hole ${next.hole + 1}`;
  }
  function next() { const run = G.run(); if (!turn(run)) return over(); if (run.players.length > 1) return handOver(run); G.begin(run, true); }

  /* ---------------------------------------------------------- after a round */
  function over() {
    const run = G.run() || store.runs().find((r) => !turn(r)); store.dropRun(run);
    if (run.kind === 'again') { const c = store.challenge(roundKey(run.round)); note = `Practice round: ${total(run.players[0])}. Your first round still counts.`; return board(c, []); }
    const save = () => { const c = store.addResults(run.round, run.players.map(({ id, name, color, t, scores, shots }) => ({ id, name, color, t, scores, shots })), run.players.map((p) => p.id)); note = ''; const top = standings(c.results)[0]; if (c.results.length > 1 && c.mine.includes(top.id)) G.confetti(); board(c, []); };
    if (run.players.every((p) => p.name)) return save();
    store.saveRun(run); // until there is a name to put on it
    askName({ title: `You shot ${total(run.players[0])}`, note: 'Put your name on it.', me: player(), go: 'See the leaderboard', done(p) { G.sfx.tap(); store.saveMe(p); Object.assign(run.players[0], { name: p.name, color: p.color }); store.dropRun(run); save(); } });
    $('wBack').hidden = true; show('who');
  }

  function board(c, fresh) {
    now = c; freshIds = fresh; address(linkFor(c)); const rows = standings(c.results), top = rows[0], mine = rows.filter((q) => c.mine.includes(q.id)), me = mine[0], par = parOf(c.round), one = rows.length === 1;
    const leads = me && me.place === 1; $('bTitle').textContent = one ? `${top.total} shots` : top.tied ? `Tied at ${top.total}` : leads && mine.length === 1 ? 'You lead' : `${top.name} leads`;
    const names = fresh.map((id) => rows.find((q) => q.id === id)?.name).filter(Boolean);
    $('bLine').textContent = note || (names.length ? `New: ${list(names.slice(0, 3))}${names.length > 3 ? ' and more' : ''}.` : one ? `${vsPar(top.total - par) === 'Level' ? 'Level par' : vsPar(top.total - par) + ' for the round'}. Now find someone to beat it.` : me && !leads ? `You are ${me.total - top.total} behind.` : mine.length > 1 ? `Who can beat ${top.total}? Send it on.` : 'Send it back so everyone sees this board.'); note = '';
    table($('bTable'), c.results, c.round, { mine: mine.map((q) => q.id), fresh }); $('bShare').textContent = one ? 'Challenge a friend' : 'Send the results';
    $('bOther').hidden = c.mine.length > 1; $('bShare').hidden = !rows.length; show('board', true);
  }
  function message(c) {
    const rows = standings(c.results), me = rows.find((q) => c.mine.includes(q.id)), top = rows[0];
    if (rows.length === 1) return `I shot ${top.total} on three holes. Same holes, same wind. Beat that.`;
    if (c.mine.length > 1 || !me) return top.tied ? `Tied at ${top.total} on three holes. Break it.` : `${top.name} leads with ${top.total} on three holes. Can you beat it?`;
    return me.place === 1 ? (me.tied ? `I tied the lead with ${me.total}. Your move.` : `I shot ${me.total} and took the lead. Your move.`) : `I shot ${me.total}. ${top.name} still leads with ${top.total}.`;
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch {}
    const t = el('textarea'); t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0;user-select:text;-webkit-user-select:text'; document.body.append(t); t.select(); t.setSelectionRange(0, text.length); let ok = false; try { ok = document.execCommand('copy'); } catch {} t.remove(); return ok;
  }
  async function send() {
    const url = HOME + linkFor(now), text = message(now);
    if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    if (await copy(`${text} ${url}`)) G.toast('Link copied', 'Paste it into a message', 'gold', 2200); else window.prompt('Copy this link and send it to your friends', url);
  }
  tap('bShare', send); tap('bDone', home); tap('bNew', start);
  tap('bReplay', () => G.begin(newRun('again', now.round, [player()]), true));
  tap('bOther', () => join(now, true));

  /* --------------------------------------------------------------- picture */
  tap('bPic', () => picture(drawPicture({ photo: G.photo(), rows: standings(now.results), pars: now.round.holes.map((h) => HOLES[h.h].par), par: parOf(now.round), mine: now.mine })));
  function picture(c) {
    $('pImg').src = c.toDataURL('image/jpeg', 0.9); file = null; $('pShare').hidden = true; $('pTip').textContent = 'Press and hold the picture to save it.'; $('app').classList.add('picture');
    c.toBlob((b) => { try { const f = new File([b], 'three-pins.jpg', { type: 'image/jpeg' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { file = f; $('pShare').hidden = false; $('pTip').textContent = ''; } } catch {} }, 'image/jpeg', 0.92);
  }
  tap('pShare', () => { if (file) navigator.share({ files: [file] }).catch(() => {}); }); tap('pClose', () => $('app').classList.remove('picture'));

  /* ------------------------------------------------------- joining someone */
  function invite(c) {
    now = c; const rows = standings(c.results), from = [...c.results].sort((a, b) => b.t - a.t)[0], top = rows[0], half = store.loadRun(roundKey(c.round));
    $('iTitle').textContent = `${from.name} challenged you`; $('iLine').textContent = `Same three holes, same wind. ${top.total} is the score to beat.`; table($('iTable'), c.results, c.round, { limit: 5 });
    $('iGo').textContent = half ? `Carry on: hole ${(turn(half) || { hole: 2 }).hole + 1}` : 'Take the challenge'; tap('iGo', () => (half ? resume(half) : join(c))); show('invite', false);
  }
  /** other: somebody new on a phone that has already played this one. */
  function join(c, other) {
    const taken = new Set(c.results.map((q) => q.color)), free = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => !taken.has(i)), mine = player(), me = other ? { id: randomId(30), name: '', color: 0 } : mine; if (taken.has(me.color) && free.length) me.color = free[me.id % free.length];
    const go = (p) => { G.sfx.tap(); if (!other) store.saveMe({ ...p, color: mine.name ? mine.color : p.color }); G.begin(newRun('round', c.round, [p])); };
    const same = (twin) => { G.sfx.tap(); const half = store.loadRun(roundKey(c.round)); if (half) store.dropRun(half); if (!other) store.saveMe({ id: twin.id, name: twin.name, color: twin.color }); board(store.addResults(c.round, [], [twin.id]), []); };
    askName({ title: other ? 'Who is next?' : mine.name ? 'Ready?' : 'Who is playing?', note: 'Your name and color show up next to your ball.', me, go: 'Start', twin: (n) => c.results.find((q) => q.name.toLowerCase() === n.toLowerCase()), same, done: go });
    $('wBack').hidden = false; tap('wBack', () => (other ? board(c, []) : invite(c))); show('who');
  }
  tap('iHome', home);
  function rename() { askName({ title: 'You', me: player(), go: 'Save', done(p) { G.sfx.tap(); store.saveMe(p); home(); } }); $('wBack').hidden = false; tap('wBack', home); show('who', false); }

  /* --------------------------------------------------------- past challenges */
  function showList() {
    $('lRows').replaceChildren(...store.challenges().map((c) => {
      const rows = standings(c.results), b = el('button', 'lrow'), played = rows.some((q) => c.mine.includes(q.id)), names = rows.map((q) => q.name); b.append(el('b', '', names.length > 4 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : list(names)), el('small', '', played ? `${rows[0].name} ${rows[0].tied ? 'tied on' : 'leads with'} ${rows[0].total}` : 'You have not played this one yet'));
      b.onclick = () => { G.sfx.tap(); played ? board(c, []) : invite(c); }; return b;
    })); show('list', false);
  }
  tap('lBack', home); tap('oHome', home); tap('oGo', start);

  /* ------------------------------------------------------------------ boot */
  function boot() {
    addEventListener('hashchange', () => location.reload()); // another link opened in the same tab. Progress is saved after every shot
    const m = location.hash.match(/^#c=(.*)$/s); if (!m) return home();
    try {
      const d = decode(m[1]); if (!d.results.length) throw new LinkError('damaged'); const c = store.addResults(d.round, d.results);
      if (c.results.some((q) => c.mine.includes(q.id))) board(c, c.fresh); else invite(c);
    } catch (e) {
      const newer = e.kind === 'newer'; $('oTitle').textContent = newer ? 'This link needs the latest version' : 'This link got damaged'; if (newer) window.__checkUpdate && window.__checkUpdate();
      $('oLine').textContent = newer ? 'Close this page and open the link again in a minute. Your friend has a newer copy of the game.' : 'Part of it went missing on the way. Ask your friend to send it again, or tap it in the message instead of copying it.'; address(''); show('oops', false);
    }
  }
  return { boot, home, card, next, over, rename, picture, G, lab: { drawPicture, standings } };
}
