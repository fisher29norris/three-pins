// Renders the gallery sounds and reports whether they came out, how loud and how long. Listening still needs ears.
import { open } from './play.mjs';
import fs from 'node:fs';
const g = await open({ params: 'manual&seed=7' }); await g.page.click('#bPlay'); await g.page.waitForFunction(() => ['clap', 'cheer', 'ooh', 'groan', 'murmur'].every((n) => __tp.bank[n]), null, { timeout: 60000 });
const out = await g.page.evaluate(() => Object.entries(__tp.bank).filter(([, v]) => v.b).map(([n, { b, k }]) => { const d = b.getChannelData(0), e = []; let bad = 0; for (let i = 0; i < 8; i++) { let s = 0; const w = Math.floor(d.length / 8); for (let j = i * w; j < (i + 1) * w; j++) { s += (d[j] * k) ** 2; if (!isFinite(d[j])) bad++; } e.push(+Math.sqrt(s / w).toFixed(3)); } return { n, sec: b.duration, bad, rms: e.join(' '), pcm: Array.from(d.filter((_, i) => i % 2 === 0), (v) => Math.round(v * k * 32000)) }; }));
for (const { pcm, ...r } of out) { console.log(JSON.stringify(r)); fs.writeFileSync(`shots/${r.n}.raw`, Buffer.from(Int16Array.from(pcm).buffer)); }
await g.close();
