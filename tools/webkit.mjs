// Plays a shot in WebKit, the engine behind every iPhone browser, and films the swing and flight. Needs webkit2gtk-driver and xvfb. webkit.mjs [url]
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import { preview } from 'vite';
const srv = process.argv[2] ? null : await preview({ preview: { port: 0 } }), url = process.argv[2] || srv.resolvedUrls.local[0], sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const x = spawn('Xvfb', [':97', '-screen', '0', '900x1000x24'], { stdio: 'ignore' }); await sleep(1500);
const d = spawn('WebKitWebDriver', ['--port=4477'], { stdio: 'ignore', env: { ...process.env, DISPLAY: ':97', WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: '1', LIBGL_ALWAYS_SOFTWARE: '1' } }); await sleep(1500);
const api = async (m, p, b) => { const r = await fetch('http://127.0.0.1:4477' + p, { method: m, body: b ? JSON.stringify(b) : undefined }), j = await r.json(); if (j.value?.error) throw new Error(j.value.message); return j.value; };
let S = '';
try {
  const s = await api('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } }); S = '/session/' + s.sessionId; console.log(s.capabilities.browserName, s.capabilities.browserVersion);
  await api('POST', S + '/timeouts', { script: 600000, pageLoad: 120000 }); await api('POST', S + '/window/rect', { width: 420, height: 860 });
  const js = (script, ...args) => api('POST', S + '/execute/sync', { script, args }), shot = async (n) => fs.writeFileSync(`shots/wk-${n}.png`, Buffer.from(await api('GET', S + '/screenshot'), 'base64'));
  await api('POST', S + '/url', { url: url + '?manual&seed=7' + (process.env.HOLE ? '&hole=' + process.env.HOLE : '') }); for (let i = 0; i < 60 && !(await js('return !!window.__tp')); i++) await sleep(1000);
  console.log(JSON.stringify(await js('window.__err=[];addEventListener("error",e=>__err.push(e.message));return {ua:navigator.userAgent,gpu:__tp.quality.gpu,boot:window.__boot,state:__tp.s.state}')));
  await js("localStorage.setItem('tp.taught',31);__tp.quality.choose('high');(location.search.includes('hole=')?__tp.flow.G.free():document.getElementById('bPlay').click());let n=0;while(__tp.s.state!=='aim'&&n++<2000)__tp.step(1/60,n%6===0);for(let i=0;i<30;i++)__tp.step(1/60,false);__tp.step(1e-4,true)"); await shot('aim');
  await js("const s=__tp.s;__tp.shoot({c:0,a:Math.round(s.aim/6.283185*65536),p:960,k:60,s:0});for(let i=0;i<4;i++)__tp.step(1/60,true)"); await shot('swing');
  for (const [n, f] of [['flight', 70], ['land', 200]]) { await js(`for(let i=0;i<${f};i++)__tp.step(1/60,false);__tp.step(1e-4,true)`); await shot(n); }
  console.log(JSON.stringify(await js("let n=0;while(__tp.s.state!=='rest'&&n++<3000)__tp.step(1/60,false);const s=__tp.s;return {rest:s.shot.rest,err:__err,gl:__tp.renderer.getContext().getError()}")));
  // Steady running: what the page does by itself, with the drawing cost left out.
  await js("let n=0;while(__tp.s.state!=='aim'&&n++<3000)__tp.step(1/60,false)");
  console.log('page work per frame', JSON.stringify(await js("const a=[];const s=__tp.s;__tp.shoot({c:s.clubI,a:Math.round(s.aim/6.283185*65536),p:900,k:60,s:0});for(let i=0;i<400;i++){const t=performance.now();__tp.step(1/60,false);a.push(performance.now()-t)}a.sort((x,y)=>x-y);return {median:a[200],p99:a[395],worst:a[399]}")));
} catch (e) { console.log('FAILED', e.message); } finally { if (S) await api('DELETE', S).catch(() => {}); d.kill(); x.kill(); await srv?.close(); }
process.exit(0);
