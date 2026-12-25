import {setup,view as metroView,near,target,dkm} from './metro.js';
import {make} from './plan.js';
const $=(s)=>document.querySelector(s),view=$('#view');
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k.filter(x=>x!=null));return e};
const CITY={M:'Moskova',P:'St. Petersburg'};
const BIG='rehber-dosyalar';
const standalone=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
const isiOS=/iPhone|iPad|iPod/.test(navigator.userAgent);
const state={pos:null};
let D,G,Y,X,FILES,byId={},ready=false,worker,shotURL,lastResult;
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});

const go=(h)=>{location.hash=h};
const trail=[];
$('#back').onclick=()=>{const h=location.hash;if(h.startsWith('#yer/')&&lastResult?.from===h)return go('sonuc');if(['#cumle','#adres','#bilgi'].includes(h))return go('daha');trail.pop();const p=trail.pop();go(p??(h.startsWith('#durak/')?'plan':''))};
const fold=(s)=>s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i');

async function missing(){
  const c=await caches.open(BIG),have=new Set((await c.keys()).map(r=>new URL(r.url).pathname.split('/').pop()));
  return FILES.filter(f=>!have.has(f.n));
}
async function sha(buf){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',buf))].map(b=>b.toString(16).padStart(2,'0')).join('')}
async function download(onp){
  const c=await caches.open(BIG),todo=await missing(),total=FILES.reduce((a,f)=>a+f.s,0);
  let done=total-todo.reduce((a,f)=>a+f.s,0);onp(done/total);
  const one=async()=>{for(let f;f=todo.shift();){
    for(let t=0;;t++){try{
      const r=await fetch('d/'+f.n,{cache:'no-store'});if(!r.ok)throw Error(r.status);
      const b=await r.arrayBuffer();if(await sha(b)!==f.h)throw Error('bozuk');
      await c.put('d/'+f.n,new Response(b,{headers:{'Content-Type':f.n.endsWith('.jpg')?'image/jpeg':'application/octet-stream','Content-Length':b.byteLength}}));
      done+=f.s;onp(done/total);break
    }catch(e){if(t>=3)throw e;await new Promise(r=>setTimeout(r,1000*(t+1)))}}
  }};
  await Promise.all([one(),one(),one()]);
  const keep=new Set(FILES.map(f=>f.n));for(const r of await c.keys())if(!keep.has(new URL(r.url).pathname.split('/').pop()))await c.delete(r);
  if(navigator.storage?.persist)await navigator.storage.persist().catch(()=>{});
}

function row(s,extra){
  const b=el('button',{className:'row',onclick:()=>{if(lastResult&&location.hash==='#sonuc')lastResult.from='#yer/'+s.id;go('yer/'+s.id)}},
    s.img?el('img',{src:'d/'+s.img,alt:'',loading:'lazy'}):el('span',{className:'noimg',ariaHidden:'true',textContent:s.tr[0]}),
    el('span',{},el('b',{textContent:s.tr}),el('small',{textContent:s.ru}),extra?el('small',{textContent:extra}):null));
  return b;
}
const dist=(s)=>{const pos=state.pos;if(!pos)return null;const r=Math.PI/180,x=(s.lon-pos.lon)*Math.cos(s.lat*r),y=s.lat-pos.lat,k=Math.hypot(x,y)*111.2;
  return k>60?null:k<1?`Yaklaşık ${Math.round(k*10)*100||100} m uzakta`:`Yaklaşık ${k.toFixed(1).replace('.',',')} km uzakta`};

function home(){
  const out=[];
  if(!ready){
    if(isiOS&&!standalone){
      out.push(el('div',{className:'card'},el('h2',{textContent:'Önce ana ekrana ekle'}),
        el('ol',{},el('li',{textContent:'Bu sayfayı Safari’de aç ve Paylaş düğmesine dokun.'}),el('li',{textContent:'“Ana Ekrana Ekle” seçeneğini seç.'}),el('li',{textContent:'Ana ekrandaki Rusya Rehberi simgesinden aç ve rehberi orada indir.'})),
        el('p',{className:'soft',textContent:'Safari ile ana ekrandaki uygulamanın belleği ayrıdır. Rehberi burada indirirsen ana ekrandaki uygulamada görünmez.'})));
    }else{
      const p=el('progress',{max:1,value:0,hidden:true}),m=el('p',{className:'soft',textContent:`Yaklaşık ${Math.round(FILES.reduce((a,f)=>a+f.s,0)/1e6)} MB. Wi-Fi ile bir kez indir, sonra internet gerekmez.`});
      const b=el('button',{className:'go',textContent:'Rehberi indir',onclick:async()=>{
        b.hidden=true;p.hidden=false;m.setAttribute('role','status');
        try{await download(v=>{p.value=v;m.textContent=`İndiriliyor: %${Math.floor(v*100)}. Bu ekranı açık tut.`});ready=!(await missing()).length;render()}
        catch(e){b.hidden=false;b.textContent='Kaldığı yerden devam et';m.textContent='İndirme tamamlanmadı. Bağlantını kontrol edip yeniden dene. İnen kısım korunur.'}}});
      missing().then(x=>{if(x.length<FILES.length){b.textContent='Eksik dosyaları indir';m.textContent=`Yaklaşık ${Math.max(1,Math.round(x.reduce((a,f)=>a+f.s,0)/1e6))} MB kaldı. İnternet varken şimdi indir. İnmeden fotoğraf tanıma açılmaz.`}});
      out.push(el('div',{className:'card'},el('h2',{textContent:'Rehberi telefona indir'}),m,p,b));
    }
  }else{
    out.push(el('button',{className:'go big',textContent:'Fotoğraf çek',onclick:()=>$('#cam').click()}),
      el('button',{className:'alt',textContent:'Fotoğraflarımdan seç',onclick:()=>$('#lib').click()}),
      el('p',{className:'soft',textContent:'Rehber telefonda. İnternetsiz çalışır.'}));
  }
  const q=el('input',{type:'search',placeholder:'Yer ara',ariaLabel:'Yer ara'}),list=el('div');
  const fill=()=>{list.replaceChildren();for(const c of 'MP'){const s=Y.filter(s=>s.city===c&&fold(s.tr+' '+s.ru).includes(fold(q.value.trim())));
    if(s.length)list.append(el('h2',{textContent:CITY[c]}),...s.map(x=>row(x,dist(x))))}
    if(!list.children.length)list.append(el('p',{className:'soft',textContent:'Bu adla bir yer yok. Rehberde şimdilik '+Y.length+' yer var.'}))};
  q.oninput=fill;fill();
  out.push(q);
  if(!state.pos)out.push(el('button',{className:'alt',style:'margin-top:8px',textContent:'Bana uzaklıklarını göster',onclick:(e)=>locate(e.target)}));
  out.push(list,el('button',{className:'alt',textContent:'Fotoğraf kaynakları',onclick:()=>go('kaynak')}));
  return ['Rusya Rehberi',out];
}
function locate(b){
  b.textContent='Konum alınıyor';
  navigator.geolocation?.getCurrentPosition(p=>{state.pos={lat:p.coords.latitude,lon:p.coords.longitude};render()},
    ()=>{b.textContent='Konum alınamadı. Yeniden dene'},{enableHighAccuracy:true,timeout:20000,maximumAge:60000});
}
const getPos=()=>new Promise((ok,no)=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>ok(state.pos={lat:p.coords.latitude,lon:p.coords.longitude}),no,{enableHighAccuracy:true,timeout:20000,maximumAge:60000}):no());
function metroNear(s){
  const c=D.metro[s.city],n=near(c,s.lat,s.lon,2);if(n[0].d>3)return el('p',{className:'soft',textContent:'Yakınında metro yok.'});
  return el('div',{className:'card'},el('h2',{textContent:'En yakın metro'}),...n.filter((x,i)=>!i||x.d<1.6).map(x=>el('button',{className:'row slim',onclick:()=>{target(s.city,x.i);go('metro')}},
    el('span',{},el('b',{textContent:c.s[x.i][1]}),el('small',{},el('span',{lang:'ru',textContent:c.s[x.i][0]}),`, kuş uçuşu ${dkm(x.d)}. Yol tarifi için dokun`)))));
}
let talking=false;
// photo and text of a place, shared by its own card and the plan stop
const photo=s=>s.img?[el('img',{className:'hero',src:'d/'+s.img,alt:s.tr,onerror:e=>e.target.replaceWith(el('p',{className:'card soft',textContent:'Bu yerin fotoğrafı henüz telefona inmemiş. İnternet varken Rehber ekranındaki “Eksik dosyaları indir” düğmesine dokun.'}))}),el('p',{className:'credit',textContent:`Fotoğraf: ${s.credit}`})]:[];
const story=s=>[s.note?el('p',{className:'card warn',textContent:s.note}):null,...s.text.map(t=>el('p',{textContent:t})),s.look.length?el('h2',{textContent:'Yakından bak'}):null,s.look.length?el('ul',{},...s.look.map(t=>el('li',{textContent:t}))):null,
  s.img?null:el('p',{className:'soft',textContent:'Bu yer için açık lisanslı, uygun bir fotoğraf bulunamadı.'})].filter(Boolean);
function detail(s){
  const say=el('button',{className:'alt',textContent:'Sesli dinle',onclick:()=>{
    if(talking){speechSynthesis.cancel();talking=false;say.textContent='Sesli dinle';return}
    const u=new SpeechSynthesisUtterance([s.tr,...s.text,...s.look,s.note].join(' '));u.lang='tr-TR';
    const v=speechSynthesis.getVoices().find(v=>v.lang.startsWith('tr'));if(v)u.voice=v;
    u.onend=u.onerror=()=>{talking=false;say.textContent='Sesli dinle'};talking=true;say.textContent='Durdur';speechSynthesis.speak(u)}});
  return [s.tr,[...photo(s),
    el('p',{className:'ru',lang:'ru',textContent:s.ru}),el('p',{className:'soft',textContent:[CITY[s.city],s.year,dist(s)].filter(Boolean).join(', ')}),
    'speechSynthesis' in window?say:null,...story(s),G.includes(s)?null:el('p',{className:'soft',textContent:'Fotoğrafla tanıma bu yeri bulamaz.'}),metroNear(s),...X.placeBits(s)].filter(Boolean)];
}
function result(){
  const r=lastResult;if(!r){go('');return home()}
  const out=[el('img',{className:'shot',src:shotURL,alt:'Çektiğin fotoğraf'})];
  if(r.err)out.push(el('p',{className:'card warn',textContent:r.err}));
  else if(!r.top)out.push(el('p',{className:'soft',role:'status',textContent:r.first?'Fotoğraf inceleniyor. İlk kullanımda biraz uzun sürebilir.':'Fotoğraf inceleniyor.'}));
  else{
    const sure=r.top[0].p+2*(r.top[0].p-r.top[1].p)>=G.thr;
    out.push(el('h2',{textContent:sure?'En yakın eşleşmeler':'Emin değilim'}),
      el('p',{className:'soft',textContent:sure?'Fotoğrafındakiyle karşılaştır ve doğru olanı seç.':'Burası rehberde olmayabilir. Yine de en çok benzeyenler bunlar:'}),
      ...r.top.map(t=>row(byId[t.id],dist(byId[t.id]))));
  }
  out.push(el('button',{className:'go',style:'margin-top:16px',textContent:'Yeni fotoğraf çek',onclick:()=>$('#cam').click()}),
    el('button',{className:'alt',textContent:'Fotoğraflarımdan seç',onclick:()=>$('#lib').click()}));
  return ['Sonuç',out];
}
const KEY='rehber-adresler',load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
function speak(t,lang){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang=lang;const v=speechSynthesis.getVoices().find(v=>v.lang.startsWith(lang.slice(0,2)));if(v)u.voice=v;speechSynthesis.speak(u)}
function show(big,small){ // full-screen text to hold up to someone
  const d=el('dialog',{className:'show'},el('p',{lang:'ru',textContent:big}),small?el('small',{textContent:small}):null,
    el('div',{},'speechSynthesis' in window?el('button',{className:'alt',textContent:'Rusça seslendir',onclick:()=>speak(big,'ru-RU')}):null,el('button',{className:'go',textContent:'Kapat',onclick:()=>d.close()})));
  d.onclose=()=>{if('speechSynthesis' in window)speechSynthesis.cancel();d.remove()};document.body.append(d);d.showModal();
}
function phrases(){
  const q=el('input',{type:'search',placeholder:'Cümle ara',ariaLabel:'Cümle ara'}),list=el('div');
  const fill=()=>{list.replaceChildren();for(const [c,items] of D.cumle){const m=items.filter(i=>fold(i.join(' ')).includes(fold(q.value.trim())));
    if(m.length)list.append(el('h2',{textContent:c}),...m.map(([t,r,o])=>el('button',{className:'row',onclick:()=>show(r,t)},el('span',{},el('b',{textContent:t}),el('span',{className:'ruline',lang:'ru',textContent:r}),el('small',{textContent:'Okunuşu: '+o})))))}
    if(!list.children.length)list.append(el('p',{className:'soft',textContent:'Böyle bir cümle yok.'}))};
  q.oninput=fill;fill();
  return ['Cümleler',[el('p',{className:'soft',textContent:'Bir cümleye dokun, karşındakine büyük yazıyla göster.'}),q,list]];
}
function places(){
  const L=load(KEY,[]),n=el('input',{placeholder:'Örnek: Otelimiz',ariaLabel:'Yerin adı'}),a=el('textarea',{rows:3,placeholder:'Adresi Rusça yaz veya yapıştır',ariaLabel:'Adres'});
  const rate=el('input',{inputMode:'decimal',value:load('rehber-kur',''),placeholder:'Örnek: 0,50',ariaLabel:'1 ruble kaç lira'}),rub=el('input',{inputMode:'decimal',placeholder:'Ruble',ariaLabel:'Ruble tutarı'}),res=el('p',{className:'big',role:'status'});
  const num=s=>{s=s.trim();if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');return parseFloat(s)};
  const calc=()=>{save('rehber-kur',rate.value);const v=num(rate.value)*num(rub.value);res.textContent=isFinite(v)?v.toLocaleString('tr-TR',{maximumFractionDigits:2})+' lira':'Kuru ve tutarı yaz.'};rate.oninput=rub.oninput=calc;calc();
  return ['Adresler',[...L.map((p,i)=>el('div',{className:'card'},el('h2',{textContent:p.n}),el('p',{lang:'ru',textContent:p.a}),el('div',{className:'two'},el('button',{className:'go',textContent:'Taksiciye göster',onclick:()=>show(p.a,p.n)}),
      el('button',{className:'alt',textContent:'Sil',onclick:(e)=>{if(e.target.dataset.ok){L.splice(i,1);save(KEY,L);render()}else{e.target.dataset.ok=1;e.target.textContent='Silmek için yine dokun'}}})))),
    el('div',{className:'card'},el('h2',{textContent:'Adres ekle'}),n,a,el('button',{className:'go',textContent:'Kaydet',onclick:()=>{if(!a.value.trim()){a.focus();return}L.push({n:n.value.trim()||'Adres',a:a.value.trim()});save(KEY,L);render()}}),el('p',{className:'soft',textContent:'Yalnızca bu telefonda saklanır. Uygulamayı silersen adresler de silinir.'})),
    el('div',{className:'card'},el('h2',{textContent:'Rubleyi liraya çevir'}),el('label',{},'1 ruble kaç lira? Güncel kuru sen yaz.',rate),el('label',{},'Ruble tutarı',rub),res)]];
}
function info(){
  const tel=(t)=>el('a',{className:'tel',href:'tel:'+t.replace(/ /g,''),textContent:t});
  return ['Bilgi',[el('h2',{textContent:'Acil numaralar'}),...D.tel.map(([n,t,x])=>el('div',{className:'card line'},el('span',{},el('b',{textContent:n}),x?el('small',{textContent:x}):null),tel(t))),
    el('h2',{textContent:'Türkiye temsilcilikleri'}),...D.kon.map(k=>el('div',{className:'card'},el('h2',{textContent:k.ad}),el('p',{lang:'ru',textContent:k.adr}),...k.tel.map(([n,t])=>el('p',{className:'line'},n,tel(t))),el('button',{className:'alt',textContent:'Adresi göster',onclick:()=>show(k.adr,k.ad)}))),
    el('p',{className:'soft',textContent:`Temsilcilik bilgileri ${D.tarih} tarihinde temsilciliklerin resmî sitelerinden alındı. Yola çıkmadan mfa.gov.tr üzerinden bir kez daha kontrol et.`}),
    el('h2',{textContent:'Bilmen iyi olur'}),...D.notlar.map(([b,t])=>el('div',{className:'card'},el('h2',{textContent:b}),el('p',{textContent:t}))),el('p',{className:'soft',textContent:`Son kontrol: ${D.tarih}. Kurallar değişebilir.`})]];
}
const credits=()=>['Fotoğraf kaynakları',[el('p',{textContent:'Fotoğraflar Wikimedia Commons’tan alındı ve küçültüldü. Her biri kendi açık lisansıyla kullanılıyor.'}),
  el('ul',{},...Y.filter(s=>s.img).map(s=>el('li',{},s.tr+': ',el('a',{href:s.src,textContent:s.credit})))),
  el('p',{className:'soft',textContent:'Sokak haritası: © OpenStreetMap katkıcıları (ODbL), Protomaps karolarıyla ('+D.haritaTarih+'). Yürüyüş yolları: Overture Maps, OpenStreetMap verisiyle (ODbL). Çizim: Leaflet, protomaps-leaflet ve PMTiles (BSD). Metro istasyonlarının temel verisi: metrostations (MIT), güncellenerek kullanıldı. Tanıma modeli: OpenCLIP ViT-B/16 (LAION-400M). Çalıştırma: ONNX Runtime Web. İkisi de MIT lisanslıdır.'})]];

function render(){
  if('speechSynthesis' in window)speechSynthesis.cancel();talking=false;X.leave();
  const h=location.hash.slice(1),[t,k]=h.startsWith('yer/')&&byId[h.slice(4)]?detail(byId[h.slice(4)]):h==='sonuc'?result():h==='kaynak'?credits():h==='cumle'?phrases():h==='adres'?places():h==='bilgi'?info():h==='metro'?['Metro',[metroView(D.metro,getPos)]]:h==='plan'?X.planView():h==='harita'?X.mapView():h==='daha'?X.more():h.startsWith('durak/')?X.stopView(h.slice(6)):home();
  $('#title').textContent=t;const tab=['metro','plan','harita','daha'].includes(h);$('#back').hidden=!h||tab;for(const x of document.querySelectorAll('#tabs a'))x.getAttribute('href')===(tab?'#'+h:['cumle','adres','bilgi'].includes(h)?'#daha':h.startsWith('durak/')?'#plan':'#')?x.setAttribute('aria-current','page'):x.removeAttribute('aria-current');view.replaceChildren(...k);
}
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(/^(yer|durak)\//.test(h)){if(trail.at(-1)!==h)trail.push(h)}else trail.splice(0,trail.length,h);render();scrollTo(0,0)});

async function pixels(file){ // whole frame squeezed to 224x224, in halving steps so nothing aliases
  const url=URL.createObjectURL(file),img=new Image();img.src=url;await img.decode();
  let w=img.naturalWidth,h=img.naturalHeight,src=img;
  const step=(nw,nh)=>{const c=el('canvas',{width:nw,height:nh}),x=c.getContext('2d',{willReadFrequently:nw===224&&nh===224});x.imageSmoothingQuality='high';x.drawImage(src,0,0,nw,nh);if(src.width&&src!==img)src.width=0;src=c;w=nw;h=nh;return x};
  const m=Math.max(w,h);if(m>1792)step(Math.round(w*1792/m),Math.round(h*1792/m));
  while(w>448||h>448)step(w>448?w>>1:w,h>448?h>>1:h);
  const d=step(224,224).getImageData(0,0,224,224).data;
  return {d,url};
}
function ask(d){
  worker??=new Worker('worker.js',{type:'module'});
  return new Promise((ok,no)=>{worker.onmessage=e=>e.data.err?no(Error(e.data.err)):ok(e.data.top);worker.onerror=e=>{worker=null;no(Error(e.message||'worker'))};worker.postMessage(d)});
}
let turn=0;
async function identify(file){
  if(!file)return;const my=++turn;
  if(shotURL)URL.revokeObjectURL(shotURL);
  const r=lastResult={first:!worker};
  shotURL=URL.createObjectURL(file);
  if(location.hash==='#sonuc')render();else go('sonuc');
  try{const {d,url}=await pixels(file);URL.revokeObjectURL(url);const top=await ask(d);if(my!==turn)return;r.top=top}
  catch(e){if(my!==turn)return;console.error(e);r.err='Bu fotoğraf okunamadı. Başka bir fotoğraf dene veya uygulamayı kapatıp yeniden aç.'}
  if(location.hash==='#sonuc')render();
}
for(const i of ['#cam','#lib'])$(i).onchange=e=>{const f=e.target.files[0];e.target.value='';identify(f)};

D=await(await fetch('guide.json')).json();
G=D.sights;G.thr=D.thr;FILES=D.files;Y=[...G,...D.yerler];for(const s of Y)byId[s.id]=s;
X=make({byId,places:Y,H:D.harita,go,render:()=>render(),getPos,state,photo,story});
setup(D.metro);Object.defineProperty(D.metro,'date',{value:D.tarih,enumerable:false});ready=!(await missing()).length;render();
