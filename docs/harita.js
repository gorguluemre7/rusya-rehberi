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

// pins: [{lat,lon,label,cls,title,pick}]   lines: [{pts:[[lat,lon]...],walk,dim,label,pick}] solid when it follows real streets, dashed otherwise
// turns: [{lat,lon,label}] numbered corners of the route being read   focus: points to fit instead of all pins
// pins[].face(element) dresses the pin and may be called again   inset(): height in pixels covered at the top and the bottom
export async function mount(box,{H,area,pins,lines=[],turns=[],focus,pos,inset,onTap}){
  await loadLibs();if(!box.isConnected)return null;
  const L=window.L,dark=matchMedia('(prefers-color-scheme: dark)').matches,p=await pack(H,area);if(!box.isConnected)return null;
  const m=L.map(box,{zoomControl:false,minZoom:10,maxZoom:18,attributionControl:true});
  m.attributionControl.setPrefix('');
  m.setView(CENTER[area].slice(0,2),CENTER[area][2]);
  if(p)window.protomapsL.leafletLayer({url:p,flavor:dark?'dark':'light',lang:'ru',maxDataZoom:15,devicePixelRatio:Math.min(2,devicePixelRatio||1),attribution:'© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>, Protomaps'}).addTo(m);
  const col=dark?'#55cda7':'#0b6249',tags=[];
  for(const l of lines){if(l.pts.length<2)continue;
    if(l.walk)L.polyline(l.pts,{color:dark?'#101916':'#fff',weight:l.dim?6:9,opacity:l.dim?.5:.9,interactive:false}).addTo(m);
    L.polyline(l.pts,{color:col,weight:l.walk?(l.dim?3:5):3,opacity:l.dim?.4:l.walk?.95:.75,dashArray:l.walk?null:'3 9',interactive:false}).addTo(m);
    if(!l.label)continue;
    const seg=l.pts.slice(1).map((p,i)=>m.distance(l.pts[i],p));let half=seg.reduce((a,b)=>a+b,0)/2,i=0;while(i<seg.length-1&&half>seg[i])half-=seg[i++];
    const k=seg[i]?half/seg[i]:0,at=l.pts[i].map((v,n)=>v+(l.pts[i+1][n]-v)*k),e=document.createElement('span');e.className='dtag';e.textContent=l.label;
    const g=L.marker(at,{icon:L.divIcon({className:'pinbox',html:e,iconSize:[88,44],iconAnchor:[44,22]}),title:l.label,alt:l.label,zIndexOffset:-500});if(l.pick)g.on('click',l.pick);tags.push([g,l.pts]);
  }
  // a distance is shown only where its line is long enough on the screen to carry it and it covers no other distance
  const tidy=()=>{const put=[];for(const [g,p] of tags){const b=L.latLngBounds(p),s=m.latLngToContainerPoint(b.getNorthWest()).distanceTo(m.latLngToContainerPoint(b.getSouthEast())),c=m.latLngToContainerPoint(g.getLatLng());
    if(s>60&&!put.some(q=>Math.abs(q.x-c.x)<66&&Math.abs(q.y-c.y)<28)){put.push(c);g.addTo(m)}else g.remove()}};
  for(const q of pins){
    const e=document.createElement('span');q.face(e);
    L.marker([q.lat,q.lon],{icon:L.divIcon({className:'pinbox',html:e,iconSize:[44,44],iconAnchor:[22,22]}),title:q.title,alt:q.title,zIndexOffset:q.z||0}).on('click',q.pick).addTo(m);
  }
  for(const q of turns){const e=document.createElement('span');e.className='turn';e.textContent=q.label;L.marker([q.lat,q.lon],{icon:L.divIcon({className:'pinbox',html:e,iconSize:[28,28],iconAnchor:[14,14]}),interactive:false,zIndexOffset:900}).addTo(m)}
  let me;const setPos=(q)=>{me?.remove();if(q)me=L.marker([q.lat,q.lon],{icon:L.divIcon({className:'pinbox',html:'<span class="me"></span>',iconSize:[24,24],iconAnchor:[12,12]}),interactive:false,zIndexOffset:2000}).addTo(m)};setPos(pos);
  let ready=false; // the first placement must not animate: a running zoom would swallow the move to a chosen pin
  const room=()=>{const i=inset?.()||{top:0,bottom:0};return{paddingTopLeft:[36,i.top+26],paddingBottomRight:[62,i.bottom+34]}};
  const to=(lat,lon,z=Math.max(16,m.getZoom()))=>{const i=inset?.()||{top:0,bottom:0};m.setView(m.unproject(m.project([lat,lon],z).add([0,(i.bottom-i.top)/2]),z),z,{animate:!m._animatingZoom&&ready})};
  const fit=animate=>{if(focus?.length>1)m.fitBounds(focus,{...room(),maxZoom:18,animate});else if(pins.length>1)m.fitBounds(pins.map(q=>[q.lat,q.lon]),{...room(),maxZoom:16,animate});else if(pins.length)to(pins[0].lat,pins[0].lon,16)};
  fit(false);tidy();m.on('zoomend',tidy);m.on('click',e=>onTap?.(e.latlng.lat,e.latlng.lng));
  setTimeout(()=>ready=true);
  const ro=new ResizeObserver(()=>m.invalidateSize());ro.observe(box);
  return {fit,setPos,base:!!p,to,zoom:d=>m.setZoom(m.getZoom()+d),kill:()=>{ro.disconnect();m.stop();m._animatingZoom=false;m.remove()}};
}
