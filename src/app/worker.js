import * as ort from './vendor/ort.wasm.min.mjs';
ort.env.wasm.numThreads=1;
let boot;
async function load(){
  const D=await(await fetch('guide.json')).json();
  const get=async n=>{const r=await fetch('d/'+n);if(!r.ok)throw Error('eksik '+n);return new Uint8Array(await r.arrayBuffer())};
  const join=async names=>{const f=names.map(n=>D.files.find(x=>x.n===n)),b=new Uint8Array(f.reduce((a,x)=>a+x.s,0));let o=0;for(const x of f){b.set(await get(x.n),o);o+=x.s}return b};
  ort.env.wasm.wasmBinary=(await join(D.wasm)).buffer;
  const s=await ort.InferenceSession.create(await join(D.model),{executionProviders:['wasm']});
  return {D,s,V:new Int8Array((await get(D.index)).buffer),T:new Int8Array((await get(D.text)).buffer)};
}
const M=[.48145466,.4578275,.40821073],S=[.26862954,.26130258,.27577711];
onmessage=async e=>{try{
  boot??=load();const {D,s,V,T}=await boot,d=e.data,n=224*224,x=new Float32Array(3*n);
  for(let i=0;i<n;i++)for(let c=0;c<3;c++)x[c*n+i]=(d[i*4+c]/255-M[c])/S[c];
  const q=(await s.run({x:new ort.Tensor('float32',x,[1,3,224,224])})).e.data;
  const cos=(A,r)=>{let a=0,b=0;const o=r*512;for(let k=0;k<512;k++){const v=A[o+k];a+=v*q[k];b+=v*v}return a/Math.sqrt(b)};
  const best={};
  for(let r=0;r<D.refs.length;r++)(best[D.refs[r]]??=[]).push(cos(V,r));
  // score: average of the three closest reference photos, plus how well the place's description fits the photo
  const top=Object.entries(best).map(([i,v])=>{v.sort((a,b)=>b-a);const t=v.slice(0,3);return{id:D.sights[i].id,p:t.reduce((a,b)=>a+b)/t.length+D.tw*cos(T,+i)}}).sort((a,b)=>b.p-a.p).slice(0,3);
  postMessage({top});
}catch(err){boot=null;postMessage({err:String(err?.message||err)})}};
