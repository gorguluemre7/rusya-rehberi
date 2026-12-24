import numpy as np,json,os,re,hashlib,shutil,sys,glob
from PIL import Image,ImageDraw,ImageOps
from guide_data import G
from extras import P,TEL,KON,NOT,KON_DATE
from metro import pack
OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp/w/site'; shutil.rmtree(OUT,ignore_errors=True); shutil.copytree('app',OUT); os.makedirs(OUT+'/d')
A=json.load(open('/tmp/gld/attr.json')); E=[];L=[];roots=[]
J={i:c for _,i,c in json.load(open('/tmp/gld/jobs.json'))}
for npz,root in (('/tmp/w/q_all.npz','/tmp/gld/img'),('/tmp/w/qm.npz','/tmp/gld/imgm')):
    if os.path.exists(npz):
        z=np.load(npz); E.append(z['e']);L+=[str(f) for f in z['f']];roots+=[root]*len(z['f'])
E=np.concatenate(E); extra=json.load(open('/tmp/gld/commons.json')) if os.path.exists('/tmp/gld/commons.json') else {}
A.update(extra); HERO=json.load(open('hero.json')); DROP=set(json.load(open('drop.json')))
files=[]
def put(b,ext):
    h=hashlib.sha256(b).hexdigest(); n=h[:12]+ext
    open(f'{OUT}/d/{n}','wb').write(b); files.append(dict(n=n,s=len(b),h=h)); return n
def chunks(p): b=open(p,'rb').read(); return [put(b[i:i+12_000_000],'.bin') for i in range(0,len(b),12_000_000)]
OLD={'kunstkamera','aurora','katerina','bolsoy'}
tz=np.load('/tmp/w/text.npz');TV={str(c):v for c,v in zip(tz['c'],tz['t'])}
sights=[];refs=[];V=[]
for g in G:
    ix=[i for i,f in enumerate(L) if f.split('/')[0]==g[0] and not (g[0] in OLD and roots[i].endswith('/img')) and J.get(f.split('/')[1][:-4],True) and f.split('/')[1][:-4] not in DROP]
    if not ix: print('atlandi',g[0]); continue
    hid=HERO.get(g[0]); hi=next((i for i in ix if L[i].endswith(f'/{hid}.jpg')),ix[0])
    im=ImageOps.exif_transpose(Image.open(f'{roots[hi]}/{L[hi]}')).convert('RGB'); im=ImageOps.fit(im,(900,600),centering=(.5,.35)); im.save('/tmp/w/t.jpg',quality=78)
    k=L[hi].split('/')[1][:-4]; a=A[k]; lic=a[2].split('(')[0].strip(); src='https:'+a[0].split(':',1)[1]
    n=len(sights); refs+=[n]*len(ix); V.append(E[ix])
    sights.append(dict(id=g[0],city=g[1],tr=g[2],ru=g[3],lat=g[4],lon=g[5],year=g[6],text=g[7],look=g[8],note=g[9],img=put(open('/tmp/w/t.jpg','rb').read(),'.jpg'),credit=f'{a[1]}, {lic}, Wikimedia Commons (kırpıldı)',src=src))
q8=lambda V:np.round(V/np.abs(V).max(1,keepdims=True)*127).astype('i1')
V=q8(np.concatenate(V)); TX=q8(np.stack([TV[s['id']] for s in sights]))
D=dict(thr=float(open('/tmp/w/thr.txt').read()),tw=.5,text=put(TX.tobytes(),'.bin'),cumle=P,tel=TEL,kon=KON,notlar=NOT,metro=pack(),tarih=KON_DATE,index=put(V.tobytes(),'.bin'),wasm=chunks('app/vendor/ort-wasm-simd-threaded.wasm'),model=chunks('/tmp/w/b16q.onnx'),refs=refs,sights=sights)
os.remove(OUT+'/vendor/ort-wasm-simd-threaded.wasm'); D['files']=files
json.dump(D,open(OUT+'/guide.json','w'),ensure_ascii=False,separators=(',',':'))
for s in (180,512):
    im=Image.new('RGB',(1024,1024),'#0c5f4a');d=ImageDraw.Draw(im)
    d.polygon([(512,120),(498,200),(526,200)],fill='#f2c14e')
    d.ellipse((352,300,672,600),fill='#f2c14e');d.polygon([(400,350),(512,190),(624,350)],fill='#f2c14e')
    d.rectangle((432,570,592,860),fill='white');d.rectangle((260,700,764,860),fill='white')
    d.pieslice((472,700,552,780),180,360,fill='#0c5f4a');d.rectangle((472,740,552,860),fill='#0c5f4a')
    im.resize((s,s),Image.LANCZOS).save(f'{OUT}/icon-{s}.png')
b=hashlib.sha256(b''.join(open(p,'rb').read() for p in sorted(glob.glob(OUT+'/*.*')))).hexdigest()[:10]
p=OUT+'/sw.js';t=open(p).read().replace('__BUILD__',b);open(p,'w').write(t);open(OUT+'/.nojekyll','w')
print(len(sights),'yer',len(refs),'ref',round(sum(f['s'] for f in files)/1e6),'MB')
