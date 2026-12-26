# Rebuilds photo recognition in docs/ from the fingerprints in data/tani.npz: new reference photos, the bank of places that
# are not in the guide, and the "sure / not sure" rule. Prints the measurements. Run once per new set, then yenile.py.
# usage: python3 tani.py [--write]     (without --write it only measures)
#   new_*   extra reference photos (Google Landmarks v2)      tur_*     tourists' photos of guide sights (Open Images)
#   dis_*   other places and everyday photos (Landmarks v2)   turdis_*  tourists' photos of anything else (Open Images)
import json,sys,os,hashlib,numpy as np
from sklearn.linear_model import LogisticRegression
SRC=os.path.dirname(os.path.abspath(__file__));DOCS=SRC+'/../docs'
D=json.load(open(DOCS+'/guide.json'));Z=np.load(SRC+'/data/tani.npz')
assert 'tani' not in D,'already applied: start from a docs/ without D.tani'
ID=[s['id'] for s in D['sights']];N=len(ID);KEEP=.88   # share of correctly recognised photos that must stay "sure"
q8=lambda V:np.round(V/np.abs(V).max(1,keepdims=True)*127).astype('i1')
unit=lambda V:V.astype('f4')/np.linalg.norm(V.astype('f4'),axis=1,keepdims=True)
load=lambda n:np.fromfile(f'{DOCS}/d/{n}','i1').reshape(-1,512)
old8,T=load(D['index']),unit(load(D['text']))
ref=lambda y:np.array([ID.index(k) for k in y])
fold=lambda a:np.array([int(x)*2654435761%2**32%5 for x in a])

def features(Q,V,y,B,mask=None):
    """The five numbers the phone computes in worker.js, plus the score of every sight."""
    S=Q@V.T;S=S if mask is None else np.where(mask,S,-9);K=np.zeros((len(Q),N),'f4')
    for c in range(N):
        q=-np.sort(-S[:,y==c],1)[:,:3];ok=q>-1;K[:,c]=np.where(ok.any(1),(q*ok).sum(1)/np.maximum(ok.sum(1),1),.3)
    X=Q@T.T;R=K+D['tw']*X;o=R.argmax(1);i=np.arange(len(Q));s=-np.sort(-R,1);b=-np.sort(-(Q@B.T),1)[:,:3]
    return np.stack([K[i,o],X[i,o],s[:,0]-s[:,1],b.mean(1),b[:,0]],1),R

def calibrate(V,y,a,B,g):
    """Cross-validated: photographers of references and places of the bank never appear on both sides."""
    fp,fb=fold(a),fold(g);Xp=np.zeros((len(y),5));R=np.zeros((len(y),N));Xb=np.zeros((len(B),5))
    for k in range(5):
        p,b=fp==k,fb==k
        Xp[p],R[p]=features(V[p],V[~p],y[~p],B[~b]);Xb[b]=features(B[b],V[~p],y[~p],B[~b])[0]
    good=R.argmax(1)==y;X=np.r_[Xp,Xb]*10;Y=np.r_[good,np.zeros(len(B),bool)];f=np.r_[fp,fb];s=np.zeros(len(X))
    for k in range(5):s[f==k]=LogisticRegression(max_iter=1000).fit(X[f!=k],Y[f!=k]).decision_function(X[f==k])
    m=LogisticRegression(max_iter=1000).fit(X,Y);t=np.quantile(s[:len(y)][good],1-KEEP);r=(R>R[np.arange(len(y)),y][:,None]).sum(1)
    return m.coef_[0]*10,m.intercept_[0]-t,s[:len(y)]>=t,s[len(y):]>=t,r

oldrule=lambda R:(lambda s:s[:,0]+2*(s[:,0]-s[:,1])>=D['thr'])(-np.sort(-R,1))
def tourists(name,Rk,sk,Rn,sn):
    o=np.argsort(-Rk,1)[:,:3];Y=[set(t.split('|')) for t in Z['tur_y']];hit=np.array([[ID[j] in y for j in q] for q,y in zip(o,Y)])
    print(f'{name}: rehberdeki {len(Y)} foto: ilk {hit[:,0].mean():.3f} ilk3 {hit.any(1).mean():.3f} emin {sk.mean():.3f} emin ama yanlış {int((sk&~hit[:,0]).sum())} | rehber dışı {len(sn)} foto: emin ama yanlış {int(sn.sum())}')

V0,y0,a0=unit(old8),np.array(D['refs']),Z['old_author'];tur,out=unit(Z['tur_e']),unit(Z['turdis_e'])
new8,tur8,dis8,out8=(q8(Z[k].astype('f4')) for k in('new_e','tur_e','dis_e','turdis_e'))
R1,R2=features(tur,V0,y0,V0)[1],features(out,V0,y0,V0)[1];tourists('ESKİ',R1,oldrule(R1),R2,oldrule(R2))
all8=np.r_[old8,new8,tur8];y=np.r_[y0,ref(Z['new_y']),ref(Z['tur_main'])];a=np.r_[a0,Z['new_author'],Z['tur_author']];V=unit(all8);B=unit(dis8)
w,b,sp,sb,r=calibrate(V,y,a,B,Z['dis_group']);sure=lambda X:X@w+b>=0;ev=Z['dis_everyday']
print(f'çapraz ölçüm: ilk {(r==0).mean():.3f} ilk3 {(r<3).mean():.3f} emin {sp.mean():.3f} emin ama yanlış {(sp&(r>0)).mean():.3f} | rehber dışı yerde "emin değilim" {1-sb[~ev].mean():.3f} (benzer binalar {1-sb[Z["dis_hard"]].mean():.3f}), gündelik karede {1-sb[ev].mean():.3f}')
X1,R1=features(tur,V,y,B,mask=Z['tur_author'][:,None]!=a[None]);X2,R2=features(out,V,y,B);tourists('YENİ',R1,sure(X1),R2,sure(X2))
cnt=np.bincount(y,minlength=N);print('en az fotoğraflı:',[(ID[i],int(cnt[i]),round(float((r[y==i]<3).mean()),2)) for i in np.argsort(cnt)[:12]])
if '--write' in sys.argv:
    def put(x):
        x=x.tobytes();h=hashlib.sha256(x).hexdigest();n=h[:12]+'.bin';open(f'{DOCS}/d/{n}','wb').write(x);D['files'].append(dict(n=n,s=len(x),h=h));return n
    # the tourists' photos of other things join the bank only after they were used as a test
    gone=D['index'];D['files']=[f for f in D['files'] if f['n']!=gone];os.remove(f'{DOCS}/d/{gone}')
    D['index']=put(all8);D['refs']=[int(i) for i in y];D['tani']=dict(diger=put(np.r_[dis8,out8]),w=[round(float(v),4) for v in w],b=round(float(b),4));del D['thr']
    json.dump(D,open(DOCS+'/guide.json','w'),ensure_ascii=False,separators=(',',':'));print('yazıldı',D['tani'],len(y),'referans')
