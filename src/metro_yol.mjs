// best station pair for each [from,to]: walking to the station, riding, walking on (straight-line estimate)
import fs from 'fs';import {setup,route,near} from './app/metro.js';
const M=JSON.parse(fs.readFileSync(new URL('../docs/guide.json',import.meta.url))).metro;setup(M);
const jobs=JSON.parse(fs.readFileSync(0));
process.stdout.write(JSON.stringify(jobs.map(([p,q])=>{const c=p[0]>58?M.P:M.M;let best;
  for(const a of near(c,...p,4))for(const b of near(c,...q,4)){if(c.group[a.i]===c.group[b.i])continue;const r=route(c,a.i,b.i);if(!r||!r.legs.length)continue;
    const t=r.min+(a.d+b.d)*1300/70;if(!best||t<best.t){const x=r.legs[0].st[0],y=r.legs.at(-1).st.at(-1);best={t,dk:r.min,a:c.s[x].slice(2,4),b:c.s[y].slice(2,4),ilk:c.s[x].slice(0,2),son:c.s[y].slice(0,2),hat:r.legs.map(l=>c.h[l.li].n)}}}
  return best})));
