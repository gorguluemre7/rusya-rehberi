// The "Bugün" part of the plan screen: which stop is next, how to get there, what to keep in mind today.
import {el,icon,group,item,thumb,act,foldBox} from './ui.js';
import {nearest} from './metro.js';
import {target} from './yol.js';
const PIN='rehber-sira',LATE=60; // minutes behind the plan before a later stop is offered
export const mins=t=>{const m=/^(\d{1,2})[.:](\d\d)/.exec(t||'');return m?+m[1]*60+ +m[2]:null};
const dur=m=>m<60?`${m} dk`:`${Math.floor(m/60)} sa${m%60?` ${m%60} dk`:''}`;
const visited=k=>k==='gezdim'||k==='disaridan';

// n: index of the next stop (list length when nothing is left), later: index the clock suggests when far behind, left: stops passed over
export function choose(stops,marks,now,pin){
  const t=stops.map(d=>mins(d.saat)),free=i=>{while(i<stops.length&&marks[stops[i].id])i++;return i};
  const last=stops.findLastIndex(d=>visited(marks[d.id])),clock=free(Math.max(0,t.findLastIndex(x=>x!=null&&x<=now)));
  const p=stops.findIndex(d=>d.id===pin&&!marks[d.id]);
  let n=p>=0?p:last<0?clock:free(last+1);
  // breaks and rides are rarely marked by hand: they end when the stop after them begins
  if(p<0&&last>=0)while(n<stops.length-1&&stops[n].tur!=='gezi'&&t[n+1]!=null&&t[n+1]<=now)n=free(n+1);
  const late=n<stops.length&&t[n]!=null?now-t[n]:0;
  return {n,later:late>=LATE&&clock>n&&clock<stops.length?clock:-1,left:stops.filter((d,i)=>i!==n&&d.tur==='gezi'&&(marks[d.id]==='sonra'||i<n&&!marks[d.id]))};
}
export function when(stops,n,now){
  const t=mins(stops[n].saat),next=mins(stops[n+1]?.saat);if(t==null)return '';
  if(t>now)return dur(t-now)+' sonra';
  return n===stops.length-1||next!=null&&now<next||now-t<10?'şimdi':`plandan ${dur(now-t)} geride`;
}

// tools: what the plan screen already knows how to do, see make() in plan.js
export function todayView(P,tools){
  const {byId,marks,setMark,today,day,count,number,where,areaS,before,how,legLines,stopRow,wayText,wayNote,buttons,toMap,go,render,V,STATES}=tools;
  const date=today(),now=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()};
  const days=[...P.gunler.entries()].sort((a,b)=>a[1].tarih<b[1].tarih?-1:1),after=t=>days.find(([,g])=>g.tarih>t);
  let entry=days.find(([,g])=>g.tarih===date);const next=after(date),started=days[0][1].tarih<date,preview=!entry&&!started;
  const dayCard=([i,g],label)=>{const d=g.duraklar[0];return el('section',{},el('h2',{textContent:label}),
    group(item({lead:'plan',title:`${day(g.tarih)}${g.ad?': '+g.ad:''}`,sub:d?`İlk durak ${d.saat?d.saat+', ':''}${d.ad}`:'',onclick:()=>{V.mode='gunler';V.day=i;render();scrollTo(0,0)}})),g.not?el('p',{className:'note',textContent:g.not}):null)};
  if(!entry&&!preview){
    if(next)return [el('div',{className:'card'},el('h2',{textContent:'Bugün için plan yok'}),el('p',{className:'soft',textContent:'Planındaki sıradaki gün aşağıda.'})),dayCard(next,'Sıradaki gün')];
    const all=P.gunler.reduce((s,g)=>{const c=count(g);return[s[0]+c[0],s[1]+c[1]]},[0,0]);
    return [el('div',{className:'card'},el('h2',{textContent:'Gezi bitti'}),el('p',{className:'soft',textContent:`Plandaki ${all[1]} yerin ${all[0]} tanesini gördün. Bütün günler sekmesinde hepsi duruyor.`}))];
  }
  entry??=next;
  const [gi,g]=entry,stops=g.duraklar,no=number(g),m=preview?{}:marks(),out=[];
  let pin=null;try{const x=JSON.parse(localStorage.getItem(PIN));if(x?.t===date)pin=x.id}catch{}
  const jump=id=>{const k=marks()[id];if(k)setMark(id,k);localStorage.setItem(PIN,JSON.stringify({t:date,id}));V.undo=null;render();scrollTo(0,0)};
  const c=preview?{n:Math.min(V.step||0,stops.length),later:-1,left:[]}:choose(stops,m,now(),pin),d=stops[c.n];
  if(preview){
    const far=Math.round((new Date(g.tarih+'T12:00')-new Date(date+'T12:00'))/864e5);
    out.push(el('div',{className:'note'},el('b',{textContent:`Geziye ${far} gün var. `}),'Bu bir deneme görünümü, işaretlerin değişmez. Gezi günü burada sıradaki durağın çıkacak.'));
  }
  const [a,b]=count(g);
  out.push(el('div',{className:'day'},el('h2',{textContent:day(g.tarih)}),el('p',{textContent:[g.ad,preview?'':`${a}/${b} yer gezildi`].filter(Boolean).join(', ')})));
  const u=V.undo,ud=!preview&&u&&stops.find(x=>x.id===u.id&&m[u.id]===u.k);
  if(ud)out.push(el('div',{className:'undo',role:'status'},el('span',{className:'grow',textContent:`${ud.ad}: ${ud.tur==='gezi'||u.k!=='gezdim'?STATES[u.k][1]:'Tamam'}`}),el('button',{textContent:'Geri al',onclick:()=>jump(ud.id)})));
  V.tick=null;V.key=date+(d?.id||'');
  if(d){
    const s=byId[d.yer],w=where(d),from=before(g,c.n),info=()=>go('durak/'+d.id),clock=el('span',{className:'eta'});
    if(!preview){V.tick=()=>{clock.textContent=when(stops,c.n,now())};V.tick()}
    // no worked-out way (first stop of a day, or a hotel in between): the metro screen can still take over
    const st=w&&!d.yol.length&&!['arac','tren'].includes(d.nasil)&&areaS(d)!=='S'?nearest(areaS(d),w.lat,w.lon,d.yer):null;
    const acts=[d.yol.length?act('yuru','Yol tarifi',()=>toMap(d,gi,true),'main'):null,w?act('yer','Haritada',()=>toMap(d,gi,false),d.yol.length?'':'main'):null,
      st?act('metro','Metro yolu',()=>{target(areaS(d),d.yer?{t:'yer',id:d.yer}:{t:'ist',i:st.i});go('metro')}):null,w||s?act('bilgi','Bilgi',info,w?'':'main'):null].filter(Boolean);
    const way=d.yol.length?[from?el('p',{className:'soft from',textContent:`${from.ad} durağından`}):null,...legLines(d)]:
      [how(d)||st?el('p',{className:'leg'},icon(d.nasil||'metro'),el('span',{},how(d)?el('b',{textContent:how(d)}):null,st?el('small',{},`En yakın metro ${st.s[1]} (`,el('span',{lang:'ru',textContent:st.s[0]}),`), ${st.far}`):null)):null];
    out.push(el('section',{className:'card next',ariaLabel:'Sıradaki durak'},
      s?.img?el('button',{className:'shotbtn',ariaLabel:`${d.ad}: fotoğraf ve bilgi`,onclick:info},el('img',{src:'d/'+s.img,alt:'',onerror:e=>e.target.parentNode.remove()})):null,
      el('p',{className:'when'},el('span',{textContent:['Sıradaki durak',d.saat].filter(Boolean).join(', ')}),clock),
      el('h2',{textContent:d.ad}),d.ru?el('p',{className:'ru',lang:'ru',textContent:d.ru}):null,
      d.sure||d.istege?el('p',{className:'soft',textContent:[d.istege?'İsteğe bağlı':'',d.sure].filter(Boolean).join(', ')}):null,
      way.some(Boolean)?el('div',{className:'legs'},...way):null,acts.length?el('div',{className:'acts'},...acts):null,
      d.not?el('p',{className:'note',textContent:d.not}):null,d.bilet?el('p',{className:'note'},el('b',{textContent:'Bilet: '}),d.bilet):null,
      preview?el('button',{className:'go',textContent:'Sıradaki durağı göster',onclick:()=>{V.step=c.n+1;render();scrollTo(0,0)}}):buttons(d,()=>{V.undo={id:d.id,k:marks()[d.id]};render();scrollTo(0,0)})));
    if(d.yol.some(l=>l.adim.length))out.push(foldBox('Adım adım yol tarifi',how(d),wayText(d,from),wayNote()));
    if(c.later>=0){const x=stops[c.later];out.push(el('div',{className:'undo'},el('span',{className:'grow',textContent:`Saate göre sırada ${x.ad} var.`}),el('button',{textContent:'Buna geç',onclick:()=>jump(x.id)})))}
  }else out.push(el('div',{className:'card'},el('h2',{textContent:c.left.length?'Sırada durak kalmadı':'Bugünkü plan bitti'}),el('p',{className:'soft',textContent:c.left.length?'Gezmediğin yerler aşağıda duruyor.':'Günün bütün durakları tamam.'}),
    preview?el('button',{className:'go',textContent:'Baştan göster',onclick:()=>{V.step=0;render();scrollTo(0,0)}}):null));
  const rest=stops.slice(c.n+1).filter(x=>!m[x.id]),tickets=rest.filter(x=>x.bilet);
  if(g.not||tickets.length)out.push(el('h2',{textContent:'Günün notları'}),el('div',{className:'card notes'},g.not?el('p',{textContent:g.not}):null,
    ...tickets.map(x=>el('p',{},el('b',{textContent:`${x.saat?x.saat+' ':''}${x.ad}: `}),x.bilet))));
  if(rest.length){
    const [x,...more]=rest.slice(0,3);
    out.push(el('h2',{textContent:'Ondan sonra'}),el('div',{className:'trip'},...stopRow(x,no[x.id]),x.not?el('p',{className:'aside',textContent:x.not}):null,...more.flatMap(y=>stopRow(y,no[y.id]))));
  }
  if(c.left.length)out.push(foldBox('Geride kalanlar',`${c.left.length} yer`,...c.left.map(x=>item({lead:byId[x.yer]?.img?thumb(byId[x.yer]):'yer',title:x.ad,sub:m[x.id]==='sonra'?'Sonraya bıraktın':`${x.saat}, işaretlenmedi`,
    end:el('button',{className:'end',textContent:'Şimdi git',ariaLabel:`${x.ad}: şimdi git`,onclick:()=>jump(x.id)})}))));
  const then=after(g.tarih);if(!rest.length&&then&&!preview)out.push(dayCard(then,'Sıradaki gün'));
  if(stops.some(where))out.push(el('button',{className:'alt gap',onclick:()=>{V.src='gun';V.day=gi;V.area='';V.sel=V.leg=null;go('harita')}},icon('harita'),preview?'Bu günü haritada göster':'Bugünü haritada göster'));
  return out;
}
// true when the day or the stop the clock points to has changed since the screen was drawn
export const stale=(P,V,marks,date)=>{
  const g=P.gunler.find(x=>x.tarih===date);if(!g)return !V.key?.startsWith(date);
  let pin=null;try{const x=JSON.parse(localStorage.getItem(PIN));if(x?.t===date)pin=x.id}catch{}
  const d=new Date(),c=choose(g.duraklar,marks,d.getHours()*60+d.getMinutes(),pin);return V.key!==date+(g.duraklar[c.n]?.id||'');
};
