import {setup,doors,walkMin} from './metro.js';
import {view as metroView,target,lines} from './yol.js';
import {make} from './plan.js';
import {el,icon,group,item,thumb,act,foldBox,search} from './ui.js';
const $=(s)=>document.querySelector(s),view=$('#view');
const CITY={M:'Moskova',P:'St. Petersburg'};
const BIG='rehber-dosyalar';
const standalone=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
const isiOS=/iPhone|iPad|iPod/.test(navigator.userAgent);
const state={pos:null};
let D,G,Y,X,FILES,byId={},W={},ready=false,worker,shotURL,lastResult;
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});

const go=(h)=>{location.hash=h};
const trail=[],PARENT={cumle:'daha',adres:'daha',kur:'daha',bilgi:'daha',kaynak:'daha',sonuc:''};
$('#back').append(icon('geri'));
for(const a of document.querySelectorAll('#tabs a'))a.prepend(icon(a.hash.slice(1)||'rehber'));
$('#back').onclick=()=>{const h=location.hash;if(h.startsWith('#yer/')&&lastResult?.from===h)return go('sonuc');const c=h.slice(1);if(c in PARENT)return go(PARENT[c]);go(trail.at(-2)??(h.startsWith('#durak/')?'plan':up(c)))};
// a work leads back to its museum's list, the list to the museum itself
const up=c=>c.startsWith('eser/')?'muze/'+(W[c.slice(5)]?.yer||''):c.startsWith('muze/')?'yer/'+c.slice(5):'';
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

const openPlace=s=>{if(lastResult&&location.hash==='#sonuc')lastResult.from='#yer/'+s.id;go('yer/'+s.id)};
const row=(s,extra)=>item({lead:thumb(s),title:s.tr,ru:s.ru,sub:extra,onclick:()=>openPlace(s)});
const away=(s,pos=state.pos)=>{const r=Math.PI/180,x=(s.lon-pos.lon)*Math.cos(s.lat*r),y=s.lat-pos.lat;return Math.hypot(x,y)*111.2};
const dist=(s)=>{if(!state.pos)return null;const k=away(s);return k>60?null:k<1?`${Math.round(k*10)*100||100} m uzakta`:`${k.toFixed(1).replace('.',',')} km uzakta`};
const tile=s=>{const d=dist(s);return el('button',{className:'sight',onclick:()=>openPlace(s)},el('span',{className:'pic'},thumb(s),X.done(s)?el('span',{className:'seen',title:'Gezdim'},icon('tamam')):null),
  el('b',{textContent:s.tr}),d||s.year?el('small',{textContent:d||s.year}):null)};

function install(){
  if(isiOS&&!standalone)return el('div',{className:'card'},el('h2',{textContent:'Önce ana ekrana ekle'}),
    el('ol',{className:'num'},...['Bu sayfayı Safari’de aç ve Paylaş düğmesine dokun.','“Ana Ekrana Ekle” seçeneğini seç.','Ana ekrandaki Rusya Rehberi simgesinden aç ve rehberi orada indir.'].map(x=>el('li',{},el('span',{textContent:x})))),
    el('p',{className:'soft',textContent:'Safari ile ana ekrandaki uygulamanın belleği ayrıdır. Rehberi burada indirirsen ana ekrandaki uygulamada görünmez.'}));
  const p=el('progress',{max:1,value:0,hidden:true}),m=el('p',{className:'soft',textContent:`Yaklaşık ${Math.round(FILES.reduce((a,f)=>a+f.s,0)/1e6)} MB. Wi-Fi ile bir kez indir, sonra internet gerekmez.`}),label=el('span',{textContent:'Rehberi indir'});
  const b=el('button',{className:'go',onclick:async()=>{
    b.hidden=true;p.hidden=false;m.setAttribute('role','status');
    try{await download(v=>{p.value=v;m.textContent=`İndiriliyor: %${Math.floor(v*100)}. Bu ekranı açık tut.`});ready=!(await missing()).length;render()}
    catch(e){b.hidden=false;label.textContent='Kaldığı yerden devam et';m.textContent='İndirme tamamlanmadı. Bağlantını kontrol edip yeniden dene. İnen kısım korunur.'}}},icon('indir'),label);
  missing().then(x=>{if(x.length<FILES.length){label.textContent='Eksik dosyaları indir';m.textContent=`Yaklaşık ${Math.max(1,Math.round(x.reduce((a,f)=>a+f.s,0)/1e6))} MB kaldı. İnternet varken şimdi indir. İnmeden fotoğraf tanıma açılmaz.`}});
  return el('div',{className:'card'},el('h2',{textContent:'Rehberi telefona indir'}),m,p,b);
}
function home(){
  const top=ready?el('div',{className:'snap'},el('button',{className:'take',onclick:()=>$('#cam').click()},icon('kamera'),el('span',{},el('b',{textContent:'Fotoğraf çek'}),el('small',{textContent:'Karşındaki yapıyı tanı'}))),
    el('button',{className:'pick',onclick:()=>$('#lib').click()},icon('galeri'),el('span',{textContent:'Galeri'}))):install();
  const [box,q]=search('Yer veya eser ara'),list=el('div'),msg=el('p',{className:'soft',role:'status',hidden:true});
  const seg=el('div',{className:'seg',role:'group',ariaLabel:'Şehir'},...Object.entries(CITY).map(([c,n])=>{const b=el('button',{textContent:n,onclick:()=>{state.city=c;save('rehber-sehir',c);fill()}});b.dataset.c=c;return b}));
  const nearBtn=el('button',{className:'round',ariaLabel:'Yakınımdakileri göster',onclick:()=>{
    if(state.pos){state.pos=null;msg.hidden=true;return fill()}
    msg.hidden=false;msg.textContent='Konum alınıyor.';
    getPos().then(()=>{const n=Y.reduce((a,s)=>away(s)<away(a)?s:a);
      if(away(n)>60){state.pos=null;msg.textContent='Telefon seni bu iki şehirde göstermiyor.'}else{state.city=n.city;msg.textContent='En yakındaki yer en üstte.'}fill()},()=>{msg.textContent='Konum alınamadı. Yeniden dene.'})}},icon('konum'));
  const pick=el('div',{className:'line2'},seg,nearBtn);
  const fill=()=>{const w=fold(q.value.trim());pick.hidden=!!w;nearBtn.setAttribute('aria-pressed',!!state.pos);for(const b of seg.children)b.setAttribute('aria-pressed',b.dataset.c===state.city);
    if(w){const s=Y.filter(s=>fold(s.tr+' '+s.ru).includes(w)),e=Object.values(W).filter(e=>fold([e.tr,e.ru,e.kim].join(' ')).includes(w));
      list.replaceChildren(...(s.length?[group(...s.map(x=>row(x,[CITY[x.city],dist(x)].filter(Boolean).join(', '))))]:[]),...(e.length?[el('h2',{textContent:'Müze eserleri'}),group(...e.map(x=>workRow(x,byId[x.yer].tr)))]:[]),
        ...(s.length||e.length?[]:[el('p',{className:'soft',textContent:`Bu adla bir yer veya eser yok. Rehberde ${Y.length} yer ve ${Object.keys(W).length} müze eseri var.`})]));return}
    const s=Y.filter(s=>s.city===state.city);if(state.pos)s.sort((a,b)=>away(a)-away(b));list.replaceChildren(el('div',{className:'sights'},...s.map(tile)))};
  q.oninput=fill;fill();
  return ['Rusya Rehberi',[top,box,pick,msg,list]];
}
const getPos=()=>new Promise((ok,no)=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>ok(state.pos={lat:p.coords.latitude,lon:p.coords.longitude}),no,{enableHighAccuracy:true,timeout:20000,maximumAge:60000}):no());
function metroNear(s){
  const c=D.metro[s.city],[first,...rest]=doors(c,{t:'yer',id:s.id}),show=()=>{target(s.city,{t:'yer',id:s.id});go('metro')};
  if(!first)return el('p',{className:'soft',textContent:'Buraya metro gitmez.'});
  const second=rest.find(x=>c.group[x[0]]!==c.group[first[0]]&&x[1]<=first[1]+400);
  return el('section',{},el('h2',{textContent:'Metroyla gitmek için'}),group(...[first,second].filter(Boolean).map(([i,m])=>item({lead:'metro',title:el('span',{},el('b',{},...lines(c,i),c.s[i][1])),ru:c.s[i][0],sub:`Bu istasyondan yaklaşık ${walkMin(m)} dk yürü`,end:null}))),
    el('button',{className:'alt',onclick:show},icon('metro'),'Metroyla nasıl giderim?'));
}
let talking=false;
// photo and text of a place, shared by its own card and the plan stop
const photo=s=>s?.img?el('img',{className:'hero',src:'d/'+s.img,alt:s.tr,onerror:e=>e.target.replaceWith(el('p',{className:'note nopic',textContent:'Bu fotoğraf henüz telefona inmemiş. İnternet varken Rehber ekranındaki “Eksik dosyaları indir” düğmesine dokun.'}))}):null;
const credit=s=>el('p',{className:'foot',textContent:s.img?`Fotoğraf: ${s.credit}`:`Bu ${s.yer?'eser':'yer'} için açık lisanslı, uygun bir fotoğraf bulunamadı.`});
const story=s=>[worksOf(s),s.note?el('p',{className:'note warn',textContent:s.note}):null,...s.text.map(t=>el('p',{textContent:t})),s.look.length?el('h2',{textContent:'Yakından bak'}):null,s.look.length?el('ul',{},...s.look.map(t=>el('li',{textContent:t}))):null].filter(Boolean);
// highlight works of a museum: a list in walking order, then a page for each work
const room=e=>/^\d/.test(e.salon)?'Salon '+e.salon:e.salon;
const workRow=(e,extra)=>item({lead:e.img?thumb(e):el('span',{className:'thumb none'},icon('galeri')),title:e.tr,sub:[e.kim,extra||room(e)].filter(Boolean).join(', '),onclick:()=>go('eser/'+e.id)});
const worksOf=s=>{const m=D.eserler?.[s.id];return m?group(item({lead:'galeri',title:'Öne çıkan eserler',sub:`${m.eserler.length} eser, kısa anlatımlarıyla`,onclick:()=>go('muze/'+s.id)})):null};
function works(id){
  const m=D.eserler[id],s=byId[id],by=new Map();for(const e of m.eserler)by.set(e.bolum,[...(by.get(e.bolum)||[]),e]);
  return ['Öne çıkan eserler',[el('h1',{className:'lt',textContent:'Öne çıkan eserler'}),el('p',{className:'meta',textContent:s.tr}),m.giris?el('p',{textContent:m.giris}):null,m.not?el('p',{className:'note warn',textContent:m.not}):null,
    ...[...by].flatMap(([b,l])=>[el('h2',{textContent:b}),group(...l.map(e=>workRow(e)))]),el('p',{className:'foot',textContent:'Fotoğrafla tanıma bu eserleri bulamaz. Eseri adından veya salonundan seç.'})]];
}
function work(e){
  const l=D.eserler[e.yer].eserler,n=l[l.indexOf(e)+1],p=photo(e),b=listen({...e,note:e.note||''});p?.classList.add('whole');
  return [e.tr,[p,el('h1',{className:'lt',textContent:e.tr}),el('p',{className:'ru',lang:'ru',textContent:e.ru}),el('p',{className:'meta',textContent:[e.kim,e.yil].filter(Boolean).join(', ')}),
    el('div',{className:'where'},icon('yer'),el('span',{},el('b',{textContent:byId[e.yer].tr}),el('small',{textContent:[e.bolum,room(e)].filter((x,i,a)=>x&&a.indexOf(x)===i).join(', ')}))),
    b?el('div',{className:'acts'},b):null,...story(e),n?el('section',{},el('h2',{textContent:'Sıradaki eser'}),group(workRow(n))):null,credit(e)]];
}
// spoken description; the button turns into a stop button while it talks
function listen(s){
  if(!('speechSynthesis' in window))return null;
  const b=act('ses','Dinle',()=>{
    if(talking){speechSynthesis.cancel();talking=false;face();return}
    const u=new SpeechSynthesisUtterance([s.tr,...s.text,...s.look,s.note].join(' '));u.lang='tr-TR';
    const v=speechSynthesis.getVoices().find(v=>v.lang.startsWith('tr'));if(v)u.voice=v;
    u.onend=u.onerror=()=>{talking=false;face()};talking=true;face();speechSynthesis.speak(u)});
  const face=()=>b.replaceChildren(icon(talking?'dur':'ses'),el('span',{textContent:talking?'Durdur':'Dinle'}));return b;
}
function detail(s){
  return [s.tr,[photo(s),el('h1',{className:'lt',textContent:s.tr}),el('p',{className:'ru',lang:'ru',textContent:s.ru}),el('p',{className:'meta',textContent:[CITY[s.city],s.year,dist(s)].filter(Boolean).join(', ')}),
    el('div',{className:'acts'},...X.placeActs(s),listen(s)),...story(s),metroNear(s),X.links(s,s.tr),
    credit(s),G.includes(s)?null:el('p',{className:'foot',textContent:'Fotoğrafla tanıma bu yeri bulamaz.'})]];
}
function result(){
  const r=lastResult;if(!r){go('');return home()}
  const out=[el('div',{className:'shot'},el('img',{src:shotURL,alt:'Çektiğin fotoğraf'}))];
  if(r.err)out.push(el('p',{className:'note warn',textContent:r.err}));
  else if(!r.top)out.push(el('div',{className:'card wait',role:'status'},el('span',{className:'spin'}),el('span',{textContent:r.first?'Fotoğraf inceleniyor. İlk kullanımda biraz uzun sürebilir.':'Fotoğraf inceleniyor.'})));
  else{
    const sure=r.sure;
    out.push(el('h2',{textContent:sure?'En yakın eşleşmeler':'Emin değilim'}),
      el('p',{className:'soft',textContent:sure?'Fotoğrafındakiyle karşılaştır ve doğru olanı seç.':'Burası rehberde olmayabilir. Yine de en çok benzeyenler bunlar:'}),
      group(...r.top.map(t=>row(byId[t.id],dist(byId[t.id])))));
  }
  out.push(el('button',{className:'go gap',onclick:()=>$('#cam').click()},icon('kamera'),'Yeni fotoğraf çek'),
    el('button',{className:'alt',onclick:()=>$('#lib').click()},icon('galeri'),'Galeriden seç'));
  return ['Sonuç',out];
}
const KEY='rehber-adresler',load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
function speak(t,lang){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang=lang;const v=speechSynthesis.getVoices().find(v=>v.lang.startsWith(lang.slice(0,2)));if(v)u.voice=v;speechSynthesis.speak(u)}
function show(big,small){ // full-screen text to hold up to someone
  const d=el('dialog',{className:'show'},el('p',{lang:'ru',textContent:big}),small?el('small',{textContent:small}):null,
    el('div',{},'speechSynthesis' in window?el('button',{className:'alt',onclick:()=>speak(big,'ru-RU')},icon('ses'),'Rusça seslendir'):null,el('button',{className:'go',textContent:'Kapat',onclick:()=>d.close()})));
  d.onclose=()=>{if('speechSynthesis' in window)speechSynthesis.cancel();d.remove()};document.body.append(d);d.showModal();
}
function phrases(){
  const [box,q]=search('Cümle ara'),list=el('div');let only=null;
  const chips=el('div',{className:'chips',role:'group',ariaLabel:'Konu'},...['Hepsi',...D.cumle.map(c=>c[0])].map((n,i)=>el('button',{textContent:n,onclick:()=>{only=i?n:null;fill()}})));
  const fill=()=>{const w=fold(q.value.trim());chips.hidden=!!w;[...chips.children].forEach((b,i)=>b.setAttribute('aria-pressed',i?b.textContent===only:!only));list.replaceChildren();
    for(const [c,items] of D.cumle){if(!w&&only&&c!==only)continue;const m=items.filter(i=>fold(i.join(' ')).includes(w));
      if(m.length)list.append(...(only&&!w?[]:[el('h2',{textContent:c})]),group(...m.map(([t,r,o])=>item({title:el('span',{},el('small',{textContent:t}),el('b',{className:'ruline',lang:'ru',textContent:r}),el('small',{textContent:o})),onclick:()=>show(r,t)}))))}
    if(!list.children.length)list.append(el('p',{className:'soft',textContent:'Böyle bir cümle yok.'}))};
  q.oninput=fill;fill();
  return ['Cümleler',[el('p',{className:'soft',textContent:'Bir cümleye dokun, karşındakine büyük yazıyla göster.'}),box,chips,list]];
}
function places(){
  const L=load(KEY,[]),n=el('input',{placeholder:'Örnek: Otelimiz'}),a=el('textarea',{rows:3,placeholder:'Adresi Rusça yaz veya yapıştır'});
  return ['Adreslerim',[...L.map((p,i)=>el('div',{className:'card'},el('h2',{textContent:p.n}),el('p',{lang:'ru',textContent:p.a}),el('div',{className:'two'},el('button',{className:'go',textContent:'Taksiciye göster',onclick:()=>show(p.a,p.n)}),
      el('button',{className:'alt',textContent:'Sil',onclick:(e)=>{if(e.target.dataset.ok){L.splice(i,1);save(KEY,L);render()}else{e.target.dataset.ok=1;e.target.textContent='Silmek için yine dokun'}}})))),
    el('div',{className:'card'},el('h2',{textContent:'Adres ekle'}),el('label',{className:'field'},'Yerin adı',n),el('label',{className:'field'},'Adres',a),el('button',{className:'go',textContent:'Kaydet',onclick:()=>{if(!a.value.trim()){a.focus();return}L.push({n:n.value.trim()||'Adres',a:a.value.trim()});save(KEY,L);render()}})),
    el('p',{className:'foot',textContent:'Yalnızca bu telefonda saklanır. Uygulamayı silersen adresler de silinir.'})]];
}
function money(){
  const rate=el('input',{inputMode:'decimal',value:load('rehber-kur',''),placeholder:'Örnek: 0,50'}),rub=el('input',{inputMode:'decimal',placeholder:'Örnek: 1500'}),res=el('p',{className:'sumline',role:'status'}),hint=el('p',{className:'soft',textContent:'Kuru ve tutarı yaz.'});
  const num=s=>{s=s.trim();if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');return parseFloat(s)};
  const calc=()=>{save('rehber-kur',rate.value);const v=num(rate.value)*num(rub.value),ok=isFinite(v);res.hidden=!ok;hint.hidden=ok;res.textContent=ok?v.toLocaleString('tr-TR',{maximumFractionDigits:2})+' lira':''};rate.oninput=rub.oninput=calc;calc();
  return ['Kur çevirici',[el('div',{className:'card'},el('label',{className:'field'},'Ruble tutarı',rub),el('label',{className:'field'},'1 ruble kaç lira?',rate),hint,res),el('p',{className:'foot',textContent:'Güncel kuru sen yazarsın, uygulama onu hatırlar.'})]];
}
function info(){
  const href=t=>'tel:'+t.replace(/ /g,'');
  return ['Acil ve bilgi',[el('div',{className:'sos'},...D.tel.map(([n,t,x],i)=>el('a',{href:href(t)},el('b',{textContent:t}),el('span',{textContent:i?n:x||n})))),
    el('h2',{textContent:'Türkiye temsilcilikleri'}),...D.kon.map(k=>el('div',{className:'card'},el('h2',{textContent:k.ad}),el('p',{className:'soft',lang:'ru',textContent:k.adr}),...k.tel.map(([n,t])=>el('a',{className:'tel',href:href(t)},el('span',{textContent:n}),el('b',{textContent:t}))),el('button',{className:'alt gap',textContent:'Adresi taksiciye göster',onclick:()=>show(k.adr,k.ad)}))),
    el('p',{className:'foot',textContent:`Temsilcilik bilgileri ${D.tarih} tarihinde temsilciliklerin resmî sitelerinden alındı. Yola çıkmadan mfa.gov.tr üzerinden bir kez daha kontrol et.`}),
    el('h2',{textContent:'Bilmen iyi olur'}),...D.notlar.map(([b,t])=>foldBox(b,'',el('p',{textContent:t}))),el('p',{className:'foot',textContent:`Son kontrol: ${D.tarih}. Kurallar değişebilir.`})]];
}
const credits=()=>['Kaynaklar',[el('p',{className:'soft',textContent:'Fotoğraflar Wikimedia Commons ve Flickr’dan alındı ve küçültüldü. Her biri kendi açık lisansıyla kullanılıyor.'}),
  el('ul',{className:'src'},...[...Y,...Object.values(W)].filter(s=>s.img).map(s=>el('li',{},s.tr+': ',el('a',{href:s.src,textContent:s.credit})))),
  el('p',{className:'soft',textContent:'Sokak haritası: © OpenStreetMap katkıcıları (ODbL), Protomaps karolarıyla ('+D.haritaTarih+'). Yürüyüş yolları: Overture Maps, OpenStreetMap verisiyle (ODbL). Çizim: Leaflet, protomaps-leaflet ve PMTiles (BSD). Metro istasyonlarının temel verisi: metrostations (MIT), güncellenerek kullanıldı. Tanıma modeli: OpenCLIP ViT-B/16 (LAION-400M). Çalıştırma: ONNX Runtime Web. İkisi de MIT lisanslıdır.'})]];

const HOME={'':home,sonuc:result,plan:()=>X.planView(),harita:()=>X.mapView(),metro:()=>['Metro',[metroView(D.metro,{getPos,places:Y,byId,go,toMap:X.showPlace})]],daha:()=>X.more(),cumle:phrases,adres:places,kur:money,bilgi:info,kaynak:credits};
function render(){
  if('speechSynthesis' in window)speechSynthesis.cancel();talking=false;X.leave();
  const h=location.hash.slice(1),tab=['','plan','harita','metro','daha'].includes(h),[t,k]=h.startsWith('yer/')&&byId[h.slice(4)]?detail(byId[h.slice(4)]):h.startsWith('muze/')&&D.eserler?.[h.slice(5)]?works(h.slice(5)):h.startsWith('eser/')&&W[h.slice(5)]?work(W[h.slice(5)]):h.startsWith('durak/')?X.stopView(h.slice(6)):(HOME[h]||home)();
  const kids=k.filter(Boolean),b=document.body.classList;$('#title').textContent=t;$('#back').hidden=tab;
  const cur=tab?h:PARENT[h]??(h.startsWith('durak/')?'plan':'');for(const x of document.querySelectorAll('#tabs a'))x.hash.slice(1)===cur?x.setAttribute('aria-current','page'):x.removeAttribute('aria-current');
  b.toggle('sub',!tab);b.toggle('full',h==='harita');b.toggle('bleed',!!kids[0]?.classList?.contains('hero'));
  if(h!=='harita'&&!kids.some(x=>x.className==='lt'))kids.unshift(el('h1',{className:'lt',textContent:t}));
  view.replaceChildren(...kids);bar();
}
// the small title in the bar takes over once the large one has scrolled away
function bar(){const l=view.querySelector('.lt');document.body.classList.toggle('scrolled',!!l&&scrollY>4&&l.getBoundingClientRect().bottom<$('#bar').offsetHeight+4)}
const spots={};let shown=location.hash.slice(1);
addEventListener('scroll',()=>{spots[shown]=scrollY;bar()},{passive:true});
addEventListener('hashchange',()=>{const h=location.hash.slice(1),back=trail.at(-2)===h||PARENT[shown]===h&&h!==shown||shown.startsWith('yer/')&&h==='sonuc';
  if(trail.at(-2)===h)trail.pop();else if(h.startsWith('eser/')&&trail.at(-1)?.startsWith('eser/'))trail[trail.length-1]=h;else if(/^(yer|durak|muze|eser)\//.test(h)){if(trail.at(-1)!==h)trail.push(h)}else trail.splice(0,trail.length,h);
  const y=back?spots[h]||0:0;shown=h;render();scrollTo(0,y);bar()});
for(const a of document.querySelectorAll('#tabs a'))a.onclick=e=>{if(a.hash.slice(1)===location.hash.slice(1)){e.preventDefault();scrollTo({top:0,behavior:'smooth'})}};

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
  return new Promise((ok,no)=>{worker.onmessage=e=>e.data.err?no(Error(e.data.err)):ok(e.data);worker.onerror=e=>{worker=null;no(Error(e.message||'worker'))};worker.postMessage(d)});
}
let turn=0;
async function identify(file){
  if(!file)return;const my=++turn;
  if(shotURL)URL.revokeObjectURL(shotURL);
  const r=lastResult={first:!worker};
  shotURL=URL.createObjectURL(file);
  if(location.hash==='#sonuc')render();else go('sonuc');
  try{const {d,url}=await pixels(file);URL.revokeObjectURL(url);const a=await ask(d);if(my!==turn)return;r.top=a.top;r.sure=a.sure}
  catch(e){if(my!==turn)return;console.error(e);r.err='Bu fotoğraf okunamadı. Başka bir fotoğraf dene veya uygulamayı kapatıp yeniden aç.'}
  if(location.hash==='#sonuc')render();
}
for(const i of ['#cam','#lib'])$(i).onchange=e=>{const f=e.target.files[0];e.target.value='';identify(f)};

D=await(await fetch('guide.json')).json();
G=D.sights;FILES=D.files;Y=[...G,...D.yerler];for(const s of Y)byId[s.id]=s;for(const [k,m] of Object.entries(D.eserler||{}))for(const e of m.eserler){e.yer=k;W[e.id]=e}
X=make({byId,places:Y,H:D.harita,go,render:()=>render(),getPos,state,photo,story,credit,listen});state.city=load('rehber-sehir','M')==='P'?'P':'M';trail.push(shown);
setup(D.metro,D.yuru);Object.defineProperty(D.metro,'date',{value:D.tarih,enumerable:false});ready=!(await missing()).length;render();
