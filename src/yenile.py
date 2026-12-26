# Rebuilds docs/ from the current docs/ without the photo and model sources: app shell, extra places, map packs.
# usage: python3 yenile.py M=moscow.pmtiles P=petersburg.pmtiles S=pushkin.pmtiles   (packs may be left out to keep the current ones)
import json,sys,os,shutil,hashlib,glob
SRC=os.path.dirname(os.path.abspath(__file__));DOCS=os.path.join(SRC,'..','docs');os.makedirs(DOCS+'/h',exist_ok=True)
D=json.load(open(DOCS+'/guide.json'));H=D.get('harita',{})
F=json.load(open(SRC+'/yer_foto.json'));at={s['id']:n for n,s in enumerate(D['sights'])};D['yerler']=[]
for i,c,t,r,a,o,x,l,n in json.load(open(SRC+'/yerler.json')):
    f=dict(F.get(i,{}));s=dict(id=i,city=c,tr=t,ru=r,lat=a,lon=o,year='',text=x,look=l,note=n);known=f.pop('tani',False);s.update(f)
    # places with fingerprints keep their slot in sights: refs and text vectors point to it
    if known:D['sights'][at[i]]=s
    else:D['yerler'].append(s)
assert all('tr' in s for s in D['sights'])
ids=[s['id'] for s in D['sights']+D['yerler']];assert len(ids)==len(set(ids))
# highlight works of the museums; photos are prepared once by eser_foto.py
EF=json.load(open(SRC+'/eser_foto.json'));D['eserler']=json.load(open(SRC+'/eserler.json'))
for k,m in D['eserler'].items():
    assert k in ids,k
    for e in m['eserler']:e.update(EF.get(e['id'],{}))
W=[e for m in D['eserler'].values() for e in m['eserler']];assert len(W)==len({e['id'] for e in W})
have={f['n'] for f in D['files']};assert all(e['img'] in have for e in W if 'img' in e)
D['yuru']=json.load(open(SRC+'/metro_yuru.json'));assert set(D['yuru'])==set(ids),'metro_yuru.py yeniden çalışmalı'
for a in sys.argv[1:]:
    k,p=a.split('=',1);b=open(p,'rb').read();H[k]=dict(files=[])
    for i in range(0,len(b),12_000_000):
        c=b[i:i+12_000_000];h=hashlib.sha256(c).hexdigest();n=h[:12]+'.bin';open(f'{DOCS}/h/{n}','wb').write(c);H[k]['files'].append(dict(n=n,s=len(c),h=h))
D['harita']={k:H[k] for k in 'MPS'};D['haritaTarih']='31 Mart 2026'
keep={f['n'] for p in H.values() for f in p['files']}
for p in glob.glob(DOCS+'/h/*'):
    if os.path.basename(p) not in keep:os.remove(p)
for p in glob.glob(SRC+'/app/*')+glob.glob(SRC+'/app/vendor/*'):
    if os.path.isfile(p) and not p.endswith('.wasm'):shutil.copy(p,os.path.join(DOCS,os.path.relpath(p,SRC+'/app')))
json.dump(D,open(DOCS+'/guide.json','w'),ensure_ascii=False,separators=(',',':'))
shell=sorted(p for p in glob.glob(DOCS+'/*.*')+glob.glob(DOCS+'/vendor/*') if os.path.isfile(p))
b=hashlib.sha256(b''.join(open(p,'rb').read() for p in shell)).hexdigest()[:10]
t=open(SRC+'/app/sw.js').read().replace('__BUILD__',b);open(DOCS+'/sw.js','w').write(t)
print(len(D['sights']),'+',len(D['yerler']),'yer;',{k:round(sum(f['s'] for f in v['files'])/1e6,1) for k,v in D['harita'].items()},'MB; sürüm',b)
