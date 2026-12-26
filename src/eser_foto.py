# Adds the photos of museum works to docs/ (run after choosing new ones, then yenile.py). Works are kept whole, not cropped to one shape.
# usage: python3 eser_foto.py IMAGES_DIR   (choices, authors and licences: eser_foto_secim.json; images: IMAGES_DIR/**/<foto>.jpg)
import json,sys,os,io,glob,hashlib
from PIL import Image,ImageOps
SRC=os.path.dirname(os.path.abspath(__file__));DOCS=SRC+'/../docs'
D=json.load(open(DOCS+'/guide.json'));C=json.load(open(SRC+'/eser_foto_secim.json'));OUT=SRC+'/eser_foto.json'
F=json.load(open(OUT)) if os.path.exists(OUT) else {};old={f['img'] for f in F.values()}
P={os.path.basename(p)[:-4]:p for p in glob.glob(sys.argv[1]+'/**/*.jpg',recursive=True)}
CROP=dict(belka=(0,0,.58,1),at_zirhi=(0,.05,.52,1))  # the part of the photo that shows the work
for k,c in C.items():
    if c['foto'] not in P:assert k in F,k;continue
    m=ImageOps.exif_transpose(Image.open(P[c['foto']])).convert('RGB')
    if k in CROP:a,b,e,d=CROP[k];m=m.crop((int(a*m.width),int(b*m.height),int(e*m.width),int(d*m.height)))
    m.thumbnail((960,960),Image.LANCZOS);f=io.BytesIO();m.save(f,'JPEG',quality=78,progressive=True)
    b=f.getvalue();h=hashlib.sha256(b).hexdigest();n=h[:12]+'.jpg';open(f'{DOCS}/d/{n}','wb').write(b)
    if all(x['n']!=n for x in D['files']):D['files'].append(dict(n=n,s=len(b),h=h))
    F[k]=dict(img=n,credit=c['kaynak']+(' (kırpıldı)' if k in CROP else ' (küçültüldü)'),src=c['src'])
F={k:v for k,v in F.items() if k in C};now={f['img'] for f in F.values()}
for n in old-now:os.remove(f'{DOCS}/d/{n}')
D['files']=[x for x in D['files'] if x['n'] not in old-now]
json.dump(F,open(OUT,'w'),ensure_ascii=False,indent=1);json.dump(D,open(DOCS+'/guide.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(F),'foto',round(sum(x['s'] for x in D['files'] if x['n'] in now)/1e6,1),'MB')
