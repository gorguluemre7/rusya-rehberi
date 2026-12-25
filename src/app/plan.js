// The personal day plan and the street map screen. The plan comes from a file the person picks and stays in this phone's storage.
import {packState,packDownload,packDelete,mount,AREA,areaOf} from './harita.js';
import {km,dkm} from './metro.js';
const PLAN='rehber-plan',MARK='rehber-durum',SEEN='rehber-gezilen',KEEP=['rehber-adresler','rehber-kur'];
export const STATES={gezdim:['✓','Gezdim'],disaridan:['◐','Dışarıdan gördüm'],atladim:['✕','Atladım'],sonra:['↷','Sonra']};
const KIND={gezi:'Ziyaret',mola:'Mola',ulasim:'Ulaşım',bilgi:'Hazırlık'},HOW={yuru:'Yürüyüş',metro:'Metro',otobus:'Otobüs',tren:'Tren',arac:'Araç'};
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k.filter(x=>x!=null));return e};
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
export function make({byId,places,H,go,render,getPos,state,photo,story}){
  let P=read(PLAN,null);
  try{if(P)P=clean(P,byId)}catch{P=null}
  const marks=()=>read(MARK,{}),seen=()=>read(SEEN,{});
  const setMark=(id,v)=>{const m=marks();if(m[id]===v)delete m[id];else m[id]=v;write(MARK,m)};
  const where=d=>{const s=byId[d.yer];return d.konum?{lat:d.konum[0],lon:d.konum[1]}:s?{lat:s.lat,lon:s.lon}:null};
  const areaS=d=>{const w=where(d),s=byId[d.yer];return w?areaOf(d.sehir||s?.city||(w.lat>58?'P':'M'),w.lat,w.lon):''};
  const day=t=>new Date(t+'T12:00').toLocaleDateString('tr-TR',{day:'numeric',month:'long',weekday:'long'});
  const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
  const V={day:null,area:'M',filter:'hepsi',src:'yerler',sel:null,leg:null};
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
  const badge=id=>{const s=STATES[marks()[id]];return s?el('span',{className:'mark '+marks()[id],textContent:s[0],title:s[1],ariaLabel:s[1]}):null};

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
      if(p){P=p;V.day=null}
      say(backup?'Yedek geri yüklendi.':`Plan yüklendi: ${p.gunler.length} gün. İşaretlerin korundu.`,true);
    }).catch(e=>say(e instanceof SyntaxError?'Dosya okunamadı. Doğru dosyayı seçtiğinden emin ol.':e.name==='QuotaExceededError'?'Telefonda yer kalmadığı için kaydedilemedi.':e.message,false));
  }
  const chooser=(label,cls,msg)=>{
    const i=el('input',{type:'file',accept:'.json,application/json',hidden:true}),b=el('button',{className:cls,textContent:label,onclick:()=>i.click()});
    i.onchange=()=>{const f=i.files[0];i.value='';if(f)readFile(f,(t,ok)=>{V.msg=t;if(ok)render();else msg.textContent=t})};
    return el('div',{},b,i);
  };
  const takeMsg=()=>{const t=V.msg;V.msg='';return t||''};

  function stopRow(d,no){
    return el('button',{className:'row slim stop'+(d.istege?' opt':''),onclick:()=>go('durak/'+d.id)},
      el('span',{className:'no',textContent:no||'·'}),el('span',{className:'grow'},el('b',{textContent:(d.saat?d.saat+'  ':'')+d.ad}),d.ru?el('small',{lang:'ru',textContent:d.ru}):null,
        el('small',{textContent:[d.tur!=='gezi'?KIND[d.tur]:'',how(d),d.istege?'İsteğe bağlı':'',d.sure].filter(Boolean).join(', ')})),badge(d.id));
  }
  const total=g=>{const w=g.duraklar.reduce((a,d)=>a+walked(d.yol),0);return w?el('p',{className:'soft',textContent:`Duraklar arasında toplam ${mt(w)} yürüyüş var, isteğe bağlı duraklar dahil. Otelden ilk durağa giden yol ve içeride gezilen mesafe sayılmaz.`}):null};
  const number=g=>{let n=0;const o={};for(const d of g.duraklar)if(where(d))o[d.id]=++n;return o};
  function planView(){
    const msg=el('p',{className:'soft',role:'status',textContent:takeMsg()});
    if(!P)return ['Plan',[el('div',{className:'card'},el('h2',{textContent:'Gezi planını yükle'}),el('p',{textContent:'Plan dosyanı bir kez seç. Yalnızca bu telefona kaydedilir, siteye ya da internete gönderilmez.'}),chooser('Plan yükle','go',msg),msg)]];
    const i=pickDay(),g=P.gunler[i],[a,b]=count(g),no=number(g),all=P.gunler.reduce((s,x)=>{const c=count(x);return[s[0]+c[0],s[1]+c[1]]},[0,0]);
    const chips=el('div',{className:'days',role:'group',ariaLabel:'Gün'},...P.gunler.map((x,k)=>{const c=el('button',{onclick:()=>{V.day=k;render()}},el('b',{textContent:+x.tarih.slice(8)}),el('small',{textContent:new Date(x.tarih+'T12:00').toLocaleDateString('tr-TR',{weekday:'short'})}));c.setAttribute('aria-pressed',k===i);return c}));
    requestAnimationFrame(()=>{const c=chips.children[i];if(c)chips.scrollLeft=c.offsetLeft-chips.clientWidth/2+c.clientWidth/2});
    return ['Plan',[chips,el('h2',{textContent:day(g.tarih)}),g.ad?el('p',{textContent:g.ad}):null,
      el('div',{className:'prog'},el('progress',{max:b||1,value:a}),el('small',{textContent:`Bugün ${a}/${b}, gezi boyunca ${all[0]}/${all[1]}`})),
      el('button',{className:'alt',textContent:'Bu günü haritada göster',onclick:()=>{V.src='gun';V.area='';V.sel=V.leg=null;go('harita')}}),
      total(g),g.not?el('p',{className:'card soft',textContent:g.not}):null,...g.duraklar.map(d=>stopRow(d,no[d.id])),
      el('p',{className:'soft',textContent:'İsteğe bağlı duraklar, molalar ve ulaşım ilerlemeye sayılmaz.'}),msg,chooser('Yeni plan dosyası yükle','alt',msg)].filter(Boolean)];
  }
  const links=(w,name)=>el('div',{},el('div',{className:'two even'},...[['Yandex Haritalar’da aç',`https://yandex.com/maps/?pt=${w.lon},${w.lat}&z=17&l=map`],['Google Maps’te aç',`https://www.google.com/maps/search/?api=1&query=${w.lat},${w.lon}`]].map(([t,h])=>el('a',{className:'alt link',href:h,target:'_blank',rel:'noopener',textContent:t,ariaLabel:`${name}: ${t}`}))),el('p',{className:'soft',textContent:'Bu iki bağlantı internet ister.'}));
  const buttons=(d,after)=>{const id=d.id,set=d.tur==='gezi'?Object.entries(STATES):[['gezdim',['✓','Tamam']],['atladim',STATES.atladim]];const box=el('div',{className:'states'});const fill=()=>box.replaceChildren(...set.map(([k,[i,t]])=>{const b=el('button',{onclick:()=>{setMark(id,k);fill();after?.()}},el('span',{className:'mark '+k,textContent:i}),t);b.setAttribute('aria-pressed',marks()[id]===k);return b}));fill();return box};
  function nextLine(g,n){
    const d=g.duraklar[n],x=g.duraklar[n+1];if(!x)return null;const a=where(d),b=where(x);
    return el('button',{className:'row slim stop',onclick:()=>go('durak/'+x.id)},el('span',{},el('small',{textContent:'Sıradaki durak'}),el('b',{textContent:(x.saat?x.saat+'  ':'')+x.ad}),
      el('small',{textContent:x.yol.length?how(x):[x.nasil?HOW[x.nasil]:'',a&&b?`kuş uçuşu ${dkm(km(a.lat,a.lon,b.lat,b.lon))}`:''].filter(Boolean).join(', ')})));
  }
  const ruTag=t=>el('span',{lang:'ru',textContent:t}),named=([ru,tr])=>ru?el('b',{},tr+' (',ruTag(ru),')'):el('b',{textContent:tr});
  // directions to a stop; no: running number shared with the corner marks on the map, onStep: centre the map on a corner
  function wayCard(d,from,onStep){
    let no=0;const box=el('div',{className:'card way'},el('h2',{textContent:'Buraya nasıl gidilir'}),from?el('p',{className:'soft',textContent:`Başlangıç: ${from.ad}`}):null);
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
  const wayNote=()=>el('p',{className:'soft',textContent:'Rota sokak verisinden önceden hesaplandı. Kapalı geçit, çalışma ya da kar görürsen haritadaki sokakları izle. Tanınacak yerler harita verisinden alındı, dükkânlar değişmiş olabilir.'});
  function stopView(id){
    const f=find(id);if(!f)return planView();const {g,i,n,d}=f,w=where(d),s=byId[d.yer];V.day=i;
    const from=before(g,n),show=leg=>{V.src='gun';V.area=areaS(d);V.sel=leg?null:d.id;V.leg=leg?d.id:null;V.filter='hepsi';go('harita')};
    return [d.ad,[...(s?photo(s):[]),d.ru?el('p',{className:'ru',lang:'ru',textContent:d.ru}):null,
      el('p',{className:'soft',textContent:[day(g.tarih),d.saat,d.sure,KIND[d.tur],d.istege?'isteğe bağlı':''].filter(Boolean).join(', ')}),
      buttons(d),d.not?el('p',{className:'card',textContent:d.not}):null,d.bilet?el('div',{className:'card'},el('h2',{textContent:'Bilet'}),el('p',{textContent:d.bilet})):null,
      d.alt.length?el('div',{className:'card'},el('h2',{textContent:'İçeride'}),el('ul',{},...d.alt.map(t=>el('li',{textContent:t})))):null,
      ...(s?story(s):[]),
      d.yol.length?wayCard(d,from):null,
      d.yol.length?el('button',{className:'go',textContent:'Yolu haritada göster',onclick:()=>show(true)}):null,d.yol.length?wayNote():null,
      w?el('button',{className:d.yol.length?'alt':'go',textContent:'Haritada göster',onclick:()=>show(false)}):el('p',{className:'soft',textContent:'Bu durağın doğrulanmış konumu yok, bu yüzden haritada görünmez.'}),
      nextLine(g,n),w?links(w,d.ad):null].filter(Boolean)];
  }

  let live=null;
  const leave=()=>{live?.kill();live=null};
  function mapView(){
    const useDay=!!P&&V.src==='gun',g=useDay?P.gunler[pickDay()]:null,no=g?number(g):{};
    const m=marks(),sv=seen(),done=s=>sv[s.id]||(P?.gunler||[]).some(x=>x.duraklar.some(d=>d.yer===s.id&&['gezdim','disaridan'].includes(m[d.id])));
    let items=useDay?g.duraklar.filter(where).map(d=>({key:d.id,area:areaS(d),...where(d),label:no[d.id],title:d.ad,st:m[d.id],opt:d.istege,d})):
      places.map(s=>({key:s.id,area:areaOf(s.city,s.lat,s.lon),lat:s.lat,lon:s.lon,label:done(s)?'✓':'',title:s.tr,st:done(s)?'gezdim':'',s}));
    const areas=['M','P','S'].filter(a=>!useDay||items.some(x=>x.area===a));if(!areas.length)areas.push('M');
    if(!areas.includes(V.area))V.area=items[0]&&useDay?items[0].area:'M';
    const inArea=items.filter(x=>x.area===V.area),ok={hepsi:()=>true,kalan:x=>!['gezdim','disaridan','atladim'].includes(x.st),gezilen:x=>['gezdim','disaridan'].includes(x.st),istege:x=>x.opt}[V.filter]||(()=>true),shown=inArea.filter(ok);
    // way being read: its legs stand out, its corners are numbered
    const way=useDay?inArea.find(x=>x.key===V.leg&&x.d.yol.length)?.d:null;
    const openWay=id=>{V.leg=id;V.sel=null;render()};
    const press=(b,on)=>{b.setAttribute('aria-pressed',on);return b};
    const src=P?el('select',{ariaLabel:'Haritada gösterilecekler',onchange:e=>{const v=e.target.value;if(v==='yerler')V.src='yerler';else{V.src='gun';V.day=+v}V.sel=V.leg=null;V.area=v==='yerler'?V.area:'';render()}},el('option',{value:'yerler',textContent:'Rehberdeki bütün yerler'}),...P.gunler.map((x,k)=>el('option',{value:k,textContent:`${day(x.tarih)}${x.ad?': '+x.ad:''}`}))):null;
    if(src)src.value=useDay?String(V.day):'yerler';
    const filt=el('select',{ariaLabel:'Süz',onchange:e=>{V.filter=e.target.value;V.sel=V.leg=null;render()}},...[['hepsi','Hepsi'],['kalan','Kalanlar'],['gezilen','Gezilenler'],...(useDay?[['istege','İsteğe bağlı olanlar']]:[])].map(([v,t])=>el('option',{value:v,textContent:t})));
    if(!useDay&&V.filter==='istege')V.filter='hepsi';filt.value=V.filter;
    const box=el('div',{className:'smap'}),info=el('div',{role:'status'}),card=el('div'),packBox=el('div');
    let tapping=false;
    const setPos=(p,manual)=>{state.pos={...p,manual};live?.setPos(state.pos);live?.to(p.lat,p.lon)};
    const say=t=>info.replaceChildren(el('p',{className:'soft',textContent:t}));
    const tapMode=()=>{tapping=true;say('Haritada bulunduğun yere dokun.');box.scrollIntoView({block:'center'})};
    const gps=async()=>{say('Konum alınıyor.');try{const p=await getPos(),c={M:[55.75,37.62],P:[59.94,30.32],S:[59.716,30.4]}[V.area],far=km(p.lat,p.lon,...c);
      if(far>40){state.pos=null;live?.setPos(null);say('Telefon seni bu şehirde göstermiyor. GPS şaşmış olabilir. “Yerimi elle seç” ile devam et.')}else{setPos(p,false);say('Konumun yanlış görünüyorsa “Yerimi elle seç” düğmesini kullan.')}}catch{say('Konum alınamadı. “Yerimi elle seç” ile devam et.')}};
    const showCard=x=>{V.sel=x.key;const d=x.d,s=x.s||byId[d?.yer];
      card.replaceChildren(el('div',{className:'card'},el('h2',{textContent:(d&&no[d.id]?no[d.id]+'. ':'')+x.title}),el('p',{className:'ruline',lang:'ru',textContent:d?.ru||s?.ru||''}),
        s?.img?el('img',{className:'hero small',src:'d/'+s.img,alt:s.tr,onerror:e=>e.target.remove()}):null,s?el('p',{textContent:s.text[0]}):null,
        d?el('p',{className:'soft',textContent:[d.saat,d.sure,d.istege?'isteğe bağlı':''].filter(Boolean).join(', ')}):null,d?buttons(d,()=>render()):null,
        d?.yol.length?el('button',{className:'go',textContent:`Buraya yol: ${how(d)}`,onclick:()=>openWay(d.id)}):null,
        el('div',{className:'two even'},el('button',{className:'alt',textContent:d?'Fotoğraf ve bilgi':'Kartı aç',onclick:()=>d?go('durak/'+d.id):go('yer/'+s.id)}),el('a',{className:'alt link',target:'_blank',rel:'noopener',href:`https://yandex.com/maps/?pt=${x.lon},${x.lat}&z=17&l=map`,textContent:'Yandex’te aç'}))));
      live?.to(x.lat,x.lon)};
    // the day's ways in visiting order; stops without a worked-out way get the old straight dashed link
    const lines=[];if(useDay&&V.filter==='hepsi')inArea.forEach((x,i)=>{
      const dim=way&&way!==x.d,pick=()=>openWay(x.d.id);
      if(x.d.yol.length)for(const l of x.d.yol)lines.push({pts:l.cizgi,walk:l.tur==='yuru',dim,label:l.tur==='yuru'&&l.m>=NEAR&&!dim?mt(l.m):'',pick});
      else if(i)lines.push({pts:[[inArea[i-1].lat,inArea[i-1].lon],[x.lat,x.lon]],dim});
    });
    const corners=way?way.yol.flatMap(l=>l.tur==='yuru'&&l.m>=NEAR?l.adim.map(a=>a.k):[]).map(([lat,lon],i)=>({lat,lon,label:i+1})):[],focus=way?way.yol.flatMap(l=>l.cizgi):null;
    const wayBox=way?el('div',{},wayCard(way,before(g,g.duraklar.indexOf(way)),k=>{live?.to(...k,17);box.scrollIntoView({block:'center'})}),wayNote(),el('div',{className:'two even gap'},el('button',{className:'alt',textContent:'Fotoğraf ve bilgi',onclick:()=>go('durak/'+way.id)}),el('button',{className:'alt',textContent:'Bütün günü göster',onclick:()=>openWay(null)}))):null;
    const start=()=>mount(box,{H,area:V.area,lines,turns:corners,focus,pos:state.pos,pins:shown.map(x=>({lat:x.lat,lon:x.lon,label:x.st&&useDay?STATES[x.st][0]:x.label,cls:(x.st||'')+(x.opt?' opt':'')+(useDay?'':' small'),title:x.title,pick:()=>showCard(x)})),
      onTap:(lat,lon)=>{if(!tapping)return;tapping=false;setPos({lat,lon},true);say('Yerin elle seçildi. Uzaklıklar buna göre hesaplanır.')}})
      .then(x=>{if(!x)return;if(!box.isConnected){x.kill();return}leave();live=x;const s=shown.find(q=>q.key===V.sel);if(s)showCard(s)}).catch(e=>{console.error(e);box.replaceChildren(el('p',{className:'soft pad',textContent:'Harita açılamadı. Uygulamayı kapatıp yeniden aç.'}))});
    packState(H).then(o=>{const a=o[V.area];if(!a.ready)packBox.replaceChildren(packCard(V.area,a,()=>render()))});
    queueMicrotask(()=>setTimeout(start));
    return ['Harita',[src,areas.length<2?null:el('div',{className:'seg n'+areas.length,role:'group',ariaLabel:'Bölge'},...areas.map(a=>press(el('button',{textContent:AREA[a],onclick:()=>{V.area=a;V.sel=V.leg=null;render()}}),a===V.area))),filt,packBox,
      el('div',{className:'mwrap'},box,el('div',{className:'zoom'},el('button',{textContent:'+',ariaLabel:'Yakınlaştır',onclick:()=>live?.zoom(1)}),el('button',{textContent:'−',ariaLabel:'Uzaklaştır',onclick:()=>live?.zoom(-1)}),el('button',{textContent:'Tümü',onclick:()=>live?.fit()}))),
      lines.some(l=>l.walk)&&!way?el('p',{className:'soft',textContent:'Düz çizgi sokaklardan geçen yürüyüş yoludur, üstünde mesafesi yazar. Yol tarifi için mesafeye ya da durağa dokun. Kesikli çizgi metro, otobüs veya tarif edilmeyen bölümdür.'}):lines.length&&!way?el('p',{className:'soft',textContent:'Kesikli çizgi yalnız ziyaret sırasıdır. Yürüyüş yolu değildir.'}):null,wayBox,shown.length?null:el('p',{className:'soft',textContent:'Bu süzgece uyan yer yok.'}),
      card,el('div',{className:'two even gap'},el('button',{className:'alt',textContent:'Konumum',onclick:gps}),el('button',{className:'alt',textContent:'Yerimi elle seç',onclick:tapMode})),info].filter(Boolean)];
  }
  const mb=n=>Math.max(1,Math.round(n/1e6));
  function packCard(k,s,done){
    const p=el('progress',{max:1,value:0,hidden:true}),t=el('p',{className:'soft',role:'status',textContent:s.ready?'Telefonda, internetsiz çalışır.':s.part?`Eksik dosya var, yaklaşık ${mb(s.left)} MB kaldı.`:`Yaklaşık ${mb(s.left)} MB. Bir kez indir, sonra internet gerekmez.`});
    const b=el('button',{className:'go',textContent:s.part?'Kalanı indir':'Haritayı indir',hidden:s.ready,onclick:async()=>{b.hidden=true;p.hidden=false;
      try{await packDownload(H,k,v=>{p.value=v;t.textContent=`İndiriliyor: %${Math.floor(v*100)}. Bu ekranı açık tut.`});done()}
      catch(e){b.hidden=false;b.textContent='Kaldığı yerden devam et';t.textContent=e.name==='QuotaExceededError'?'Telefonda yeterli yer yok. Biraz yer açıp yeniden dene.':'İndirme tamamlanmadı. İnen parçalar korunur, bağlantını kontrol edip yeniden dene.'}}});
    const del=s.ready?el('button',{className:'alt',textContent:'Telefondan sil',onclick:async e=>{if(!e.target.dataset.ok){e.target.dataset.ok=1;e.target.textContent='Silmek için yine dokun';return}await packDelete(H,k);done()}}):null;
    return el('div',{className:'card'},el('h2',{textContent:`${AREA[k]} haritası`}),t,p,b,del);
  }
  function more(){
    const packs=el('div'),msg=el('p',{className:'soft',role:'status',textContent:takeMsg()});
    const fill=()=>packState(H).then(o=>packs.replaceChildren(...Object.keys(H).map(k=>packCard(k,o[k],fill))));fill();
    const save=async()=>{
      const j=JSON.stringify({format:'rusya-rehberi-yedek',v:1,plan:P,durum:marks(),gezilen:seen(),adresler:read(KEEP[0],[]),kur:read(KEEP[1],'')}),f=new File([j],'rusya-rehberi-yedek.json',{type:'application/json'});
      try{if(navigator.canShare?.({files:[f]}))await navigator.share({files:[f]});else{const u=URL.createObjectURL(f);el('a',{href:u,download:f.name}).click();setTimeout(()=>URL.revokeObjectURL(u),6e4)}msg.textContent='Yedek dosyası hazırlandı. İçinde planın ve adreslerin var, herkese açık bir yere koyma.'}
      catch(e){if(e.name!=='AbortError')msg.textContent='Yedek oluşturulamadı. Yeniden dene.'}};
    const link=(h,t,s)=>el('button',{className:'row slim stop',onclick:()=>go(h)},el('span',{},el('b',{textContent:t}),el('small',{textContent:s})));
    return ['Daha fazla',[link('cumle','Cümleler','Rusça cümleler, okunuşları ve seslendirme'),link('adres','Adresler ve kur','Taksiciye göstereceğin adresler, ruble çevirici'),link('bilgi','Bilgi ve acil numaralar','112, temsilcilikler, internet ve ödeme notları'),
      el('h2',{textContent:'Çevrimdışı haritalar'}),packs,el('h2',{textContent:'Yedek'}),el('div',{className:'card'},el('p',{textContent:'Yedekte planın, işaretlerin ve adreslerin bulunur. İki telefon birbirini güncellemez. Geri yükleme bu telefondaki işaret ve adreslerin yerine geçer.'}),
        el('button',{className:'go',textContent:'Yedek al',onclick:save}),chooser('Yedeği geri yükle','alt',msg),msg)]];
  }
  const placeBits=s=>{const b=el('button',{className:'alt',onclick:()=>{const o=seen();if(o[s.id])delete o[s.id];else o[s.id]=1;write(SEEN,o);t()}}),t=()=>{const on=!!seen()[s.id];b.textContent=on?'✓ Gezdim':'Gezdim olarak işaretle';b.setAttribute('aria-pressed',on)};t();
    return [el('button',{className:'alt',textContent:'Haritada göster',onclick:()=>{V.src='yerler';V.filter='hepsi';V.area=areaOf(s.city,s.lat,s.lon);V.sel=s.id;go('harita')}}),b,links(s,s.tr)]};
  return {planView,stopView,mapView,more,placeBits,leave};
}
