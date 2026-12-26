// The metro screen: one question (where to), then the way there as numbered steps. The route itself comes from metro.js.
import {el,icon,item,group,thumb,foldBox,search} from './ui.js';
import {map,near,heading,trip,doors,walkMin,chip,inkOn,km,PACE} from './metro.js';
const CITY=[['M','Moskova'],['P','St. Petersburg']],LAST='rehber-metro-son';
// how a line is called when its colour helps to find it; lines whose shade is hard to name have only their number
const COLOR={M:{1:'kırmızı',2:'yeşil',3:'mavi',4:'açık mavi',5:'kahverengi',6:'turuncu',7:'mor','8А':'sarı',8:'sarı',9:'gri',10:'açık yeşil',11:'turkuaz',15:'pembe'},P:{1:'kırmızı',2:'mavi',3:'yeşil',4:'turuncu',5:'mor',6:'kahverengi'}};
const FIRST={M:['kizil_meydan','katedral_meydani','bolsoy','tretyakov','arbat','vdnh_giris'],P:['kislik_saray','kanli_kilise','petropavlovsk','nevski','isaak','faberge']};
// stations and airports people look for by another name; bus: what follows after the metro
const HUB=[{id:'vnukovo',city:'M',tr:'Vnukovo Havalimanı',ru:'Аэропорт Внуково',st:'Аэропорт Внуково'},
  {id:'pulkovo',city:'P',tr:'Pulkovo Havalimanı',ru:'Аэропорт Пулково',st:'Московская',bus:'Çıkışta 39 veya 39Э numaralı otobüse bin.'}];
const PUSKIN={st:'Купчино',bus:'Çıkışta 186 veya 342 numaralı otobüse bin. İneceğin durak: Екатерининский дворец.'};
const BUS={katerina:PUSKIN,katerina_parki:PUSKIN,puskin_durak:PUSKIN};
const INNER=['car_cani','car_topu','ivan_cani','katedral_meydani','buyuk_kremlin']; // reached through the Kutafya gate
const CYR={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'i',ь:'',э:'e',ю:'yu',я:'ya'};
// one spelling for Turkish, English and Russian typing: "çistiye prudi", "Chistyye Prudy" and "Чистые пруды" all meet
const norm=s=>s.toLocaleLowerCase('tr').replace(/[а-яё]/g,x=>CYR[x]).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').replace(/zh/g,'j').replace(/kh/g,'h').replace(/ch/g,'c').replace(/sh/g,'s').replace(/w/g,'v').replace(/y/g,'i').replace(/[^a-z0-9]+/g,' ').replace(/([a-z])\1+/g,'$1').trim();
const HERE={t:'ben'},MEM={city:'M',a:{M:HERE,P:HERE},b:{}};
let where='',autorun=false; // state of the phone's position: '', 'ara', 'yok', 'uzak'
export const target=(city,point)=>{MEM.city=city;MEM.b[city]=point;MEM.a[city]=HERE;autorun=true};
export const lines=(c,i)=>[...new Set(c.s.map((_,j)=>j).filter(j=>c.group[j]===c.group[i]).map(j=>c.line[j]))].map(li=>chip(c,li));
const recent=k=>{try{return(JSON.parse(localStorage.getItem(LAST))||{})[k]||[]}catch{return[]}};

export function view(M,{getPos,places,byId,go,toMap}){
  map.M=M.M;const root=el('div',{className:'metro'});
  const ru=t=>el('b',{lang:'ru',textContent:t}),name=i=>M[MEM.city].s[i];
  // the point behind a choice, with the bus that follows it; a hub is only another name for a station
  const real=p=>{const c=M[MEM.city],x=p.t==='hub'?HUB.find(h=>h.id===p.id):p.t==='yer'?BUS[p.id]:null;return x?{p:{t:'ist',i:c.s.findIndex(s=>s[0]===x.st)},bus:x.bus}:{p}};
  const known=(p,k)=>p&&(p.t==='ben'||p.t==='ist'&&Number.isInteger(p.i)&&!!M[k].s[p.i]||p.t==='yer'&&byId[p.id]?.city===k||p.t==='hub'&&HUB.some(h=>h.id===p.id&&h.city===k));
  const title=p=>p.t==='ben'?'Bulunduğum yer':p.t==='ist'?name(p.i)[1]:p.t==='hub'?HUB.find(h=>h.id===p.id).tr:byId[p.id].tr;
  const remember=p=>{if(p.t==='ben')return;const all={M:recent('M'),P:recent('P')},k=MEM.city,s=JSON.stringify(p);all[k]=[p,...all[k].filter(x=>JSON.stringify(x)!==s)].slice(0,4);try{localStorage.setItem(LAST,JSON.stringify(all))}catch{}};
  const locate=async()=>{const k=MEM.city;where='ara';paint();try{const p={...await getPos(),t:'ben',at:Date.now()},n=near(M[k],p.lat,p.lon,1)[0];if(n.d>30)where='uzak';else{where='';MEM.a[k]=MEM.a[k].t==='ben'?p:MEM.a[k];if(MEM.b[k]?.t==='ben')MEM.b[k]=p}}catch{where='yok'}if(root.isConnected&&MEM.city===k)paint()};
  const lost=p=>p?.t==='ben'&&p.lat==null;
  const choose=(key,p)=>{const k=MEM.city;MEM[key][k]=p;remember(p);if(MEM.b[k]&&(lost(MEM.a[k])||lost(MEM.b[k])||p.t==='ben'))locate();else paint();scrollTo(0,0)};

  // what one can walk to from a station: the answer to "where does this come out"
  const around=(c,k,i)=>places.filter(s=>s.city===k).map(s=>[s,Math.min(...doors(c,{t:'yer',id:s.id}).filter(x=>c.group[x[0]]===c.group[i]).map(x=>x[1]),1e9)]).filter(x=>x[1]<=1200).sort((a,b)=>a[1]-b[1]);
  const placeLine=(c,s)=>{const [d]=doors(c,{t:'yer',id:s.id});return d?el('small',{className:'by'},...lines(c,d[0]),`${c.s[d[0]][1]}, ${walkMin(d[1])} dk yürüme`):el('small',{textContent:BUS[s.id]?'Metro ve otobüsle':'Buraya metro gitmez'})};
  const placeRow=(c,s,pick)=>item({lead:thumb(s),title:el('span',{},el('b',{textContent:s.tr}),placeLine(c,s)),onclick:()=>pick({t:'yer',id:s.id}),end:null});
  const stationRow=(c,k,i,pick)=>{const a=around(c,k,i).slice(0,2),b=item({lead:'metro',title:el('span',{},el('b',{},...lines(c,i),c.s[i][1])),ru:c.s[i][0],sub:c.s[i][6]?'Kapalı, tren durmaz':a.length?'Yakınında: '+a.map(x=>x[0].tr).join(', '):'',end:null,onclick:()=>pick({t:'ist',i})});b.disabled=!!c.s[i][6];return b};
  const hubRow=(h,pick)=>item({lead:h.bus?'otobus':'metro',title:h.tr,ru:h.ru,sub:h.bus?'Metro ve otobüsle':'Metroyla gidilir',end:null,onclick:()=>pick({t:'hub',id:h.id})});
  const anyRow=(c,k,p,pick)=>p.t==='yer'?placeRow(c,byId[p.id],pick):p.t==='hub'?hubRow(HUB.find(h=>h.id===p.id),pick):stationRow(c,k,p.i,pick);

  const dialog=(label,cls,...kids)=>{const d=el('dialog',{className:'pickd '+cls,ariaLabel:label},el('div',{className:'phead'},el('h2',{textContent:label}),el('button',{className:'round',ariaLabel:'Kapat',onclick:()=>d.close()},icon('kapat'))),...kids);
    const off=()=>d.close();addEventListener('hashchange',off,{once:true});d.onclose=()=>{removeEventListener('hashchange',off);d.remove()};document.body.append(d);d.showModal();return d};
  function picker(key){
    const k=MEM.city,c=M[k],[box,q]=search('Yer veya istasyon adı yaz'),list=el('div',{className:'plist'}),city=places.filter(s=>s.city===k),hubs=HUB.filter(h=>h.city===k);
    const pick=p=>{d.close();choose(key,p)};
    const S=c.s.map((s,i)=>i).filter(i=>c.group[i]===i).map(i=>[i,norm(c.s[i][1]+' '+c.s[i][0]),norm(c.s[i][1])]);
    const fill=()=>{const w=norm(q.value);list.scrollTop=0;
      if(!q.value.trim()){const r=recent(k).filter(p=>known(p,k));
        list.replaceChildren(...[key==='a'?group(item({lead:'konum',title:'Bulunduğum yer',sub:'Telefonun konumundan bulunur',end:null,onclick:()=>pick(HERE)})):null,
          ...(r.length?[el('h2',{textContent:'Son seçtiklerin'}),group(...r.map(p=>anyRow(c,k,p,pick)))]:[]),
          el('h2',{textContent:'Havalimanı'}),group(...hubs.map(h=>hubRow(h,pick))),el('h2',{textContent:'Gezilecek yerler'}),group(...city.map(s=>placeRow(c,s,pick))),el('p',{className:'foot',textContent:'Metro istasyonlarını yukarıya adını yazarak bulabilirsin.'})].filter(Boolean));return}
      const has=t=>w&&norm(t).includes(w),h=hubs.filter(x=>has(x.tr+' '+x.ru)),p=city.filter(s=>has(s.tr+' '+s.ru)),st=S.filter(x=>w&&x[1].includes(w)).sort((a,b)=>b[2].startsWith(w)-a[2].startsWith(w)).slice(0,12);
      list.replaceChildren(...[h.length+p.length?group(...h.map(x=>hubRow(x,pick)),...p.map(s=>placeRow(c,s,pick))):null,...(st.length?[el('h2',{textContent:'Metro istasyonları'}),group(...st.map(x=>stationRow(c,k,x[0],pick)))]:[]),
        h.length+p.length+st.length?null:el('p',{className:'soft',textContent:`${CITY.find(x=>x[0]===k)[1]} için bu adla bir yer veya istasyon yok.`})].filter(Boolean))};
    q.oninput=fill;const d=dialog(key==='a'?'Nereden?':'Nereye?','',box,list);fill();
  }
  // the whole network, for the curious: a tap tells what a station is near to
  function mapDialog(sel){
    const k=MEM.city,c=M[k],card=el('div',{className:'spotbox'}),pick=(key,i)=>{d.close();choose(key,{t:'ist',i})};let S={...sel};
    const shut=()=>{card.replaceChildren();S={...sel};mp.ask()};
    const mp=map(c,()=>S,i=>{const a=around(c,k,i).slice(0,4);S={...sel,a:i};mp.ask();
      card.replaceChildren(el('div',{className:'spot'},el('p',{},...lines(c,i),el('b',{textContent:c.s[i][1]}),el('small',{lang:'ru',textContent:c.s[i][0]})),
        el('p',{className:'soft',textContent:c.s[i][6]?'Onarım için kapalı, tren durmaz.':a.length?'Yürüyerek: '+a.map(([s,m])=>`${s.tr} (${walkMin(m)} dk)`).join(', '):'Rehberdeki yerlerden hiçbiri bu istasyona yakın değil.'}),
        c.s[i][6]?null:el('div',{className:'two'},el('button',{className:'alt',textContent:'Buradan başla',onclick:()=>pick('a',i)}),el('button',{className:'go',textContent:'Buraya git',onclick:()=>pick('b',i)}))))},shut);
    const d=dialog('Metro haritası','wide',el('p',{className:'soft',textContent:sel.path?'Yolun koyu renkle çizildi. Bir istasyona dokununca yakınındaki yerler çıkar.':'Bir istasyona dokun, yakınındaki yerleri gör.'}),
      el('div',{className:'mwrap'},mp.cv,el('div',{className:'tools'},el('div',{className:'pad'},...[['sigdir','Hepsini sığdır',()=>mp.fit()],['arti','Yakınlaştır',()=>mp.zoom(1.7)],['eksi','Uzaklaştır',()=>mp.zoom(1/1.7)]].map(([i,l,f])=>el('button',{ariaLabel:l,onclick:f},icon(i))))),card));
  }

  // one numbered step; color paints the rail beside a ride
  const step=(lead,head,...k)=>el('li',{},lead,el('div',{className:'sbody'},el('b',{className:'shead'},...[head].flat()),...k.filter(Boolean)));
  const dot=n=>el('span',{className:'sdot'},icon(n));
  const station=i=>el('span',{className:'st'},el('b',{textContent:name(i)[1]}),el('small',{lang:'ru',textContent:name(i)[0]}));
  const walkStep=(head,m,...k)=>step(dot('yuru'),head,el('p',{className:'soft',textContent:`Yaklaşık ${walkMin(m)} dk`}),...k);
  // the surface ring of Moscow has its own gates, every other change stays inside the metro
  const change=(c,from,to)=>{const mcc=[from,to].some(i=>c.s[i][4]==='14');return step(dot('degis'),'Aktarma yap',
    el('p',{},mcc?'Trenden in. Tabelada ':'Trenden in, dışarı çıkma. Tabelada ',ru(name(to)[0]),' ve ',chip(c,c.line[to]),mcc?'yazan yolu izle.':'yazan geçidi izle.'),
    mcc?el('p',{className:'soft',textContent:'Bu hat yer üstünde ve turnikesi ayrıdır. Dışarıda biraz yürüyebilirsin, kartını yeniden okut.'}):c.s[from][0]!==c.s[to][0]?el('p',{className:'soft',textContent:`Yeni istasyonun adı ${name(to)[1]}.`}):null)};
  function ride(c,k,L){
    const l=c.h[L.li],col=COLOR[k][l.n],h=heading(c,L),n=L.st.length-1,sign=h??L.st[1],lead=el('span',{className:'sdot line',textContent:l.n,style:`background:${l.c};color:${inkOn(l.c)}`});
    const li=step(lead,`${l.n} numaralı ${col?col+' ':''}hatta bin`,el('p',{className:'soft'},'Bineceğin istasyon: ',el('b',{textContent:name(L.st[0])[1]})),
      el('div',{className:'sign',style:`background:${l.c};color:${inkOn(l.c)}`},el('small',{textContent:h!=null?'Tabelada bu yönü ara':'Halka hat. Sıradaki durağı bu olan trene bin'}),el('b',{lang:'ru',textContent:'→ '+name(sign)[0]}),el('small',{textContent:name(sign)[1]})),
      el('details',{className:'stops'},el('summary',{},`${n} durak git`,el('span',{className:'go-on'},icon('ileri'))),el('ol',{},...L.st.slice(1).map((i,j)=>el('li',{className:j===n-1?'last':''},name(i)[1],el('small',{lang:'ru',textContent:name(i)[0]}))))),
      el('div',{className:'off'},el('small',{textContent:'Burada in'}),station(L.st.at(-1))));
    li.style.setProperty('--rail',l.c);li.className='rides';return li;
  }
  const night=()=>{const d=new Date(),m=d.getHours()*60+d.getMinutes();return m>=30&&m<330};
  function answer(c,k){
    const A=MEM.a[k],B=MEM.b[k];
    if(lost(A)||lost(B)){
      if(where==='ara')return[el('div',{className:'card wait',role:'status'},el('span',{className:'spin'}),el('span',{textContent:'Nerede olduğun bulunuyor.'}))];
      return[el('div',{className:'card'},el('h2',{textContent:'Nereden başlıyorsun?'}),el('p',{className:'soft',textContent:where==='uzak'?`Telefonun konumu ${CITY.find(x=>x[0]===k)[1]} dışında görünüyor. Yakınındaki bir yeri veya istasyonu seç.`:where==='yok'?'Telefonun konumu alınamadı. Yakınındaki bir yeri veya istasyonu seç.':'Yakınındaki bir yeri veya istasyonu seç.'}),
        el('button',{className:'go',textContent:lost(A)?'Başlangıcı seç':'Varışı seç',onclick:()=>picker(lost(A)?'a':'b')}),el('button',{className:'alt',onclick:locate},icon('konum'),'Konumu yeniden dene'))];
    }
    const a=real(A),b=real(B),same=JSON.stringify(A)===JSON.stringify(B),info=(t,...x)=>[el('div',{className:'card'},el('p',{textContent:t}),...x)];
    if(same)return info('Başlangıç ve varış aynı yer.');
    for(const p of[A,B])if(p.t==='yer'&&!BUS[p.id]&&!doors(c,p).length)return info(`${title(p)} için metro yok, istasyonlar çok uzakta.`,el('button',{className:'alt',textContent:'Yer hakkında bilgi',onclick:()=>go('yer/'+p.id)}));
    const at=p=>p.t==='ben'?[p.lat,p.lon]:p.t==='ist'?c.s[p.i].slice(2,4):[byId[p.id].lat,byId[p.id].lon];
    const straight=a.bus||b.bus?1e9:km(...at(a.p),...at(b.p))*1350,r=trip(c,a.p,b.p),onFoot=Math.round(straight/PACE);
    const mapBtn=B.t==='yer'?el('button',{className:'alt',onclick:()=>toMap(byId[B.id])},icon('harita'),'Yeri haritada göster'):null;
    const walk=()=>[el('div',{className:'card'},el('h2',{textContent:'Metroya gerek yok'}),el('p',{textContent:`${title(B)} yürüyerek yaklaşık ${Math.max(1,onFoot)} dk.`}),mapBtn)];
    if(!r)return straight<4000?walk():info('Bu iki yer arasında metro yolu bulunamadı.');
    const total=Math.max(5,Math.round(r.total/5)*5),n=r.legs.length-1,out=[];
    if(onFoot<=20&&onFoot<=r.total)out.push(...walk(),el('h2',{textContent:'Yine de metroyla gitmek istersen'}));
    if(night())out.push(el('p',{className:'note warn',textContent:'Metro gece çalışmaz. Yaklaşık 05.30 ile 01.00 arasında açıktır.'}));
    const S=[],L=r.legs;
    if(a.bus)S.push(step(dot('otobus'),`Önce ${name(L[0].st[0])[1]} metrosuna git`,el('p',{className:'soft',textContent:`${title(A)} ile bu istasyon arasında metro yok. Otobüs: ${a.bus.match(/\d+\S* veya \S+/)[0]}.`})));
    else if(A.t!=='ist'&&A.t!=='hub')S.push(walkStep(`${name(r.first)[1]} istasyonuna yürü`,r.ma,el('p',{className:'soft'},'Tabelada: ',ru(name(r.first)[0]))));
    if(L[0].st[0]!==r.first)S.push(change(c,r.first,L[0].st[0]));
    L.forEach((x,j)=>{if(j)S.push(L[j-1].st.at(-1)===x.st[0]?step(dot('degis'),'Tren değiştir',el('p',{textContent:'Aynı istasyonda diğer yöne giden trene geç.'})):change(c,L[j-1].st.at(-1),x.st[0]));S.push(ride(c,k,x))});
    if(L.at(-1).st.at(-1)!==r.last)S.push(change(c,L.at(-1).st.at(-1),r.last));
    if(b.bus)S.push(step(dot('otobus'),'Otobüse geç',el('p',{textContent:b.bus})));
    else if(B.t==='yer')S.push(walkStep(INNER.includes(B.id)?'Kremlin girişine yürü':`Yürü: ${title(B)}`,r.mb,INNER.includes(B.id)?el('p',{className:'soft'},`${title(B)} Kremlin'in içinde. Ziyaretçi girişi Kutafya Kulesi: `,ru('Кутафья башня')):null,mapBtn));
    else if(B.t==='ben')S.push(walkStep('Varış noktana yürü',r.mb));
    S.push(step(dot('tamam'),'Vardın'));
    const path=[...new Set(L.flatMap(x=>x.st))];
    out.push(el('div',{className:'card'},el('p',{className:'total'},el('b',{textContent:`Yaklaşık ${total} dk`}),el('span',{textContent:(n?`${n} aktarma`:'Aktarma yok')+(a.bus||b.bus?', otobüs hariç':'')})),el('ol',{className:'way2'},...S)),
      el('button',{className:'alt',onclick:()=>mapDialog({a:L[0].st[0],b:L.at(-1).st.at(-1),legs:L,path})},icon('metro'),'Bu yolu metro haritasında göster'),
      el('p',{className:'foot',textContent:'Süreler tahmindir, bekleme biraz değiştirebilir.'}));
    return out;
  }

  function paint(){
    const k=MEM.city,c=M[k],A=MEM.a[k],B=MEM.b[k];
    const field=(key,label,p,empty)=>el('button',{className:`fld ${key}`,onclick:()=>picker(key)},el('small',{textContent:label}),el('b',{className:p?'':'empty',textContent:p?title(p):empty}));
    const swap=B?el('button',{className:'round',ariaLabel:'Yönü değiştir',onclick:()=>{[MEM.a[k],MEM.b[k]]=[B,A];paint()}},icon('degis')):null;
    const clear=B?el('button',{className:'round',ariaLabel:'Yolu temizle',onclick:()=>{MEM.a[k]=HERE;delete MEM.b[k];where='';paint()}},icon('kapat')):null;
    const first=[HUB.find(h=>h.city===k)];
    root.replaceChildren(...[el('div',{className:'seg',role:'group',ariaLabel:'Şehir'},...CITY.map(([q,t])=>{const b=el('button',{textContent:t,onclick:()=>{MEM.city=q;where='';if(MEM.b[q]&&lost(MEM.a[q]))locate();else paint()}});b.setAttribute('aria-pressed',q===k);return b})),
      el('div',{className:'card trip2'},el('div',{className:'grow'},field('a','Nereden',A),field('b','Nereye',B,'Yer veya istasyon seç')),swap?el('div',{className:'side'},clear,swap):null),
      ...(B?answer(c,k):[el('h2',{textContent:'Nereye gitmek istiyorsun?'}),el('p',{className:'soft',textContent:'Birine dokun, hangi metroya bineceğini ve nerede ineceğini adım adım gör.'}),
        group(...FIRST[k].map(id=>placeRow(c,byId[id],p=>choose('b',p))),...first.map(h=>hubRow(h,p=>choose('b',p)))),el('button',{className:'go',onclick:()=>picker('b')},icon('ara'),'Başka yer veya istasyon ara')]),
      el('h2',{textContent:'Yardım'}),
      B?null:group(item({lead:'metro',title:'Metro haritası',sub:'İstasyona dokun, yakınındaki yerleri gör',onclick:()=>mapDialog({})})),
      foldBox('Metroya nasıl binilir?','',el('ol',{className:'num'},...['İstasyona gir. Dışarıdaki işareti büyük bir М harfidir.','Gişeden veya otomattan bilet ya da kart al, turnikede okut. Çıkarken yeniden okutmazsın.','Hattının numarasını ve rengini izle. Buradaki renkler tabeladakilerle aynıdır.','Peronda yön tabelasına bak. Uygulamanın gösterdiği Rusça adı bul, o taraftaki trene bin.','Durakları say, ineceğin istasyonun adını duvarda gör ve in.','Sokağa çıkış için выход yazısını izle.'].map(t=>el('li',{},el('span',{textContent:t}))))),
      foldBox('Ücret ve kapanışlar','',...c.n.map(t=>el('p',{textContent:t})),el('p',{className:'foot',textContent:`Bilgiler ${M.date||''} tarihli, değişebilir.`}))].filter(Boolean));
  }
  // coming back later: the person has moved, so an old position is looked up again
  const k=MEM.city,fresh=autorun;autorun=false;
  for(const m of[MEM.a,MEM.b])if(m[k]?.t==='ben'&&Date.now()-(m[k].at||0)>12e4)m[k]=HERE;
  paint();
  if(fresh)requestAnimationFrame(()=>scrollTo(0,0));
  if(MEM.b[k]&&(lost(MEM.a[k])||lost(MEM.b[k]))&&(fresh||where!=='uzak'))queueMicrotask(locate);
  return root;
}
