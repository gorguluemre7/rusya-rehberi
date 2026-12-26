// The personal day plan and the street map screen. The plan comes from a file the person picks and stays in this phone's storage.
import {packState,packDownload,packDelete,mount,AREA,areaOf} from './harita.js';
import {km,dkm} from './metro.js';
import {el,icon,group,item,thumb,act,foldBox} from './ui.js';
import {todayView,stale} from './bugun.js';
const PLAN='rehber-plan',MARK='rehber-durum',SEEN='rehber-gezilen',KEEP=['rehber-adresler','rehber-kur'];
export const STATES={gezdim:['tamam','Gezdim','✓'],disaridan:['gor','Dışarıdan gördüm','◐'],atladim:['kapat','Atladım','✕'],sonra:['sonra','Sonra','↷']};
const KIND={gezi:'Ziyaret',mola:'Mola',ulasim:'Ulaşım',bilgi:'Hazırlık'},HOW={yuru:'Yürüyüş',metro:'Metro',otobus:'Otobüs',tren:'Tren',arac:'Araç'};
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},write=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const str=(v,n=600)=>typeof v==='string'?v.slice(0,n):'';

// ways to a stop, worked out beforehand on real streets (src/rota.py): walk legs with turns, rides as plain connections
const LEG=['yuru','ic','metro','otobus'],isPt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const duo=v=>Array.isArray(v)?v.slice(0,2).map(x=>str(x,120)):null,num=v=>Number.isFinite(v)&&v>=0?Math.round(v):0;
const legs=v=>Array.isArray(v)?v.slice(0,8).filter(l=>l&&LEG.includes(l.tur)&&Array.isArray(l.cizgi)&&l.cizgi.length&&l.cizgi.every(isPt)).map(l=>({tur:l.tur,cizgi:l.cizgi.slice(0,500),m:num(l.m),dk:num(l.dk),hedef:duo(l.hedef),binis:duo(l.binis),inis:duo(l.inis),hat:Array.isArray(l.hat)?l.hat.map(x=>str(String(x),6)).slice(0,6):[],
  adim:Array.isArray(l.adim)?l.adim.slice(0,60).filter(a=>a&&isPt(a.k)).map(a=>({t:str(a.t,60),m:num(a.m),k:a.k,s:str(a.s,120),i:str(a.i,120),c:str(a.c,40),y:str(a.y,20)})):[]})):[];
const NEAR=30,PACE=75; // metres that need no directions; metres a minute at an easy pace
const mt=m=>m<1000?`${Math.max(10,Math.round(m/10)*10)} m`:`${(m/1000).toFixed(1).replace('.',',')} km`,mins=m=>`yaklaşık ${Math.max(1,Math.round(m/PACE))} dk`;
const CYR={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'j',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ç',ш:'ş',щ:'şç',ъ:'',ы:'ı',ь:'',э:'e',ю:'yu',я:'ya'};
const latin=s=>/[а-яё]/i.test(s)?s.replace(/[а-яё]/gi,c=>{const l=CYR[c.toLowerCase()],up=c!==c.toLowerCase();return up?l.charAt(0).toLocaleUpperCase('tr')+l.slice(1):l}):'';
const walked=y=>y.filter(l=>l.tur==='yuru').reduce((a,l)=>a+l.m,0);

// keep only known fields, so a wrong or damaged file cannot break the app
function clean(j,byId){
  if(!j||j.format!=='rusya-rehberi-plan'||!Array.isArray(j.gunler)||!j.gunler.length)throw Error('Bu dosya bir Rusya Rehberi planı değil.');
  const ids=new Set(),gunler=j.gunler.map((g,i)=>{
    if(!/^\d{4}-\d\d-\d\d$/.test(g.tarih)||!Array.isArray(g.duraklar))throw Error(`Plandaki ${i+1}. gün okunamadı.`);
    return {tarih:g.tarih,ad:str(g.ad,80),not:str(g.not,900),duraklar:g.duraklar.map((d,n)=>{
      const id=str(d.id,60);if(!id||ids.has(id)||!str(d.ad))throw Error(`${i+1}. günün ${n+1}. durağı okunamadı.`);ids.add(id);
      const k=Array.isArray(d.konum)&&d.konum.length===2&&d.konum.every(Number.isFinite)?d.konum:null;
      return {id,ad:str(d.ad,120),ru:str(d.ru,160),saat:str(d.saat,20),tur:KIND[d.tur]?d.tur:'gezi',istege:!!d.istege,yer:byId[d.yer]?d.yer:'',konum:k,sehir:AREA[d.sehir]?d.sehir:'',sure:str(d.sure,40),bilet:str(d.bilet,300),nasil:HOW[d.nasil]?d.nasil:'',yol:legs(d.yol),not:str(d.not),alt:Array.isArray(d.alt)?d.alt.map(x=>str(x,120)).filter(Boolean).slice(0,12):[]};
    })}});
  return {format:j.format,v:1,ad:str(j.ad,80)||'Gezi planı',gunler};
}
export function make({byId,places,H,go,render,getPos,state,photo,story,credit,listen}){
  let P=read(PLAN,null);
  try{if(P)P=clean(P,byId)}catch{P=null}
  const marks=()=>read(MARK,{}),seen=()=>read(SEEN,{});
  const setMark=(id,v)=>{const m=marks();if(m[id]===v)delete m[id];else m[id]=v;write(MARK,m)};
  const where=d=>{const s=byId[d.yer];return d.konum?{lat:d.konum[0],lon:d.konum[1]}:s?{lat:s.lat,lon:s.lon}:null};
  const areaS=d=>{const w=where(d),s=byId[d.yer];return w?areaOf(d.sehir||s?.city||(w.lat>58?'P':'M'),w.lat,w.lon):''};
  const day=t=>new Date(t+'T12:00').toLocaleDateString('tr-TR',{day:'numeric',month:'long',weekday:'long'});
  const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
  const V={mode:null,day:null,area:'M',filter:'hepsi',src:'yerler',sel:null,leg:null};
  const pickDay=()=>{if(!P)return 0;if(V.day==null||V.day>=P.gunler.length){const i=P.gunler.findIndex(g=>g.tarih===today());V.day=i<0?0:i}return V.day};
  const find=id=>{for(const [i,g] of (P?.gunler||[]).entries()){const n=g.duraklar.findIndex(d=>d.id===id);if(n>=0)return{g,i,n,d:g.duraklar[n]}}return null};
  // optional stops, breaks and travel do not count towards progress
  const main=g=>g.duraklar.filter(d=>d.tur==='gezi'&&!d.istege);
  const count=g=>{const m=marks(),a=main(g);return[a.filter(d=>['gezdim','disaridan'].includes(m[d.id])).length,a.length]};
  const how=d=>{const w=walked(d.yol),ride=d.yol.some(l=>l.tur==='metro'||l.tur==='otobus');
    if(!d.yol.length)return d.nasil?HOW[d.nasil]:'';if(!ride&&w<NEAR&&!d.yol.some(l=>l.tur==='ic'))return 'Hemen yanında';
    return [ride?HOW[d.nasil]:'',w?`${ride?'toplam ':''}${mt(w)} yürüyüş${ride?'':', '+mins(w)}`:d.yol[0].tur==='ic'?'Kremlin içinde yürüyüş':''].filter(Boolean).join(', ')};
  // the stop a route starts from: the nearest earlier one with a place on the map
  const before=(g,n)=>{for(let i=n-1;i>=0;i--)if(where(g.duraklar[i]))return g.duraklar[i];return null};
  // the numbered circle of a stop, or its mark once the person has set one
  const dot=(d,no)=>{const k=marks()[d.id],s=STATES[k];if(!s)return el('span',{className:'mark'+(no?d.istege?' opt':'':' dot'),textContent:no||''});
    const e=el('span',{className:'mark '+k,title:s[1]},icon(s[0]));e.setAttribute('role','img');e.setAttribute('aria-label',s[1]);return e};

  function readFile(f,say){
    f.text().then(t=>{
      const j=JSON.parse(t),backup=j?.format==='rusya-rehberi-yedek';
      const p=backup?(j.plan?clean(j.plan,byId):null):clean(j,byId);
      if(backup){
        const okv=o=>o&&typeof o==='object'&&!Array.isArray(o)?o:{};
        const m=Object.fromEntries(Object.entries(okv(j.durum)).filter(([,v])=>STATES[v])),s=Object.fromEntries(Object.entries(okv(j.gezilen)).filter(([k])=>byId[k]).map(([k])=>[k,1]));
        const a=Array.isArray(j.adresler)?j.adresler.filter(x=>x&&typeof x.a==='string').map(x=>({n:str(x.n,120)||'Adres',a:str(x.a,600)})):[];
        if(p)write(PLAN,p);write(MARK,m);write(SEEN,s);write(KEEP[0],a);if(typeof j.kur==='string')write(KEEP[1],str(j.kur,20));
      }else write(PLAN,p);
      if(p){P=p;V.day=V.mode=V.undo=null;V.step=0}
      say(backup?'Yedek geri yüklendi.':`Plan yüklendi: ${p.gunler.length} gün. İşaretlerin korundu.`,true);
    }).catch(e=>say(e instanceof SyntaxError?'Dosya okunamadı. Doğru dosyayı seçtiğinden emin ol.':e.name==='QuotaExceededError'?'Telefonda yer kalmadığı için kaydedilemedi.':e.message,false));
  }
  const chooser=(label,cls,msg)=>{
    const i=el('input',{type:'file',accept:'.json,application/json',hidden:true}),b=cls==='item'?item({lead:'indir',title:label,sub:'Yedek dosyasını seç',onclick:()=>i.click()}):el('button',{className:cls,textContent:label,onclick:()=>i.click()});
    i.onchange=()=>{const f=i.files[0];i.value='';if(f)readFile(f,(t,ok)=>{V.msg=t;if(ok)render();else msg.textContent=t})};
    return el('div',{},b,i);
  };
  const takeMsg=()=>{const t=V.msg;V.msg='';return t||''};

  const RIDE={yuru:'yuru',metro:'metro',otobus:'otobus',tren:'tren',arac:'arac'};
  function stopRow(d,no){
    const s=byId[d.yer],w=how(d);
    return [w?el('div',{className:'way-in'},icon(RIDE[d.nasil]||'yuru'),el('span',{textContent:w})):null,
      el('button',{className:'stop'+(d.tur!=='gezi'?' quiet':''),onclick:()=>go('durak/'+d.id)},el('time',{textContent:d.saat}),dot(d,no),
        el('span',{},el('b',{textContent:d.ad}),d.ru?el('small',{lang:'ru',textContent:d.ru}):null,el('small',{textContent:[d.istege?'İsteğe bağlı':'',d.sure].filter(Boolean).join(', ')})),
        s?.img?thumb(s):null)];
  }
  // one line for each part of the way to a stop
  const legLines=d=>d.yol.map(l=>{
    const [ic,b,s]=l.tur==='metro'?['metro',`Metro: ${l.binis?.[1]||''} – ${l.inis?.[1]||''}`,el('small',{},ruTag(`${l.binis?.[0]||''} – ${l.inis?.[0]||''}`),`, hat ${l.hat.join(' ve ')}${l.dk?`, yaklaşık ${l.dk} dk`:''}`)]:
      l.tur==='otobus'?['otobus','Otobüs',null]:l.tur==='ic'?['yuru','Kremlin içinde yürüyüş',null]:
      ['yuru',l.m<NEAR?'Hemen yanında':`${mt(l.m)} yürüyüş, ${mins(l.m)}`,l.hedef?.[1]?el('small',{textContent:`${l.hedef[1]} yönüne`}):null];
    return el('p',{className:'leg'},icon(ic),el('span',{},el('b',{textContent:b}),s))});
  const toMap=(d,i,leg)=>{V.src='gun';V.day=i;V.area=areaS(d);V.sel=leg?null:d.id;V.leg=leg?d.id:null;V.filter='hepsi';go('harita')};
  const onToday=()=>!!P&&(V.mode??(P.gunler.some(g=>g.tarih===today())?'bugun':'gunler'))==='bugun';
  // coming back to the app: move on only then, never under the person's finger
  document.addEventListener('visibilitychange',()=>{if(document.hidden||location.hash!=='#plan'||!onToday())return;if(stale(P,V,marks(),today()))render();else V.tick?.()});
  setInterval(()=>{if(!document.hidden&&location.hash==='#plan')V.tick?.()},30000);
  const total=g=>g.duraklar.reduce((a,d)=>a+walked(d.yol),0);
  const number=g=>{let n=0;const o={};for(const d of g.duraklar)if(where(d))o[d.id]=++n;return o};
  function planView(){
    const msg=el('p',{className:'soft',role:'status',textContent:takeMsg()});
    if(!P)return ['Plan',[el('div',{className:'card'},el('h2',{textContent:'Gezi planını yükle'}),el('p',{className:'soft',textContent:'Plan dosyanı bir kez seç. Yalnızca bu telefona kaydedilir, siteye ya da internete gönderilmez.'}),chooser('Plan yükle','go',msg),msg)]];
    const seg=el('div',{className:'seg',role:'group',ariaLabel:'Görünüm'},...[['bugun','Bugün'],['gunler','Bütün günler']].map(([k,t])=>{const c=el('button',{textContent:t,onclick:()=>{V.mode=k;if(k==='gunler')V.day=null;render();scrollTo(0,0)}});c.setAttribute('aria-pressed',(k==='bugun')===onToday());return c}));
    if(onToday())return ['Plan',[seg,...todayView(P,{byId,marks,setMark,today,day,count,number,where,areaS,before,how,legLines,stopRow,wayText,wayNote,buttons,toMap,go,render,V,STATES})]];
    const i=pickDay(),g=P.gunler[i],[a,b]=count(g),no=number(g),w=total(g),all=P.gunler.reduce((s,x)=>{const c=count(x);return[s[0]+c[0],s[1]+c[1]]},[0,0]);
    const chips=el('div',{className:'days',role:'group',ariaLabel:'Gün'},...P.gunler.map((x,k)=>{const c=el('button',{onclick:()=>{V.day=k;render()}},el('b',{textContent:+x.tarih.slice(8)}),el('small',{textContent:new Date(x.tarih+'T12:00').toLocaleDateString('tr-TR',{weekday:'short'})}));c.setAttribute('aria-pressed',k===i);return c}));
    requestAnimationFrame(()=>{const c=chips.children[i];if(c)chips.scrollLeft=c.offsetLeft-chips.clientWidth/2+c.clientWidth/2});
    return ['Plan',[seg,chips,el('div',{className:'day'},el('h2',{textContent:day(g.tarih)}),el('p',{textContent:g.ad})),
      el('div',{className:'prog'},el('progress',{max:b||1,value:a,ariaLabel:'Bugünkü ilerleme'}),el('div',{},el('span',{textContent:`${a}/${b} yer gezildi`}),el('span',{textContent:`Gezi boyunca ${all[0]}/${all[1]}`}))),
      g.duraklar.some(where)?el('button',{className:'alt',onclick:()=>{V.src='gun';V.area='';V.sel=V.leg=null;go('harita')}},icon('harita'),'Bu günü haritada göster'):null,
      g.not?el('p',{className:'note',textContent:g.not}):null,el('div',{className:'trip'},...g.duraklar.flatMap(d=>stopRow(d,no[d.id]))),
      el('p',{className:'foot',textContent:(w?`Duraklar arasında toplam ${mt(w)} yürüyüş var, isteğe bağlı duraklar dahil. Otelden ilk durağa giden yol ve içeride gezilen mesafe sayılmaz. `:'')+'İsteğe bağlı duraklar, molalar ve ulaşım ilerlemeye katılmaz.'}),msg,chooser('Yeni plan dosyası yükle','text',msg)]];
  }
  const yandex=w=>`https://yandex.com/maps/?pt=${w.lon},${w.lat}&z=17&l=map`;
  const links=(w,name)=>el('section',{},el('h2',{textContent:'İnternet varsa'}),el('div',{className:'two'},...[['Yandex',yandex(w)],['Google',`https://www.google.com/maps/search/?api=1&query=${w.lat},${w.lon}`]].map(([t,h])=>{const a=el('a',{className:'alt',href:h,target:'_blank',rel:'noopener',ariaLabel:`${name}: ${t} haritasında aç`},icon('disari'),t+' harita');return a})));
  const buttons=(d,after)=>{const id=d.id,set=d.tur==='gezi'?Object.entries(STATES):[['gezdim',['tamam','Tamam']],['atladim',STATES.atladim]];const box=el('div',{className:'states',role:'group',ariaLabel:'Durum'});const fill=()=>box.replaceChildren(...set.map(([k,[i,t]])=>{const b=el('button',{className:k,onclick:()=>{setMark(id,k);fill();after?.()}},icon(i),t);b.setAttribute('aria-pressed',marks()[id]===k);return b}));fill();return box};
  function nextLine(g,n){
    const d=g.duraklar[n],x=g.duraklar[n+1];if(!x)return null;const a=where(d),b=where(x),s=byId[x.yer];
    return el('section',{},el('h2',{textContent:'Sıradaki durak'}),group(item({lead:s?.img?thumb(s):'yer',title:(x.saat?x.saat+'  ':'')+x.ad,onclick:()=>go('durak/'+x.id),
      sub:x.yol.length?how(x):[x.nasil?HOW[x.nasil]:'',a&&b?`kuş uçuşu ${dkm(km(a.lat,a.lon,b.lat,b.lon))}`:''].filter(Boolean).join(', ')})));
  }
  const ruTag=t=>el('span',{lang:'ru',textContent:t}),named=([ru,tr])=>ru?el('b',{},tr+' (',ruTag(ru),')'):el('b',{textContent:tr});
  // directions to a stop; no: running number shared with the corner marks on the map, onStep: centre the map on a corner
  function wayText(d,from,onStep){
    let no=0;const box=el('div',{className:'way'},from?el('p',{className:'soft',textContent:`Başlangıç: ${from.ad}`}):null);
    d.yol.forEach((l,n)=>{const last=n===d.yol.length-1,to=l.hedef||(last?null:d.yol[n+1].binis);
      if(l.tur==='metro')box.append(el('p',{className:'ride'},el('b',{textContent:'Metro: '}),named(l.binis||['','']),' istasyonundan bin, ',named(l.inis||['','']),' istasyonunda in.',el('small',{textContent:`${l.hat.length>1?`Hat ${l.hat[0]}, sonra aktarmayla ${l.hat.slice(1).join(', ')}`:`Hat ${l.hat[0]||''}`}. Yolda ${l.dk?`yaklaşık ${l.dk} dk`:'geçen süre bilinmiyor'}. Ayrıntılı yol için Metro ekranını kullan.`})));
      else if(l.tur==='otobus')box.append(el('p',{className:'ride'},el('b',{textContent:'Otobüsle gidilir. '}),'Haritadaki kesikli çizgi otobüsün gerçek yolu değildir. Hat numarası için durağın notuna bak.'));
      else if(l.tur==='ic')box.append(el('p',{className:'ride'},el('b',{textContent:'Kremlin içinde: '}),to?.[1]?named(to):'',` yönüne, kuş uçuşu ${mt(km(...l.cizgi[0],...l.cizgi.at(-1))*1000)}. Açık yollar güvenliğe göre değişir, içerideki tabelaları izle.`));
      else{
        box.append(el('p',{className:'ride'},el('b',{textContent:l.m<NEAR?'Hemen yanında':`${mt(l.m)} yürüyüş, ${mins(l.m)}`}),to?.[1]?el('span',{},', ',named(to),' yönüne'):null));
        if(l.m>=NEAR)box.append(el('ol',{className:'turns'},...l.adim.map((a,i)=>{const k=++no,lt=latin(a.s),li=latin(a.i);
          return el('li',{},el('span',{className:'turn',textContent:k}),el(onStep?'button':'div',{className:'tbody',onclick:onStep?()=>onStep(a.k):null},el('b',{textContent:`${a.t}, ${mt(a.m)} yürü`}),
            a.s?el('small',{},ruTag(a.s),lt?` (${lt})`:''):null,
            a.i?el('small',{className:'mk'},`${i?'Dönüşte':'Başlarken'} ${a.y||'yanında'}: `,ruTag(a.i),li?` (${li})`:'',a.c?`, ${a.c}`:''):null))})));
      }});
    if(d.yol.at(-1).tur!=='ic')box.append(el('p',{},el('b',{textContent:'Varış: '}),d.ad));
    return box;
  }
  const wayNote=()=>el('p',{className:'foot',textContent:'Rota sokak verisinden önceden hesaplandı. Kapalı geçit, çalışma ya da kar görürsen haritadaki sokakları izle. Tanınacak yerler harita verisinden alındı, dükkânlar değişmiş olabilir.'});
  function stopView(id){
    const f=find(id);if(!f)return planView();const {g,i,n,d}=f,w=where(d),s=byId[d.yer];V.day=i;
    const from=before(g,n),show=leg=>toMap(d,i,leg);
    const acts=[d.yol.length?act('yuru','Yol tarifi',()=>show(true),'main'):null,w?act('yer','Haritada',()=>show(false),d.yol.length?'':'main'):null,s?listen(s):null].filter(Boolean);
    return [d.ad,[photo(s),el('h1',{className:'lt',textContent:d.ad}),d.ru?el('p',{className:'ru',lang:'ru',textContent:d.ru}):null,
      el('p',{className:'meta',textContent:[day(g.tarih),d.saat,d.sure,d.tur!=='gezi'?KIND[d.tur]:'',d.istege?'isteğe bağlı':''].filter(Boolean).join(', ')}),
      acts.length?el('div',{className:'acts'},...acts):null,buttons(d),
      d.not?el('p',{className:'note',textContent:d.not}):null,d.bilet?el('div',{className:'card'},el('h2',{textContent:'Bilet'}),el('p',{textContent:d.bilet})):null,
      d.alt.length?foldBox('İçeride görülecekler',`${d.alt.length} başlık`,el('ul',{},...d.alt.map(t=>el('li',{textContent:t})))):null,
      d.yol.length?foldBox('Buraya nasıl gidilir',how(d),wayText(d,from),wayNote()):null,
      ...(s?story(s):[]),
      w?null:el('p',{className:'soft',textContent:'Bu durağın doğrulanmış konumu yok, bu yüzden haritada görünmez.'}),
      nextLine(g,n),w?links(w,d.ad):null,s?credit(s):null]];
  }

  const done=s=>{const m=marks();return !!seen()[s.id]||(P?.gunler||[]).some(x=>x.duraklar.some(d=>d.yer===s.id&&['gezdim','disaridan'].includes(m[d.id])))};
  let live=null;
  const leave=()=>{live?.kill();live=null};
  function mapView(){
    const useDay=!!P&&V.src==='gun',g=useDay?P.gunler[pickDay()]:null,no=g?number(g):{};
    const m=marks();
    let items=useDay?g.duraklar.filter(where).map(d=>({key:d.id,area:areaS(d),...where(d),label:no[d.id],title:d.ad,st:m[d.id],opt:d.istege,d})):
      places.map(s=>({key:s.id,area:areaOf(s.city,s.lat,s.lon),lat:s.lat,lon:s.lon,label:done(s)?STATES.gezdim[2]:'',title:s.tr,st:done(s)?'gezdim':'',s}));
    const areas=['M','P','S'].filter(a=>!useDay||items.some(x=>x.area===a));if(!areas.length)areas.push('M');
    if(!areas.includes(V.area))V.area=items[0]&&useDay?items[0].area:'M';
    const inArea=items.filter(x=>x.area===V.area),ok={hepsi:()=>true,kalan:x=>!['gezdim','disaridan','atladim'].includes(x.st),gezilen:x=>['gezdim','disaridan'].includes(x.st),istege:x=>x.opt}[V.filter]||(()=>true),shown=inArea.filter(ok);
    // way being read: its legs stand out, its corners are numbered
    const way=useDay?inArea.find(x=>x.key===V.leg&&x.d.yol.length)?.d:null;
    const openWay=id=>{V.leg=id;V.sel=null;render()};
    const press=(b,on)=>{b.setAttribute('aria-pressed',on);return b};
    const src=P?el('select',{ariaLabel:'Haritada gösterilecekler',onchange:e=>{const v=e.target.value;if(v==='yerler')V.src='yerler';else{V.src='gun';V.day=+v}V.sel=V.leg=null;V.area=v==='yerler'?V.area:'';render()}},el('option',{value:'yerler',textContent:'Bütün yerler'}),...P.gunler.map((x,k)=>el('option',{value:k,textContent:`${day(x.tarih)}${x.ad?': '+x.ad:''}`}))):null;
    if(src)src.value=useDay?String(V.day):'yerler';
    const filt=el('select',{ariaLabel:'Süz',onchange:e=>{V.filter=e.target.value;V.sel=V.leg=null;render()}},...[['hepsi','Hepsi'],['kalan','Kalan'],['gezilen','Gezilen'],...(useDay?[['istege','İsteğe bağlı']]:[])].map(([v,t])=>el('option',{value:v,textContent:t})));
    if(!useDay&&V.filter==='istege')V.filter='hepsi';filt.value=V.filter;
    const box=el('div',{className:'smap'}),info=el('div',{className:'toast',role:'status',hidden:true}),sheet=el('div',{className:'sheet',hidden:true});
    let tapping=false,quiet;
    const setPos=(p,manual)=>{state.pos={...p,manual};live?.setPos(state.pos);live?.to(p.lat,p.lon)};
    const hush=()=>{clearTimeout(quiet);info.hidden=true};
    const say=(t,label,fn,stay)=>{clearTimeout(quiet);info.hidden=false;info.replaceChildren(el('span',{className:'grow',textContent:t}),...(label?[el('button',{textContent:label,onclick:fn})]:[]));if(!stay)quiet=setTimeout(hush,9000)};
    const closeSheet=()=>{V.sel=null;sheet.hidden=true;mark(null);if(V.leg)openWay(null)};
    const openSheet=(...k)=>{hush();sheet.replaceChildren(...k.filter(Boolean));sheet.hidden=false;sheet.scrollTop=0};
    const head=(pic,title,...sub)=>el('div',{className:'head'},pic,el('div',{className:'grow'},el('h2',{textContent:title}),...sub),el('button',{className:'x',ariaLabel:'Kapat',onclick:closeSheet},icon('kapat')));
    const mark=x=>{for(const q of shown)q.e?.classList.toggle('on',q===x)};
    const tapMode=()=>{if(!sheet.hidden){sheet.hidden=true;V.sel=null;mark(null)}tapping=true;say('Haritada bulunduğun yere dokun.','Vazgeç',()=>{tapping=false;hush()},true)};
    const gps=async()=>{if(!sheet.hidden&&!V.leg)closeSheet();say('Konum alınıyor.',null,null,true);try{const p=await getPos(),c={M:[55.75,37.62],P:[59.94,30.32],S:[59.716,30.4]}[V.area],far=km(p.lat,p.lon,...c);
      if(far>40){state.pos=null;live?.setPos(null);say('Telefon seni bu şehirde göstermiyor. GPS şaşmış olabilir.','Elle seç',tapMode)}else{setPos(p,false);say('Konumun yanlış mı görünüyor?','Elle seç',tapMode)}}catch{say('Konum alınamadı.','Elle seç',tapMode)}};
    const face=x=>{const st=useDay?marks()[x.key]:x.st;x.st=st;if(x.e){x.e.className=`pin ${st||''}${x.opt?' opt':''}${useDay?'':' small'}${V.sel===x.key?' on':''}`;x.e.textContent=st&&useDay?STATES[st][2]:x.label}};
    const showCard=x=>{V.sel=x.key;mark(x);const d=x.d,s=x.s||byId[d?.yer];
      openSheet(head(s?.img?thumb(s):null,(d&&no[d.id]?no[d.id]+'. ':'')+x.title,el('small',{lang:'ru',textContent:d?.ru||s?.ru||''}),d?el('small',{textContent:[d.saat,d.sure,d.istege?'isteğe bağlı':''].filter(Boolean).join(', ')}):null),
        s&&!d?el('p',{className:'clamp',textContent:s.text[0]}):null,d?buttons(d,()=>V.filter==='hepsi'?face(x):render()):null,
        el('div',{className:'acts'},d?.yol.length?act('yuru','Yol tarifi',()=>openWay(d.id),'main'):null,act('bilgi',s?'Fotoğraf ve bilgi':'Bilgi',()=>go(d?'durak/'+d.id:'yer/'+s.id),d?.yol.length?'':'main'),act('disari','Yandex',()=>window.open(yandex(x),'_blank','noopener'))));
      live?.to(x.lat,x.lon)};
    // the day's ways in visiting order; stops without a worked-out way get the old straight dashed link
    const lines=[];if(useDay&&V.filter==='hepsi')inArea.forEach((x,i)=>{
      const dim=way&&way!==x.d,pick=()=>openWay(x.d.id);
      if(x.d.yol.length)for(const l of x.d.yol)lines.push({pts:l.cizgi,walk:l.tur==='yuru',dim,label:l.tur==='yuru'&&l.m>=NEAR&&!dim?mt(l.m):'',pick});
      else if(i)lines.push({pts:[[inArea[i-1].lat,inArea[i-1].lon],[x.lat,x.lon]],dim});
    });
    const corners=way?way.yol.flatMap(l=>l.tur==='yuru'&&l.m>=NEAR?l.adim.map(a=>a.k):[]).map(([lat,lon],i)=>({lat,lon,label:i+1})):[],focus=way?way.yol.flatMap(l=>l.cizgi):null;
    if(way)openSheet(head(null,way.ad,el('small',{textContent:how(way)})),wayText(way,before(g,g.duraklar.indexOf(way)),k=>live?.to(...k,17)),wayNote(),el('button',{className:'alt',textContent:'Fotoğraf ve bilgi',onclick:()=>go('durak/'+way.id)}));
    const over=el('div',{className:'over'},el('div',{className:'picks'},src,filt),areas.length<2?null:el('div',{className:'seg',role:'group',ariaLabel:'Bölge'},...areas.map(a=>press(el('button',{textContent:AREA[a],onclick:()=>{V.area=a;V.sel=V.leg=null;render()}}),a===V.area))));
    // what the floating parts cover, so that the map centres on what is left to see
    const inset=()=>({top:over.offsetHeight,bottom:sheet.hidden?0:sheet.offsetHeight});
    const start=()=>mount(box,{H,area:V.area,lines,turns:corners,focus,pos:state.pos,inset,pins:shown.map(x=>({lat:x.lat,lon:x.lon,title:x.title,face:e=>{x.e=e;face(x)},pick:()=>showCard(x)})),
      onTap:(lat,lon)=>{if(!tapping){if(!way&&!sheet.hidden)closeSheet();return}tapping=false;setPos({lat,lon},true);say('Yerin seçildi. Uzaklıklar buna göre hesaplanır.')}})
      .then(x=>{if(!x)return;if(!box.isConnected){x.kill();return}leave();live=x;const s=shown.find(q=>q.key===V.sel);if(s)showCard(s)}).catch(e=>{console.error(e);say('Harita açılamadı. Uygulamayı kapatıp yeniden aç.',null,null,true)});
    packState(H).then(o=>{const a=o[V.area];if(!a.ready&&!V.sel&&!V.leg)openSheet(head(null,`${AREA[V.area]} haritası`),packLine(V.area,a,()=>render(),true))});
    const legend=lines.some(l=>l.walk)?'Düz çizgi yürüyüş yoludur. Tarif için üstündeki mesafeye dokun. Kesikli çizgi metro, otobüs veya tarif edilmeyen bölümdür.':lines.length?'Kesikli çizgi yalnız ziyaret sırasıdır, yürüyüş yolu değildir.':'';
    if(!shown.length)say('Bu süzgece uyan yer yok.',null,null,true);
    const tool=(ic,label,onclick)=>el('button',{ariaLabel:label,onclick},icon(ic));
    queueMicrotask(()=>setTimeout(start));
    return ['Harita',[el('div',{className:'screen'},box,over,el('div',{className:'tools'},legend?el('div',{className:'pad'},tool('bilgi','Çizgiler ne anlatıyor',()=>say(legend))):null,
      el('div',{className:'pad'},tool('konum','Konumum',gps),tool('sigdir','Hepsini sığdır',()=>live?.fit())),el('div',{className:'pad'},tool('arti','Yakınlaştır',()=>live?.zoom(1)),tool('eksi','Uzaklaştır',()=>live?.zoom(-1)))),info,sheet)]];
  }
  const mb=n=>Math.max(1,Math.round(n/1e6));
  // one city map: its state, and a button that downloads or deletes it. big: on the map screen, where the download is the only thing to do
  function packLine(k,s,done,big){
    const p=el('progress',{max:1,value:0,hidden:true}),t=el('small',{className:big?'soft':'',role:'status',textContent:s.ready?'Telefonda, internetsiz çalışır':s.part?`Eksik dosya var, yaklaşık ${mb(s.left)} MB kaldı.`:big?`Bu harita telefonda değil. Yaklaşık ${mb(s.left)} MB. Bir kez indir, sonra internet gerekmez.`:`Yaklaşık ${mb(s.left)} MB`});
    const b=el('button',{className:big?'go gap':'end',textContent:big?'Haritayı indir':'İndir',hidden:s.ready,ariaLabel:`${AREA[k]} haritasını indir`,onclick:async()=>{b.hidden=true;p.hidden=false;
      try{await packDownload(H,k,v=>{p.value=v;t.textContent=`İndiriliyor: %${Math.floor(v*100)}. Bu ekranı açık tut.`});done()}
      catch(e){b.hidden=false;b.textContent=big?'Kaldığı yerden devam et':'Devam et';t.textContent=e.name==='QuotaExceededError'?'Telefonda yeterli yer yok. Biraz yer açıp yeniden dene.':'İndirme tamamlanmadı. İnen parçalar korunur, bağlantını kontrol edip yeniden dene.'}}});
    if(big)return el('div',{},t,p,b);
    const del=s.ready?el('button',{className:'end',textContent:'Sil',ariaLabel:`${AREA[k]} haritasını sil`,onclick:async e=>{if(!e.target.dataset.ok){e.target.dataset.ok=1;e.target.textContent='Emin misin?';return}await packDelete(H,k);done()}}):null;
    return item({lead:'harita',title:el('span',{},el('b',{textContent:AREA[k]}),t,p),end:del||b});
  }
  function more(){
    const packs=group(),msg=el('p',{className:'soft',role:'status',textContent:takeMsg()});
    const fill=()=>packState(H).then(o=>packs.replaceChildren(...Object.keys(H).map(k=>packLine(k,o[k],fill))));fill();
    const save=async()=>{
      const j=JSON.stringify({format:'rusya-rehberi-yedek',v:1,plan:P,durum:marks(),gezilen:seen(),adresler:read(KEEP[0],[]),kur:read(KEEP[1],'')}),f=new File([j],'rusya-rehberi-yedek.json',{type:'application/json'});
      try{if(navigator.canShare?.({files:[f]}))await navigator.share({files:[f]});else{const u=URL.createObjectURL(f);el('a',{href:u,download:f.name}).click();setTimeout(()=>URL.revokeObjectURL(u),6e4)}msg.textContent='Yedek dosyası hazırlandı. İçinde planın ve adreslerin var, herkese açık bir yere koyma.'}
      catch(e){if(e.name!=='AbortError')msg.textContent='Yedek oluşturulamadı. Yeniden dene.'}};
    const link=(h,lead,title,sub)=>item({lead,title,sub,onclick:()=>go(h)});
    return ['Daha',[group(link('cumle','cumle','Cümleler','Rusçasını göster veya dinlet'),link('adres','yer','Adreslerim','Taksiciye göstermek için'),link('kur','kur','Kur çevirici','Rubleden liraya'),link('bilgi','telefon','Acil ve bilgi','112, temsilcilikler, notlar')),
      el('h2',{textContent:'Çevrimdışı haritalar'}),packs,el('h2',{textContent:'Yedek'}),group(item({lead:'yukle',title:'Yedek al',sub:'Plan, işaretler ve adresler',onclick:save}),chooser('Yedeği geri yükle','item',msg)),msg,
      el('p',{className:'foot',textContent:'İki telefon birbirini güncellemez. Geri yükleme bu telefondaki işaret ve adreslerin yerine geçer.'}),el('button',{className:'text',textContent:'Fotoğraf ve veri kaynakları',onclick:()=>go('kaynak')})]];
  }
  const placeActs=s=>{const b=act('tamam','Gezdim',()=>{const o=seen();if(o[s.id])delete o[s.id];else o[s.id]=1;write(SEEN,o);face()}),face=()=>b.setAttribute('aria-pressed',!!seen()[s.id]);face();
    return [act('yer','Haritada',()=>{V.src='yerler';V.filter='hepsi';V.area=areaOf(s.city,s.lat,s.lon);V.sel=s.id;V.leg=null;go('harita')},'main'),b]};
  const showPlace=s=>{V.src='yerler';V.filter='hepsi';V.area=areaOf(s.city,s.lat,s.lon);V.sel=s.id;V.leg=null;go('harita')};
  return {planView,stopView,mapView,more,placeActs,links,done,leave,showPlace};
}
