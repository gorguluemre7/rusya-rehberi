// Offline street map. City packs (OpenStreetMap data, Protomaps tiles) sit in their own cache; nothing here needs the network once a pack is in.
const PACKS='rehber-haritalar';
export const CENTER={M:[55.7525,37.6175,13],P:[59.938,30.32,13],S:[59.7155,30.395,14]};
export const AREA={M:'Moskova',P:'Petersburg',S:'Puşkin'};
export const areaOf=(city,lat,lon)=>city==='P'&&lat<59.76&&lon>30.3?'S':city;
const byName=async()=>new Set((await (await caches.open(PACKS)).keys()).map(r=>new URL(r.url).pathname.split('/').pop()));
export async function packState(H){
  const have=await byName(),o={};
  for(const k in H){const m=H[k].files.filter(f=>!have.has(f.n));o[k]={ready:!m.length,left:m.reduce((a,f)=>a+f.s,0),part:m.length<H[k].files.length}}
  return o;
}
async function sha(b){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('')}
export async function packDownload(H,k,onp){
  const c=await caches.open(PACKS),have=await byName(),all=H[k].files,total=all.reduce((a,f)=>a+f.s,0);
  let done=0;for(const f of all)if(have.has(f.n))done+=f.s;onp(done/total);
  for(const f of all){if(have.has(f.n))continue;
    for(let t=0;;t++){try{
      const r=await fetch('h/'+f.n,{cache:'no-store'});if(!r.ok)throw Error(r.status);
      const b=await r.arrayBuffer();if(await sha(b)!==f.h)throw Error('bozuk');
      await c.put('h/'+f.n,new Response(b,{headers:{'Content-Type':'application/octet-stream','Content-Length':b.byteLength}}));break
    }catch(e){if(e.name==='QuotaExceededError'||t>=2)throw e;await new Promise(r=>setTimeout(r,1000*(t+1)))}}
    done+=f.s;onp(done/total)}
  // drop pieces of older packs only once this one is complete
  const keep=new Set(Object.values(H).flatMap(p=>p.files.map(f=>f.n)));
  for(const r of await c.keys())if(!keep.has(new URL(r.url).pathname.split('/').pop()))await c.delete(r);
  if(navigator.storage?.persist)await navigator.storage.persist().catch(()=>{});
}
export async function packDelete(H,k){const c=await caches.open(PACKS),n=new Set(H[k].files.map(f=>f.n));for(const r of await c.keys())if(n.has(new URL(r.url).pathname.split('/').pop()))await c.delete(r);if(held.k===k)held={}}
let held={};
async function pack(H,k){
  if(held.k===k)return held.p;
  held={};const c=await caches.open(PACKS),f=H[k].files,b=new Uint8Array(f.reduce((a,x)=>a+x.s,0));let o=0;
  for(const x of f){const r=await c.match('h/'+x.n);if(!r)return null;b.set(new Uint8Array(await r.arrayBuffer()),o);o+=x.s}
  const p=new window.pmtiles.PMTiles({getKey:()=>k+f[0].n,getBytes:async(s,l)=>({data:b.slice(s,s+l).buffer})});
  held={k,p};return p;
}
let libs;
const script=s=>new Promise((ok,no)=>document.head.append(Object.assign(document.createElement('script'),{src:'vendor/'+s,onload:ok,onerror:()=>no(Error(s))})));
export const loadLibs=()=>libs??=(async()=>{
  document.head.append(Object.assign(document.createElement('link'),{rel:'stylesheet',href:'vendor/leaflet.css'}));
  await script('leaflet.js');await script('pmtiles.js');await script('protomaps-leaflet.js');
})().catch(e=>{libs=null;throw e});

// pins: [{lat,lon,label,cls,title,pick}]   line: [[lat,lon]...] visiting order, never a walking route
export async function mount(box,{H,area,pins,line,pos,onTap}){
  await loadLibs();if(!box.isConnected)return null;
  const L=window.L,dark=matchMedia('(prefers-color-scheme: dark)').matches,p=await pack(H,area);if(!box.isConnected)return null;
  const m=L.map(box,{zoomControl:false,minZoom:10,maxZoom:18,attributionControl:true});
  m.attributionControl.setPrefix('');
  m.setView(CENTER[area].slice(0,2),CENTER[area][2]);
  if(p)window.protomapsL.leafletLayer({url:p,flavor:dark?'dark':'light',lang:'ru',maxDataZoom:15,devicePixelRatio:Math.min(2,devicePixelRatio||1),attribution:'© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>, Protomaps'}).addTo(m);
  if(line?.length>1)L.polyline(line,{color:dark?'#4cc39f':'#0c5f4a',weight:3,opacity:.75,dashArray:'3 9',interactive:false}).addTo(m);
  for(const q of pins){
    const e=document.createElement('span');e.className='pin '+(q.cls||'');e.textContent=q.label;
    L.marker([q.lat,q.lon],{icon:L.divIcon({className:'pinbox',html:e,iconSize:[44,44],iconAnchor:[22,22]}),title:q.title,alt:q.title,zIndexOffset:q.z||0}).on('click',q.pick).addTo(m);
  }
  let me;const setPos=(q)=>{me?.remove();if(q)me=L.marker([q.lat,q.lon],{icon:L.divIcon({className:'pinbox',html:'<span class="me"></span>',iconSize:[24,24],iconAnchor:[12,12]}),interactive:false,zIndexOffset:2000}).addTo(m)};setPos(pos);
  const fit=()=>{if(pins.length>1)m.fitBounds(pins.map(q=>[q.lat,q.lon]),{padding:[34,34],maxZoom:16});else if(pins.length)m.setView([pins[0].lat,pins[0].lon],16)};
  fit();m.on('click',e=>onTap?.(e.latlng.lat,e.latlng.lng));
  const ro=new ResizeObserver(()=>m.invalidateSize());ro.observe(box);
  return {fit,setPos,base:!!p,to:(lat,lon,z)=>m.setView([lat,lon],z||Math.max(16,m.getZoom())),zoom:d=>m.setZoom(m.getZoom()+d),kill:()=>{ro.disconnect();m.stop();m._animatingZoom=false;m.remove()}};
}
