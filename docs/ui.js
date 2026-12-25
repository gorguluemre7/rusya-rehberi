// Shared building blocks of the screens: elements, line icons, grouped lists, folding sections.
export const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k.flat().filter(x=>x!=null&&x!==false));return e};
const I={
  rehber:'<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  plan:'<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  harita:'<path d="m9 4.5-5.5 2v13l5.5-2 6 2 5.5-2v-13l-5.5 2zM9 4.5v13M15 6.5v13"/>',
  metro:'<rect x="5" y="3.5" width="14" height="13.5" rx="3.5"/><path d="M5 11h14M8.5 17l-2 3.5M15.5 17l2 3.5M9 14h.01M15 14h.01"/>',
  daha:'<path d="M4 7h16M4 12h16M4 17h16"/>',
  kamera:'<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H8l1.5-2h5L16 6h1.5A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z"/><circle cx="12" cy="12.5" r="3.5"/>',
  galeri:'<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m4 17 5-4.5 3.5 3 3-2.5 5 4"/>',
  ara:'<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  geri:'<path d="m14.5 5-7 7 7 7"/>',ileri:'<path d="m9.5 6 6 6-6 6"/>',
  konum:'<path d="M20.5 3.5 3.5 10.5l7.5 2.5 2.5 7.5z"/>',
  yer:'<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  ses:'<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  dur:'<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>',
  tamam:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',kapat:'<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
  degis:'<path d="M8 4v15.5M4.5 16 8 19.5l3.5-3.5M16 20V4.5M12.5 8 16 4.5 19.5 8"/>',
  arti:'<path d="M12 5v14M5 12h14"/>',eksi:'<path d="M5 12h14"/>',
  sigdir:'<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>',
  bilgi:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5h.01"/>',
  telefon:'<path d="M5 4h4l1.5 5-2.3 1.5a12 12 0 0 0 5.3 5.3L15 13.5l5 1.5v4a1.5 1.5 0 0 1-1.5 1.5C10.5 20.5 3.5 13.5 3.5 5.5A1.5 1.5 0 0 1 5 4z"/>',
  cumle:'<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5zM8 8.5h8M8 12h5"/>',
  kur:'<path d="M4 8.5h14.5M15 5l3.5 3.5L15 12M20 15.5H5.5M9 12l-3.5 3.5L9 19"/>',
  indir:'<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14"/>',yukle:'<path d="M12 15.5v-11M7.5 8.5 12 4l4.5 4.5M5 20h14"/>',
  yuru:'<circle cx="13" cy="4.5" r="1.5"/><path d="m8 21 3-6.5-1.5-3L11 7.5l3 .5 1.5 3 3 1M11 14.5l3 2 1 4.5M9.5 8.5l-2.5 2v2.5"/>',
  otobus:'<rect x="4.5" y="4" width="15" height="13.5" rx="2.5"/><path d="M4.5 11.5h15M7.5 17.5V20M16.5 17.5V20M8 14.5h.01M16 14.5h.01"/>',
  arac:'<path d="M4 16.5v-4l2-5.5A1.5 1.5 0 0 1 7.5 6h9A1.5 1.5 0 0 1 18 7l2 5.5v4zM4 12.5h16M6 16.5V19M18 16.5V19"/>',
  disari:'<path d="M13 4.5h6.5V11M19.5 4.5 11 13M17 14v4a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 4 18V8.5A1.5 1.5 0 0 1 5.5 7H10"/>',
  gor:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  sonra:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>'};
I.tren=I.metro;
export const icon=n=>{const s=el('span',{className:'ic',ariaHidden:'true'});s.setAttribute('aria-hidden','true');s.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${I[n]||''}</svg>`;return s};
export const group=(...k)=>el('div',{className:'group'},...k);
export const thumb=s=>s.img?el('img',{className:'thumb',src:'d/'+s.img,alt:'',loading:'lazy'}):el('span',{className:'thumb none'},icon('yer'));
// one line of a grouped list; lead is an icon name or an element
export const item=({lead,title,ru,sub,end,onclick,cls=''})=>el(onclick?'button':'div',{className:'item '+cls,...(onclick?{onclick}:{})},
  typeof lead==='string'?el('span',{className:'tile'},icon(lead)):lead,
  el('span',{className:'grow'},title instanceof Node?title:el('b',{textContent:title}),ru?el('small',{lang:'ru',textContent:ru}):null,sub?el('small',{textContent:sub}):null),
  end===undefined?(onclick?el('span',{className:'go-on'},icon('ileri')):null):end);
export const act=(ic,label,onclick,cls='')=>el('button',{className:'act '+cls,onclick},icon(ic),el('span',{textContent:label}));
export const foldBox=(title,sub,...k)=>el('details',{className:'card fold'},el('summary',{},el('span',{className:'grow'},el('b',{textContent:title}),sub?el('small',{textContent:sub}):null),el('span',{className:'go-on'},icon('ileri'))),...k);
export const search=label=>{const q=el('input',{type:'search',placeholder:label,ariaLabel:label,autocomplete:'off'});return [el('label',{className:'search'},icon('ara'),q),q]};
