import fs from 'fs';import {setup,route,heading,near} from './app/metro.js';
const M=JSON.parse(fs.readFileSync('/tmp/w/site/guide.json')).metro;setup(M);
for(const [k,c] of Object.entries(M)){let walk=0,bad=0,n=0,mx=0;c.s.forEach((_,a)=>c.s.forEach((_,b)=>{if(c.group[a]===c.group[b]||c.s[a][6]||c.s[b][6])return;n++;const r=route(c,a,b);if(!r){bad++;return}if(!r.legs.length){if(!c.t.some(t=>t.includes(a)))bad++;walk++;return}mx=Math.max(mx,r.min);
 for(let i=0;i<r.legs.length;i++){const L=r.legs[i];if(L.st.length<2)bad++;const h=heading(c,L);if(!c.h[L.li].ring){const p=c.h[L.li].p.find(p=>L.st.every(x=>p.includes(x)));if(!p)bad++;else if(h==null)bad++;}
 for(const x of [L.st[0],L.st.at(-1)])if(c.s[x][6])bad++;
 if(i&&r.legs[i-1].st.at(-1)!==L.st[0]&&!c.t.some(t=>t.includes(L.st[0]))) bad++}}));console.log(k,'rota',n,'hatalı',bad,'yaya',walk,'en uzun',mx)}
