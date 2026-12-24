import sys,os,random,re,json,threading,csv
sys.path.insert(0,'/home/user/work')
from sights import S,D
from concurrent.futures import ThreadPoolExecutor
import urllib3,bisect,ssl
px=os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
ca=os.path.expanduser('~/.ccr/ca-bundle.crt')
H=urllib3.ProxyManager(px,maxsize=40,ca_certs=ca) if px else urllib3.PoolManager(maxsize=40,ca_certs=ca)
want={str(v):(k,70) for k,v in S.items()}; want.update({str(v):(k,14) for k,v in D.items()})
ids=[];lab={}
with open('/tmp/gld/train.csv') as f:
    next(f)
    for l in f:
        i=l[:16]; ids.append(i); k=l.rstrip().rsplit(',',1)[1]
        if k in want: lab.setdefault(want[k][0],[]).append(i)
ids.sort(); N=len(ids)
clean={}
for r in csv.DictReader(open('/tmp/gld/train_clean.csv')):
    if r['landmark_id'] in want: clean[want[r['landmark_id']][0]]=r['images'].split()
random.seed(1); jobs=[]
for k,v in lab.items():
    n=70 if not k.startswith('x_') else 14
    c=set(clean.get(k,[])); a=[i for i in v if i in c]; b=[i for i in v if i not in c]
    random.shuffle(a);random.shuffle(b)
    pick=a[:int(n*.75)]; pick+=b[:n-len(pick)]
    if k.startswith('x_'): pick=a[:n]
    jobs+=[(k,i,i in c) for i in pick]
json.dump(jobs,open('/tmp/gld/jobs.json','w'))
per=N/500
def rng(url,a,b):
    for t in range(4):
        try:
            r=H.request('GET',url,headers={'Range':f'bytes={a}-{b}'},timeout=40)
            if r.status==206: return r.data,int(r.headers['Content-Range'].split('/')[1])
        except Exception: pass
    raise IOError
def hdrs(d,base):
    o=(-base)%512
    j=d.find(b'ustar',0)
    while j>=0:
        h=j-257
        if h>=0 and (base+h)%512==0 and h+512<=len(d):
            nm=d[h:h+100].split(b'\0')[0].decode('latin1')
            if nm.endswith('.jpg'): yield base+h,nm[-20:-4],int(d[h+124:h+135],8)
        j=d.find(b'ustar',j+5)
def get(job):
    k,i,_=job; out=f'/tmp/gld/img/{k}/{i}.jpg'
    if os.path.exists(out): return 1
    rank=bisect.bisect_left(ids,i); t=min(int(rank/per),499)
    for tt in (t,t-1,t+1):
        if not 0<=tt<500: continue
        url=f'https://s3.amazonaws.com/google-landmark/train/images_{tt:03d}.tar'
        lo=0; r0=None; size=None; avg=None
        fr=rank-tt*per; pos=max(0,int(fr/per*1.02e9)); W=400000
        lob,hib=0,None
        for _ in range(14):
            d,size=rng(url,pos//512*512,min(pos//512*512+W,(size or 10**13)-1)); base=pos//512*512
            hs=list(hdrs(d,base))
            if hib is None: hib=size
            if not hs: pos=max(0,pos-W); W=min(W*2,3000000); continue
            for off,n,sz in hs:
                if n==i:
                    a=off+512; dat=d[a-base:a-base+sz]
                    if len(dat)<sz: dat,_s=rng(url,a,a+sz-1)
                    os.makedirs(os.path.dirname(out),exist_ok=True); open(out,'wb').write(dat); return 1
            n0=hs[0][1]; r=bisect.bisect_left(ids,n0)
            dr=rank-r
            if hs[0][1]<i<hs[-1][1]: break
            pos=max(0,int(hs[0][0]+dr*size/per)-(60000 if dr>0 else 150000)); pos=min(pos,size-W)
    return 0
with ThreadPoolExecutor(32) as ex: res=list(ex.map(lambda j:get(j) if True else 0,jobs))
print(sum(res),len(res))
