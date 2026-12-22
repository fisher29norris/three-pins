// Runs the physics in a second, unrelated JavaScript engine and compares every finish.
import { build } from 'esbuild';
import { getQuickJS } from 'quickjs-emscripten';
import vm from 'node:vm';
const src = `import {buildCourse} from './src/sim/course.js'; import hole from './src/sim/holes/old-oak.js'; import {simulate} from './src/sim/ball.js'; import {rng} from './src/sim/dmath.js';
const c=buildCourse(hole),R=rng(99),out=[];let f={x:0,z:0};
for(let i=0;i<250;i++){const cl=Math.floor(R()*14);const s={c:cl,a:Math.floor(R()*14000-5000),p:Math.floor(cl===13?30+R()*2500:50+R()*1050),k:Math.floor(R()*2001-1000),s:i%3};
const r=simulate(c,f,s,{pin:{x:50,z:-389},wind:{x:(R()-.5)*14,z:(R()-.5)*14}});out.push([r.end.x,r.end.z,r.holed,r.penalty]);f=r.holed||i%9===8?{x:0,z:0}:r.end;}
globalThis.RESULT=JSON.stringify(out);`;
const code = (await build({ stdin: { contents: src, resolveDir: process.cwd() }, bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const ctx = vm.createContext({}); vm.runInContext(code, ctx);
const Q = (await getQuickJS()).newContext(); const r = Q.evalCode(code + ';RESULT'); if (r.error) throw new Error(JSON.stringify(Q.dump(r.error)));
const a = JSON.parse(ctx.RESULT), b = JSON.parse(Q.dump(r.value)); let bad = 0; a.forEach((v, i) => { if (JSON.stringify(v) !== JSON.stringify(b[i])) bad++; });
console.log(`${a.length} shots compared to the last digit, ${bad} different`); process.exit(bad ? 1 : 0);
