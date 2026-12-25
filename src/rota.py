# Adds real walking routes to a plan file (which stays private): python3 rota.py plan.json segments.parquet... -- poi.json...
# segments: Overture transportation/segment rows (OpenStreetMap, ODbL) for the city; poi: [[area,layer,kind,name,lat,lon]...] from the map packs
import sys,json,math,heapq,struct,collections,os,re,subprocess
import pyarrow.parquet as pq
HERE=os.path.dirname(os.path.abspath(__file__))
K=111200
def dist(a,b):return math.hypot((a[1]-b[1])*math.cos(math.radians((a[0]+b[0])/2)),a[0]-b[0])*K
def bear(a,b):return math.degrees(math.atan2((b[1]-a[1])*math.cos(math.radians(a[0])),b[0]-a[0]))%360
def wkb(b):
    e='<' if b[0]==1 else '>';t,n=struct.unpack(e+'II',b[1:9])
    if t!=2:return None
    v=struct.unpack(f'{e}{2*n}d',b[9:9+16*n]);return [(v[2*i+1],v[2*i]) for i in range(n)]
# roads without a mapped pavement stay usable (pavements in these cities run along them), quieter ways win only when nearly as short
COST=dict(footway=1,pedestrian=1,path=1.03,steps=1.1,living_street=1.03,residential=1.05,service=1.08,unclassified=1.08,track=1.2,cycleway=1.1,tertiary=1.1,secondary=1.15,primary=1.2,bridleway=1.3,unknown=1.3)
def allowed(r,p=0,q=1):
    # rules can cover only a part of a segment; p..q is the piece in question
    on=[a for a in r['access_restrictions'] or [] if not a['between'] or min(q,a['between'][1])-max(p,a['between'][0])>(q-p)/2]
    foot=lambda w:not w.get('mode') or 'foot' in w['mode']
    for a in on:
        w=a['when'] or {}
        if w.get('vehicle') or w.get('heading') or w.get('during') or not foot(w):continue  # "during": closed only at night, the plan walks by day
        if a['access_type']=='allowed' and any(x in (w.get('recognized') or []) for x in('as_private','as_employee','as_student')):return False
        if a['access_type']=='denied' and not w.get('using') and not any(b['access_type'] in('allowed','designated') and 'foot' in ((b['when'] or {}).get('mode') or []) for b in on):return False
    return True
# where the map marks an open passage that visitors cannot use: the inner gate between the convent and the cemetery
KAPALI=[((55.72543,37.55537),35)]
# places whose point is the middle of a walled area: walk to the visitors' gate instead
GIRIS=dict(novodevici=(55.72688,37.55778),novodevici_mezar=(55.72457,37.55672))
class Net:
    def __init__(s,files):
        s.adj=collections.defaultdict(list);s.edges=[];s.named=[];seen=set();s.grid=collections.defaultdict(list);s.ngrid=collections.defaultdict(list)
        for f in files:
            for r in pq.read_table(f,columns=['id','names','subtype','class','subclass','connectors','access_restrictions','road_flags','geometry']).to_pylist():
                if r['subtype']!='road' or r['id'] in seen:continue
                seen.add(r['id']);g=wkb(r['geometry'])
                if not g:continue
                nm=(r['names'] or {}).get('primary')
                if nm and r['class'] not in('service',):
                    for a,b in zip(g,g[1:]):
                        for q in s.cells(a,b):s.ngrid[q].append((a,b,nm))
                if r['class'] not in COST:continue
                fl={v for x in r['road_flags'] or [] for v in x['values']}
                if 'is_under_construction' in fl:continue
                w=COST[r['class']]*(1.6 if 'is_indoor' in fl else 1)  # underpasses yes, shortcuts through buildings only when much shorter
                L=[0]
                for a,b in zip(g,g[1:]):L.append(L[-1]+dist(a,b))
                c=sorted((x['at'],x['connector_id']) for x in r['connectors'])
                for (p,u),(q,v) in zip(c,c[1:]):
                    if q<=p or not allowed(r,p,q):continue
                    a,b=p*L[-1],q*L[-1];pts=[s.at(g,L,a)]+[g[i] for i in range(len(g)) if a+.05<L[i]<b-.05]+[s.at(g,L,b)]
                    if any(dist(pts[len(pts)//2],c)<m or dist(pts[0],c)<m*.7 and dist(pts[-1],c)<m*1.5 for c,m in KAPALI):continue
                    n=len(s.edges);s.edges.append((u,v,pts,b-a,w,nm,r['class'],r['subclass'],fl));s.adj[u].append((v,n));s.adj[v].append((u,n))
                    for i,(x,y) in enumerate(zip(pts,pts[1:])):
                        for z in s.cells(x,y):s.grid[z].append((n,i))
        # only the big connected parts (one per city), so that a snap never lands on an island
        comp={};big=set()
        for st in list(s.adj):
            if st in comp:continue
            q=[st];comp[st]=st;k=0
            while q:
                x=q.pop();k+=1
                for y,_ in s.adj[x]:
                    if y not in comp:comp[y]=st;q.append(y)
            if k>2000:big.add(st)
        s.main={k for k,v in comp.items() if v in big}
    @staticmethod
    def at(g,L,d):
        for i in range(len(g)-1):
            if d<=L[i+1] or i==len(g)-2:
                t=0 if L[i+1]==L[i] else max(0,min(1,(d-L[i])/(L[i+1]-L[i])));return (g[i][0]+(g[i+1][0]-g[i][0])*t,g[i][1]+(g[i+1][1]-g[i][1])*t)
    @staticmethod
    def cells(a,b):
        n=max(1,int(dist(a,b)/40));return {(int((a[0]+(b[0]-a[0])*i/n)*1500),int((a[1]+(b[1]-a[1])*i/n)*850)) for i in range(n+1)}
    @staticmethod
    def foot(p,a,b):
        k=math.cos(math.radians(p[0]));dx,dy=(b[1]-a[1])*k,b[0]-a[0];t=0 if dx==dy==0 else max(0,min(1,((p[1]-a[1])*k*dx+(p[0]-a[0])*dy)/(dx*dx+dy*dy)));return (a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)
    def near(s,G,p,r):
        x,y=int(p[0]*1500),int(p[1]*850);return {q for i in range(-r,r+1) for j in range(-r,r+1) for q in G.get((x+i,y+j),())}
    def snap(s,p):
        # a few candidates: the closest edges, so that a courtyard path does not force a detour
        c=[]
        for n,i in s.near(s.grid,p,4):
            e=s.edges[n]
            if e[0] not in s.main:continue
            f=s.foot(p,e[2][i],e[2][i+1]);c.append((dist(p,f),n,i,f))
        c.sort(key=lambda z:z[0]);o=[];u=set()
        for z in c:
            if z[1] in u:continue
            u.add(z[1])
            if o and (z[0]>o[0][0]+25 or len(o)>7):break
            o.append(z)
        return o
    def route(s,A,B):
        SA,SB=s.snap(A),s.snap(B)
        if not SA or not SB:return None
        D={};P={};H=[];end={}
        def part(e,i,f,fw):
            pts=e[2];return [f]+pts[i+1:] if fw else [f]+pts[:i+1][::-1]
        ln=lambda q:sum(dist(a,b) for a,b in zip(q,q[1:]))
        best=(1e18,None)
        for d,n,i,f in SA:
            e=s.edges[n]
            for fw,node in((1,e[1]),(0,e[0])):
                q=part(e,i,f,fw);w=d*3+ln(q)*e[4]
                if w<D.get(node,1e18):D[node]=w;P[node]=(None,q,n);heapq.heappush(H,(w,node))
            for d2,n2,i2,f2 in SB:
                if n2==n:
                    q=[f]+(e[2][i+1:i2+1] if i2>i else e[2][i2+1:i+1][::-1] if i2<i else [])+[f2];w=(d+d2)*3+ln(q)*e[4]
                    if w<best[0]:best=(w,('ayni',q,n))
        for d,n,i,f in SB:
            e=s.edges[n]
            for fw,node in((1,e[1]),(0,e[0])):
                q=part(e,i,f,fw);w=d*3+ln(q)*e[4]
                if w<end.get(node,(1e18,))[0]:end[node]=(w,q[::-1],n)
        done=set()
        while H:
            w,x=heapq.heappop(H)
            if w>=best[0]:break
            if x in done:continue
            done.add(x)
            if x in end and w+end[x][0]<best[0]:best=(w+end[x][0],x)
            for y,n in s.adj[x]:
                e=s.edges[n];z=w+e[3]*e[4]
                if z<D.get(y,1e18):D[y]=z;P[y]=(x,e[2] if e[0]==x else e[2][::-1],n);heapq.heappush(H,(z,y))
        if best[1] is None:return None
        if isinstance(best[1],tuple):return [(best[1][1],best[1][2])]
        o=[(end[best[1]][1],end[best[1]][2])];x=best[1]
        while x is not None:
            a,q,n=P[x];o.append((q,n));x=a
        return o[::-1]
    def street(s,a,b):
        # name of the street the walker is on or right beside, going the same way
        m=((a[0]+b[0])/2,(a[1]+b[1])/2);h=bear(a,b);best=(26,None)
        for x,y,nm in s.near(s.ngrid,m,1):
            t=abs((bear(x,y)-h+90)%180-90);d=dist(m,s.foot(m,x,y))
            if t<25 and d<best[0]:best=(d,nm)
        return best[1]
# what a landmark is called in Turkish, and how easy it is to notice and how likely to still be there
GOOD={'rehber':('',12),'station':('metro',10),'museum':('müze',9),'attraction':('',8),'theatre':('tiyatro',9),'place_of_worship':('ibadethane',8),'monument':('anıt',9),'memorial':('anıt',5),'artwork':('heykel',6),'fountain':('çeşme',7),'department_store':('mağaza',8),'mall':('alışveriş merkezi',8),'hotel':('otel',7),'library':('kütüphane',7),'university':('üniversite',6),'cinema':('sinema',7),'castle':('tarihî yapı',7),'city_gate':('kapı',8),'post_office':('postane',6),'bank':('banka',5),'supermarket':('market',5),'park':('park',5),'townhall':('resmî bina',6),'marketplace':('pazar',7),'embassy':('elçilik',6),'fast_food':('yemek',4),'cafe':('kafe',4),'restaurant':('restoran',4),'books':('kitapçı',5)}
BAD=re.compile(r'Придел|придел|\d{6}|^\d|отделение|Клиент|Мемориальная доска|Здесь|жил|работал|банкомат|Банкомат|общежити|кафедр|факультет',re.I)
def turns(s,path,poi,dest):
    pts=[];
    for q,n in path:
        for p in q:
            if not pts or dist(pts[-1],p)>.3:pts.append(p)
    # drop points that barely bend the line
    def dp(p):
        if len(p)<3:return p
        m,i=max((dist(p[j],Net.foot(p[j],p[0],p[-1])),j) for j in range(1,len(p)-1));return dp(p[:i+1])[:-1]+dp(p[i:]) if m>4 else [p[0],p[-1]]
    if len(pts)<2:return [[round(c,5) for c in p] for p in pts],0,[]
    S=dp(pts);L=[0]
    for a,b in zip(S,S[1:]):L.append(L[-1]+dist(a,b))
    T=[]
    for i in range(1,len(S)-1):
        # direction over about 25 m on each side, so that small kinks are not called turns
        def look(sg):
            j=i;d=0
            while 0<=j+sg<len(S) and d<25:d+=dist(S[j],S[j+sg]);j+=sg
            return S[j]
        a=(bear(S[i],look(1))-bear(look(-1),S[i])+540)%360-180
        if abs(a)>=42:
            if T and L[i]-L[T[-1][0]]<28:
                if abs(a)>abs(T[-1][1]):T[-1]=(i,a)
            else:T.append((i,a))
    T=[t for t in T if L[t[0]]>12 and L[-1]-L[t[0]]>12]
    def mark(p,skip,h):
        # the best known thing around the corner, and on which side of the walker it is; what lies behind is no help
        c=[]
        for _,_,k,nm,la,lo in poi:
            if k not in GOOD or len(nm)>46 or nm in skip or BAD.search(nm) or not re.search('[А-Яа-яA-Za-z]{3}',nm):continue
            d=dist(p,(la,lo));far=75 if k=='rehber' else 45
            if d>=far:continue
            a=(bear(p,(la,lo))-h+540)%360-180
            if d>8 and abs(a)>125:continue
            c.append((GOOD[k][1]-d/9*(45/far),nm,GOOD[k][0],'' if d<8 else 'karşında' if abs(a)<25 else 'sağında' if a>0 else 'solunda'))
        c.sort(reverse=True);return c[0][1:] if c and c[0][0]>1 else None
    out=[];last=0;used=set()
    def on(i,nxt):
        k=i
        while k<nxt-1 and dist(S[i],S[k+1])<15:k+=1
        return s.street(S[k],S[k+1])
    # a gentle bend counts as a turn only when the street changes with it
    U=[]
    for j,(i,a) in enumerate(T):
        n=T[j+1][0] if j+1<len(T) else len(S)-1;b=on(U[-1][0] if U else 0,i);c=on(i,n)
        if abs(a)>=65 or(c and c!=b):U.append((i,a))
    marks=[(0,None)]+U
    for j,(i,a) in enumerate(marks):
        nxt=marks[j+1][0] if j+1<len(marks) else len(S)-1;ln=L[nxt]-L[i];st=on(i,nxt)
        h=bear(S[0],S[1]) if a is None else bear(S[i-1],S[i])
        if a is None:y=['Kuzeye','Kuzeydoğuya','Doğuya','Güneydoğuya','Güneye','Güneybatıya','Batıya','Kuzeybatıya'][int((h+22.5)//45)%8]+' doğru başla'
        else:y=('Hafif s' if abs(a)<60 else 'Keskin s' if abs(a)>135 else 'S')+('ağa' if a>0 else 'ola')+' dön'
        d=dict(t=y,m=round(ln),k=[round(S[i][0],5),round(S[i][1],5)])
        if st:d['s']=st
        w=mark(S[i],used|({st} if st else set())|{dest},h)
        if w:
            d['i']=w[0];used.add(w[0])
            if w[1]:d['c']=w[1]
            if w[2]:d['y']=w[2]
        out.append(d)
    return [[round(a,5),round(b,5)] for a,b in S],round(L[-1]),out
if __name__=='__main__':
    a=sys.argv[1:];cut=a.index('--');plan=json.load(open(a[0]));net=Net(a[1:cut]);poi=[p for f in a[cut+1:] for p in json.load(open(f))]
    G=json.load(open(HERE+'/../docs/guide.json'));B={s['id']:(s['lat'],s['lon']) for s in G['sights']+G['yerler']}
    pos=lambda d:tuple(d['konum']) if d.get('konum') else GIRIS.get(d.get('yer')) or B.get(d.get('yer'))
    walk=lambda p,q,name:(lambda r:None if not r else dict(zip(('cizgi','m','adim'),turns(net,r,poi,name))))(net.route(p,q))
    for x in G['sights']+G['yerler']:poi.append(['','','rehber',x['tr'].split(' (')[0],x['lat'],x['lon']])
    # inside the Kremlin walls the open paths change with security; only the visitors' gates are fixed (kreml.ru: Kutafya in, Borovitskaya for the Armoury)
    WALL=[(55.75235,37.6150),(55.7541,37.6178),(55.7526,37.6213),(55.7501,37.6232),(55.7489,37.6205),(55.7487,37.6130),(55.7496,37.6124)]
    GIR=((55.75253,37.61276),['Кутафья башня','Kutafya Kulesi']);CIK=((55.74894,37.61225),['Боровицкие ворота','Borovitskaya Kapısı'])
    def inside(p):
        c=False
        for (a,b),(x,y) in zip(WALL,WALL[1:]+WALL[:1]):
            if (a>p[0])!=(x>p[0]) and p[1]<(y-b)*(p[0]-a)/(x-a)+b:c=not c
        return c
    ic=lambda p,q,ad:dict(tur='ic',cizgi=[[round(c,5) for c in p],[round(c,5) for c in q]],hedef=ad)
    asks=[]
    for g in plan['gunler']:
        prev=None
        for d in g['duraklar']:
            d.pop('yol',None);p=pos(d)
            if not p:continue
            if prev and d.get('nasil') in('yuru','metro','otobus'):asks.append((d,prev,p))
            prev=p
    metro=[(d,p,q) for d,p,q in asks if d['nasil']=='metro']
    M=json.loads(subprocess.run(['node',HERE+'/metro_yol.mjs'],input=json.dumps([[p,q] for _,p,q in metro]),capture_output=True,text=True,check=True).stdout) if metro else []
    R={id(d):m for (d,_,_),m in zip(metro,M)}
    def foot(p,q,ad):
        a,b=inside(p),inside(q)
        if a and b:return [ic(p,q,['',ad])]
        if b:return foot(p,GIR[0],GIR[1][1])[:-1]+[dict(foot(p,GIR[0],GIR[1][1])[-1],hedef=GIR[1]),ic(GIR[0],q,['',ad])]
        if a:return [ic(p,CIK[0],CIK[1])]+foot(CIK[0],q,ad)
        w=walk(p,q,ad);return [dict(tur='yuru',**w)] if w else []
    for d,p,q in asks:
        m=R.get(id(d));ad=(next((x['tr'] for x in G['sights']+G['yerler'] if x['id']==d.get('yer')),d['ad'])).split(' (')[0]
        if d['nasil']=='otobus':y=[dict(tur='otobus',cizgi=[p,q])]
        elif not m:y=foot(p,q,ad)
        else:
            w1,w2=foot(p,tuple(m['a']),m['ilk'][0]),foot(tuple(m['b']),q,ad)
            if w1:w1[-1]['hedef']=m['ilk']
            y=[*[x for x in w1 if x.get('m',99)>15],dict(tur='metro',cizgi=[m['a'],m['b']],dk=m['dk'],binis=m['ilk'],inis=m['son'],hat=m['hat']),*[x for x in w2 if x.get('m',99)>15]]
        if y:d['yol']=y
        print(d['id'],[(x['tur'],x.get('m') or x.get('dk') or 0,len(x.get('adim',[]))) for x in y],'kuş uçuşu',round(dist(p,q)))
    json.dump(plan,open(a[0],'w'),ensure_ascii=False,separators=(',',':'))
