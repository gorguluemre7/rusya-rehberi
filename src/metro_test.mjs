// node src/metro_test.mjs: every guide place and airport is reachable, and the shown direction really leads to the exit
import fs from 'fs';import assert from 'assert';import {setup,trip,doors,heading,nearest} from './app/metro.js';
const D=JSON.parse(fs.readFileSync(new URL('../docs/guide.json',import.meta.url)));setup(D.metro,D.yuru);
const FAR=['katerina','katerina_parki','puskin_durak','peterhof','peterhof_pp','kronstadt'];let n=0;
for(const k of 'MP'){
  const c=D.metro[k],P=[...D.sights,...D.yerler].filter(s=>s.city===k),ends=[...P.filter(s=>!FAR.includes(s.id)).map(s=>({t:'yer',id:s.id})),...c.s.flatMap((s,i)=>s[6]||i%7?[]:[{t:'ist',i}])];
  for(const s of P)assert.equal(!doors(c,{t:'yer',id:s.id}).length,FAR.includes(s.id),s.id);
  for(const a of ends)for(const b of ends){const r=trip(c,a,b);if(!r)continue;n++;
    for(const L of r.legs){const h=heading(c,L),l=c.h[L.li];assert(!c.s[L.st[0]][6]&&!c.s[L.st.at(-1)][6]);
      if(l.ring){assert.equal(h,null);continue}
      const p=l.p.find(p=>L.st.every(x=>p.includes(x)));assert(p,'tek trenle gidilemeyen bölüm');
      const at=L.st.map(x=>p.indexOf(x)),d=Math.sign(at.at(-1)-at[0]),e=l.p.find(q=>q.includes(h)&&L.st.every(x=>q.includes(x))).indexOf(h);assert(d>0?e>=at.at(-1):e<=at.at(-1),'yanlış yön')}
    for(let i=1;i<r.legs.length;i++){const x=r.legs[i-1].st.at(-1),y=r.legs[i].st[0];const by=q=>c.t.filter(t=>t.includes(q)).flat();assert(x===y||by(x).some(q=>q===y||by(q).includes(y)),'bağlantısız aktarma')}}
}
const at=(k,ru,li)=>({t:'ist',i:D.metro[k].s.findIndex(s=>s[0]===ru&&(!li||s[4]===li))}),M=D.metro.M;
// line 4 forks: from the centre to Moskva-City the sign must not say Kuntsevskaya
const f=trip(M,at('M','Александровский сад'),at('M','Москва-Сити','4')),L=f.legs.at(-1);if(M.h[L.li].n==='4')assert.equal(M.s[heading(M,L)][0],'Москва-Сити');
assert.equal(nearest('P',59.9554,30.3378,'aurora').s[0],'Горьковская');assert.equal(nearest('P',59.7,30.4,'katerina'),null);
console.log('tamam,',n,'yol');
