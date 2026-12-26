// Offline metro map and route finder. Everything here works from guide.json; nothing is fetched.
import {el,icon,item,foldBox} from './ui.js';
const fold=(s)=>s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i');
const RIDE=2.5,CHANGE=5; // minutes per stop and per change, a rough city average
export const km=(a,b,c,d)=>Math.hypot((b-d)*Math.cos(a*Math.PI/180),a-c)*111.2;
let ALL;
export function setup(M){ALL=M;
  for(const c of Object.values(M)){
    c.g=c.s.map(()=>[]);
    c.h.forEach((l,li)=>{for(const p of l.p){const n=p.length;for(let i=0;i<n-1+(l.ring?1:0);i++){const a=p[i],b=p[(i+1)%n];c.g[a].push([b,RIDE,li]);c.g[b].push([a,RIDE,li])}}});
    for(const [a,b] of c.t){c.g[a].push([b,CHANGE,-1]);c.g[b].push([a,CHANGE,-1])}
    c.line=c.s.map((_,i)=>c.h.findIndex(l=>l.p.some(p=>p.includes(i))));
    // stations of the same name joined by a change count as one place when the person picks a start or an end
    c.group=c.s.map((_,i)=>i);const find=i=>c.group[i]===i?i:find(c.group[i]);
    for(const [a,b] of c.t)if(c.s[a][0]===c.s[b][0])c.group[find(b)]=find(a);
    c.group=c.group.map((_,i)=>find(i));
  }
}
export function route(c,from,to){
  const A=c.s.map((_,i)=>i).filter(i=>c.group[i]===c.group[from]&&!c.s[i][6]),B=new Set(c.s.map((_,i)=>i).filter(i=>c.group[i]===c.group[to]&&!c.s[i][6]));
  const d=c.s.map(()=>1e9),prev=[],open=new Set(A);for(const a of A)d[a]=0;
  while(open.size){let u=-1;for(const i of open)if(u<0||d[i]<d[u])u=i;open.delete(u);
    if(B.has(u)){const path=[];for(let x=u;;){const p=prev[x];path.unshift([x,p?p[1]:null]);if(!p)break;x=p[0]}
      const legs=[];for(let i=1;i<path.length;i++){const [x,li]=path[i],last=legs[legs.length-1];if(li<0)continue;if(last&&last.li===li&&last.st[last.st.length-1]===path[i-1][0]&&(c.h[li].ring||c.h[li].p.some(p=>p.includes(last.st[0])&&p.includes(last.st[last.st.length-1])&&p.includes(x))))last.st.push(x);else legs.push({li,st:[path[i-1][0],x]})}
      return {min:Math.round(d[u]),legs}}
    for(const [v,w,li] of c.g[u]){if(li<0&&c.s[v][6])continue;if(d[u]+w<d[v]){d[v]=d[u]+w;prev[v]=[u,li];open.add(v)}}}
  return null;
}
// where the train is heading: the terminus, or on a ring line the stop after next
export function heading(c,leg){
  const l=c.h[leg.li],[a,b]=leg.st,p=l.p.find(p=>{const i=p.indexOf(a),j=p.indexOf(b);return i>=0&&j>=0&&(Math.abs(i-j)===1||l.ring)});
  if(l.ring)return null;return p[p.indexOf(b)>p.indexOf(a)?p.length-1:0];
}
const chip=(c,li)=>{const l=c.h[li];return el('span',{className:'chip',textContent:l.n,style:`background:${l.c}`,title:l.a+' hattı'})};
export function near(c,lat,lon,n=2){
  const seen=new Set();return c.s.map((s,i)=>({i,d:km(s[2],s[3],lat,lon)})).filter(x=>c.s[x.i][5]&&!c.s[x.i][6]).sort((a,b)=>a.d-b.d).filter(x=>{const k=c.s[x.i][0];if(seen.has(k))return false;seen.add(k);return true}).slice(0,n);
}
// the closest station to a place, null when there is none within 3 km
export const nearest=(city,lat,lon)=>{const c=ALL?.[city],x=c&&near(c,lat,lon,1)[0];return x&&x.d<=3?{i:x.i,s:c.s[x.i],far:dkm(x.d)}:null};
export const dkm=(d)=>d<1?`${Math.max(1,Math.round(d*10))*100} m`:`${d.toFixed(1).replace('.',',')} km`;

export function map(c,sel,pick,miss){
  const cv=el('canvas',{className:'mmap',ariaLabel:'Metro haritası'});cv.setAttribute('role','img');
  const la=c.s.map(s=>s[2]),lo=c.s.map(s=>s[3]),cy=c===map.M?55.7539:59.934,cx=c===map.M?37.6208:30.335,k=Math.cos(cy*Math.PI/180);
  // the centre is stretched and the edges squeezed, so the dense middle stays readable
  const R=c===map.M?4:6,P=c.s.map((_,i)=>{const x=(lo[i]-cx)*k*111.2,y=-(la[i]-cy)*111.2,r=Math.hypot(x,y)||1e-6,f=Math.log(1+r/R)*R/r;return[x*f,y*f]});
  // changes sit on top of each other in reality; nudge them apart a little
  const seen={};P.forEach((p,i)=>{for(let t=0;t<12;t++){const h=Object.values(seen).find(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<.13);if(!h)break;p[0]+=.15*Math.cos(t*2.4+i);p[1]+=.15*Math.sin(t*2.4+i)}seen[i]=p});
  const X=P.map(p=>p[0]),Y=P.map(p=>p[1]),bx=[Math.min(...X),Math.max(...X)],by=[Math.min(...Y),Math.max(...Y)];
  let s,tx,ty,W=0,H=0,dpr=1,raf;
  const fit=()=>{s=Math.min((W-40)/(bx[1]-bx[0]),(H-40)/(by[1]-by[0]));tx=W/2-s*(bx[0]+bx[1])/2;ty=H/2-s*(by[0]+by[1])/2;s0=s};let s0=1;
  const q=i=>[X[i]*s+tx,Y[i]*s+ty];
  const deg=c.g.map(g=>g.some(e=>e[2]<0)),end=new Set(c.h.flatMap(l=>l.ring?[]:l.p.flatMap(p=>[p[0],p[p.length-1]])));
  const order=c.s.map((_,i)=>i).sort((a,b)=>(end.has(b)*1+deg[b]*2)-(end.has(a)*1+deg[a]*2));
  function draw(){raf=0;
    const g=cv.getContext('2d'),css=getComputedStyle(cv),ink=css.color,bg=css.backgroundColor;g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle=bg;g.fillRect(0,0,W,H);
    const S=sel(),on=new Set(S.path||[]),dim=on.size>0;g.lineJoin=g.lineCap='round';
    g.globalAlpha=dim?.25:.5;g.strokeStyle=ink;g.lineWidth=2;for(const [a,b] of c.t){g.beginPath();g.moveTo(...q(a));g.lineTo(...q(b));g.stroke()}
    const lw=Math.min(7,3+s/s0*.6);
    for(const l of c.h){g.strokeStyle=l.c;g.lineWidth=lw;g.globalAlpha=dim?.28:1;for(const p of l.p){g.beginPath();p.forEach((i,j)=>j?g.lineTo(...q(i)):g.moveTo(...q(i)));if(l.ring)g.closePath();g.stroke()}}
    g.globalAlpha=1;
    if(S.legs)for(const L of S.legs){g.strokeStyle=c.h[L.li].c;g.lineWidth=lw+3;g.beginPath();L.st.forEach((i,j)=>j?g.lineTo(...q(i)):g.moveTo(...q(i)));g.stroke()}
    const r=Math.min(6.5,2.4+s/s0*.7);
    c.s.forEach((t,i)=>{const [x,y]=q(i);if(x<-20||y<-20||x>W+20||y>H+20)return;g.globalAlpha=dim&&!on.has(i)?.35:1;g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=t[6]?ink:bg;g.fill();g.lineWidth=2;g.strokeStyle=c.h[c.line[i]].c;g.stroke()});
    g.globalAlpha=1;
    const box=[],free=(x,y,w,h)=>!box.some(b=>x<b[0]+b[2]&&b[0]<x+w&&y<b[1]+b[3]&&b[1]<y+h);
    for(const i of [S.a,S.b]){if(i==null)continue;const [x,y]=q(i);g.beginPath();g.arc(x,y,r+5,0,7);g.lineWidth=3;g.strokeStyle=ink;g.stroke()}
    for(const l of c.h){if(l.ring)continue;for(const p of l.p)for(const [i,j] of [[p[0],p[1]],[p[p.length-1],p[p.length-2]]]){if(deg[i]&&s<s0*3)continue;const [x,y]=q(i),[u,v]=q(j),d=Math.hypot(x-u,y-v)||1,a=x+(x-u)/d*16,b=y+(y-v)/d*16;g.font='700 11px -apple-system,system-ui,sans-serif';const w=Math.max(18,g.measureText(l.n).width+9);if(!free(a-w/2,b-9,w,18))continue;box.push([a-w/2,b-9,w,18]);g.fillStyle=l.c;g.beginPath();g.roundRect(a-w/2,b-9,w,18,6);g.fill();g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.fillText(l.n,a,b+.5)}}
    g.textAlign='left';g.textBaseline='middle';
    const names=new Set(),first=[S.a,S.b,...(S.legs||[]).flatMap(L=>[L.st[0],L.st[L.st.length-1]])].filter(i=>i!=null),z=s/s0;
    for(const i of [...first,...on,...order]){const nm=c.s[i][0];if(names.has(nm+c.group[i]))continue;const key=first.includes(i);if(dim&&!on.has(i)&&z<3)continue;if(!key&&!dim&&z<1.8&&!deg[i]&&!end.has(i))continue;
      const [x,y]=q(i);if(x<0||y<0||x>W||y>H)continue;const fs=key?13:12;g.font=`${key?700:500} ${fs}px -apple-system,system-ui,sans-serif`;const w=g.measureText(nm).width,h=fs+4;
      for(const [a,b] of [[x+r+5,y-h/2],[x-r-5-w,y-h/2],[x-w/2,y-r-4-h],[x-w/2,y+r+4]]){if(a<2||a+w>W-2||!free(a-2,b,w+4,h))continue;box.push([a-2,b,w+4,h]);names.add(nm+c.group[i]);g.lineWidth=4;g.strokeStyle=bg;g.strokeText(nm,a,b+h/2);g.fillStyle=ink;g.fillText(nm,a,b+h/2);break}}
  }
  const ask=()=>raf||=requestAnimationFrame(draw);
  const zoom=(f,x,y)=>{f=Math.max(s0*.9,Math.min(s0*12,s*f))/s;s*=f;tx=x-(x-tx)*f;ty=y-(y-ty)*f;hold();ask()};
  const hold=()=>{const m=60;tx=Math.min(W-m-bx[0]*s,Math.max(m-bx[1]*s,tx));ty=Math.min(H-m-by[0]*s,Math.max(m-by[1]*s,ty))};
  const F=new Map();let moved=0,last=0;
  const at=e=>{const b=cv.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
  cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);F.set(e.pointerId,at(e));if(F.size===1)moved=0;else moved=99};
  cv.onpointermove=e=>{const o=F.get(e.pointerId);if(!o)return;const n=at(e);
    if(F.size===1){tx+=n[0]-o[0];ty+=n[1]-o[1];moved+=Math.hypot(n[0]-o[0],n[1]-o[1]);hold();ask()}
    else{const t=[...F].find(([k])=>k!==e.pointerId)[1],a=Math.hypot(o[0]-t[0],o[1]-t[1]),b=Math.hypot(n[0]-t[0],n[1]-t[1]);tx+=(n[0]-o[0])/2;ty+=(n[1]-o[1])/2;zoom(b/(a||1),(n[0]+t[0])/2,(n[1]+t[1])/2)}
    F.set(e.pointerId,n)};
  cv.onpointerup=e=>{const p=at(e);F.delete(e.pointerId);if(moved<8&&!F.size){let b=-1,d=26;c.s.forEach((_,i)=>{const [x,y]=q(i),h=Math.hypot(x-p[0],y-p[1]);if(h<d){d=h;b=i}});if(b>=0)pick(b);else miss?.();if(b<0&&e.timeStamp-last<350)zoom(2,...p);last=e.timeStamp}};
  cv.onpointercancel=e=>F.delete(e.pointerId);
  cv.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.2:1/1.2,...at(e))};
  new ResizeObserver(()=>{const w=cv.clientWidth,h=cv.clientHeight;if(!w||(w===W&&h===H))return;const first=!W;W=w;H=h;dpr=Math.min(3,devicePixelRatio||1);cv.width=W*dpr;cv.height=H*dpr;if(first){fit();const S=sel();if(S.path)focus(S.path)}ask()}).observe(cv);
  function focus(path){if(!W)return;const x=path.map(i=>X[i]),y=path.map(i=>Y[i]),a=Math.min(...x),b=Math.max(...x),d=Math.min(...y),e=Math.max(...y);s=Math.min(s0*7,(W-110)/(b-a||.01),(H-110)/(e-d||.01));s=Math.max(s0,s);tx=W/2-s*(a+b)/2;ty=H/2-s*(d+e)/2;ask()}
  return {cv,ask,focus,zoom:f=>zoom(f,W/2,H/2),fit:()=>{fit();ask()}};
}

const MEM={city:'M',a:{},b:{}};
export const target=(city,b)=>{MEM.city=city;MEM.b[city]=b};
export function view(M,getPos){
  map.M=M.M;const root=el('div');
  const paint=()=>{
    const k=MEM.city,c=M[k],out=el('div'),picks=el('div');let mp;
    const sel=()=>{const a=MEM.a[k],b=MEM.b[k],r=a!=null&&b!=null&&c.group[a]!==c.group[b]?route(c,a,b):null;return{a,b,r,legs:r?.legs,path:r?.legs.length?[...new Set(r.legs.flatMap(l=>l.st))]:null}};
    const S={v:sel()},update=(zoomTo)=>{S.v=sel();fields();steps();mp.ask();if(zoomTo&&S.v.path)mp.focus(S.v.path)};
    const say=el('p',{className:'soft',role:'status',hidden:true});
    const field=(key,title)=>{
      const i=MEM[key][k],inp=el('input',{type:'search',placeholder:'İstasyon ara',value:i!=null?c.s[i][1]:'',autocomplete:'off'}),list=el('div',{className:'sugg'});
      inp.onfocus=()=>inp.select();
      inp.oninput=()=>{const t=fold(inp.value.trim());if(!t){delete MEM[key][k];S.v=sel();steps();mp.ask();list.replaceChildren();return}
        const seen=new Set();list.replaceChildren(...c.s.map((s,i)=>i).filter(i=>fold(c.s[i][0]+' '+c.s[i][1]).includes(t)&&!seen.has(c.group[i])&&seen.add(c.group[i])).sort((a,b)=>fold(c.s[b][1]).startsWith(t)-fold(c.s[a][1]).startsWith(t)).slice(0,6).map(i=>opt(i,key,update)))};
      return el('div',{className:'fld '+key},el('label',{},title,inp),i!=null?el('p',{className:'picked',lang:'ru'},...lines(i),c.s[i][0]):null,list)};
    const lines=i=>[...new Set(c.s.map((_,j)=>j).filter(j=>c.group[j]===c.group[i]).map(j=>c.line[j]))].map(li=>chip(c,li));
    const opt=(i,key,done)=>{const shut=c.s[i][6],b=item({title:el('span',{},el('b',{},...lines(i),c.s[i][1]),el('small',{lang:'ru',textContent:c.s[i][0]+(shut?' (kapalı)':'')})),end:null,onclick:()=>{MEM[key][k]=i;done(true)}});b.disabled=!!shut;return b};
    const tell=t=>{say.hidden=!t;say.textContent=t};
    const nearBtn=el('button',{className:'round',ariaLabel:'En yakın istasyondan başla',onclick:async()=>{tell('Konum alınıyor.');try{const p=await getPos(),n=near(c,p.lat,p.lon,1)[0];if(n.d>30){tell('Telefon seni bu şehirde göstermiyor. İstasyonu yazarak seç.');return}MEM.a[k]=n.i;update(true);tell(`En yakın istasyon: ${c.s[n.i][1]}, ${dkm(n.d)} uzakta.`)}catch{tell('Konum alınamadı. Yeniden dene.')}}},icon('konum'));
    const swap=el('button',{className:'round',ariaLabel:'Yönü değiştir',onclick:()=>{[MEM.a[k],MEM.b[k]]=[MEM.b[k],MEM.a[k]];update(true)}},icon('degis'));
    const fbox=el('div',{className:'grow'}),fields=()=>fbox.replaceChildren(field('a','Nereden'),field('b','Nereye'));
    const sbox=el('div',{role:'status'}),steps=()=>{const {a,b,r}=S.v;sbox.replaceChildren();if(a==null||b==null)return;
      if(!r){sbox.append(el('p',{className:'card',textContent:c.group[a]===c.group[b]?'Başlangıç ve varış aynı istasyon.':'Bu iki istasyon arasında yol bulunamadı.'}));return}
      if(!r.legs.length){sbox.append(el('p',{className:'card',textContent:'Bu iki istasyon birbirine yaya geçidiyle bağlı. Trene binmeden yürüyebilirsin.'}));return}
      const n=r.legs.reduce((x,l)=>x+l.st.length-1,0);
      sbox.append(el('div',{className:'card'},el('div',{className:'sum'},...[[`~${Math.max(5,Math.round(r.min/5)*5)}`,'dakika'],[n,'durak'],[r.legs.length-1,'aktarma']].map(([a,b])=>el('div',{},el('b',{textContent:a}),el('small',{textContent:b})))),
        el('ol',{className:'steps'},...r.legs.map((L,j)=>{const x=L.st[0],y=L.st[L.st.length-1],h=heading(c,L),m=L.st.length-1;
          return el('li',{},j?r.legs[j-1].st.at(-1)===x?el('p',{className:'soft',textContent:'Aynı istasyonda diğer yöne giden trene geç.'}):el('p',{className:'soft'},'Aktarma: ',el('b',{lang:'ru',textContent:c.s[x][0]}),' istasyonuna yürü.'):null,
            el('p',{},chip(c,L.li),el('b',{lang:'ru',textContent:c.s[x][0]}),el('small',{textContent:c.s[x][1]})),
            el('p',{className:'soft'},h!=null?'Tabelada yön: ':'Halka hat. Sıradaki durak: ',el('b',{lang:'ru',textContent:c.s[h??L.st[1]][0]}),`. ${m} durak git, şurada in:`),
            el('p',{},el('b',{lang:'ru',textContent:c.s[y][0]}),el('small',{textContent:c.s[y][1]})))})),
        el('p',{className:'foot',textContent:'Süre durak sayısından hesaplanan bir tahmindir.'})))};
    mp=map(c,()=>S.v,i=>{const card=el('div',{className:'spot'},el('p',{},...lines(i),el('b',{lang:'ru',textContent:c.s[i][0]}),el('small',{textContent:c.s[i][1]+(c.s[i][6]?'. Onarım için kapalı.':'')})));
      const shut=()=>picks.replaceChildren();if(c.s[i][6])card.append(el('button',{className:'alt',textContent:'Kapat',onclick:shut}));else card.append(el('div',{className:'two'},...[['a','Buradan başla','alt'],['b','Buraya git','go']].map(([q,t,k2])=>el('button',{className:k2,textContent:t,onclick:()=>{MEM[q][k]=i;shut();update(true)}}))));picks.replaceChildren(card)},()=>picks.replaceChildren());
    fields();steps();
    out.append(el('div',{className:'seg',role:'group',ariaLabel:'Şehir'},...[['M','Moskova'],['P','St. Petersburg']].map(([q,t])=>{const b=el('button',{textContent:t,onclick:()=>{MEM.city=q;paint()}});b.setAttribute('aria-pressed',q===k);return b})),
      el('div',{className:'card trip2'},fbox,el('div',{className:'side'},nearBtn,swap)),say,sbox,el('div',{className:'mwrap'},mp.cv,el('div',{className:'tools'},el('div',{className:'pad'},...[['sigdir','Hepsini sığdır',()=>mp.fit()],['arti','Yakınlaştır',()=>mp.zoom(1.7)],['eksi','Uzaklaştır',()=>mp.zoom(1/1.7)]].map(([i,l,f])=>el('button',{ariaLabel:l,onclick:f},icon(i))))),picks),
      el('p',{className:'foot',textContent:'Seçmek için haritada bir istasyona dokun. Harita ölçekli değildir.'}),
      foldBox('Hatlar',`${c.h.length} hat`,el('ul',{className:'lines'},...c.h.map((l,li)=>el('li',{},chip(c,li),el('span',{textContent:l.a}))))),
      foldBox('Bilmen iyi olur','Ücret, saatler ve kapanışlar',...c.n.map(t=>el('p',{textContent:t}))),el('p',{className:'foot',textContent:`İstasyon bilgileri ${M.date||''} tarihli. Kapanışlar değişebilir.`}));
    root.replaceChildren(out);
  };
  paint();return root;
}
