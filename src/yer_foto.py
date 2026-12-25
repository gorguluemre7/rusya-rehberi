# Adds photos and recognition fingerprints for places in yerler.json, on top of the current docs/ (run once per new set, then yenile.py).
# usage: python3 yer_foto.py IMAGES_DIR ATTR.json WEIGHTS_s.pt   (choices: yer_foto_secim.json; images: IMAGES_DIR/*/<id>.jpg; attr: id -> [url,author,license,title])
import json,sys,os,io,glob,re,hashlib,numpy as np,onnxruntime as ort
from PIL import Image,ImageOps
SRC=os.path.dirname(os.path.abspath(__file__));DOCS=SRC+'/../docs';IMG,ATT,W=sys.argv[1:4]
D=json.load(open(DOCS+'/guide.json'));C=json.load(open(SRC+'/yer_foto_secim.json'));A=json.load(open(ATT))
P={os.path.basename(p)[:-4]:p for p in glob.glob(IMG+'/*/*.jpg')};im=lambda i:ImageOps.exif_transpose(Image.open(P[i])).convert('RGB')
def put(b,ext):
    h=hashlib.sha256(b).hexdigest();n=h[:12]+ext;open(f'{DOCS}/d/{n}','wb').write(b)
    if all(f['n']!=n for f in D['files']):D['files'].append(dict(n=n,s=len(b),h=h))
    return n
def lic(t):  # shortest correct name of the Creative Commons licence on the file page
    m=re.search(r'CC[ -](BY(?:-SA)?)[ -](\d\.\d)',t);return f'CC {m[1]} {m[2]}'
BOX=dict(kosmos_pavyon=(.55,0,1,.45));MID=dict(aleksandrinski=(.5,.75),arbat=(.5,.8))
F={}
for k,i in C['hero'].items():
    m=im(i)
    if k in BOX:a,b,c,d=BOX[k];m=m.crop((int(a*m.width),int(b*m.height),int(c*m.width),int(d*m.height)))
    f=io.BytesIO();ImageOps.fit(m,(900,600),Image.LANCZOS,centering=MID.get(k,(.5,.35))).save(f,'JPEG',quality=78,progressive=True)
    u,au,l,_=A[i];F[k]=dict(img=put(f.getvalue(),'.jpg'),credit=f"{au.lstrip('© ')}, {lic(l)}, Wikimedia Commons (kırpıldı)",src='https:'+u.split(':',1)[1],tani=k in C['ref'])
json.dump(F,open(SRC+'/yer_foto.json','w'),ensure_ascii=False,indent=1)
# fingerprints with the model that ships to the phone; preprocessing mirrors the web page
s=ort.InferenceSession(b''.join(open(f'{DOCS}/d/{n}','rb').read() for n in D['model']))
M=np.array([.48145466,.4578275,.40821073],'f4');S=np.array([.26862954,.26130258,.27577711],'f4')
def emb(i):
    x=((np.asarray(im(i).resize((224,224),Image.BICUBIC),'f4')/255-M)/S).transpose(2,0,1)[None];return s.run(None,{'x':x})[0][0]
import torch,open_clip
mm,_,_=open_clip.create_model_and_transforms('ViT-B-16',pretrained=W);tk=open_clip.get_tokenizer('ViT-B-16')
PR=["a photo of {}.","{}, Russia","a tourist photo of {}","{} in winter"];nz=lambda v:v/np.linalg.norm(v,axis=-1,keepdims=True)
with torch.inference_mode():TX={k:nz(torch.nn.functional.normalize(mm.encode_text(tk([p.format(t) for p in PR])),dim=-1).mean(0).numpy()) for k,t in C['metin'].items()}
E={k:np.stack([emb(i) for i in v]) for k,v in C['ref'].items()}
np.savez('/tmp/yer_foto_olcum.npz',lab=np.array([k for k,v in C['ref'].items() for _ in v]),au=np.array([A[i][1] for v in C['ref'].values() for i in v]),e=np.concatenate(list(E.values())),tk=np.array(list(TX)),t=np.stack(list(TX.values())))
q8=lambda V:np.round(V/np.abs(V).max(1,keepdims=True)*127).astype('i1')
V=[np.fromfile(f"{DOCS}/d/{D['index']}",'i1').reshape(-1,512)];T=[np.fromfile(f"{DOCS}/d/{D['text']}",'i1').reshape(-1,512)];have={x['id'] for x in D['sights']}
assert not have&set(E),'already added'
old=[D['index'],D['text']]
for k,v in E.items():
    D['refs']+=[len(D['sights'])]*len(v);D['sights'].append(dict(id=k));V.append(q8(v));T.append(q8(TX[k][None]))
D['index']=put(np.concatenate(V).tobytes(),'.bin');D['text']=put(np.concatenate(T).tobytes(),'.bin')
D['files']=[f for f in D['files'] if f['n'] not in old]
for n in old:os.remove(f'{DOCS}/d/{n}')
json.dump(D,open(DOCS+'/guide.json','w'),ensure_ascii=False,separators=(',',':'))
