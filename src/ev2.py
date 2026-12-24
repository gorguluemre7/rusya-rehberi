import numpy as np,json,torch,open_clip,os,collections
from guide_data import G
A=json.load(open('/tmp/gld/attr.json'));J={i:(k,c) for k,i,c in json.load(open('/tmp/gld/jobs.json'))}
z=np.load('/tmp/w/q_all.npz');m=np.load('/tmp/w/qm.npz')
DROP=set(json.load(open('drop.json')));OLD={'kunstkamera','aurora','katerina','bolsoy'}
F=[];E=[];X=[];XE=[]
for f,e in zip(z['f'],z['e']):
    k,i=str(f)[:-4].split('/')
    if k.startswith('x_'): X.append(k);XE.append(e)
    elif J[i][1] and k not in OLD and i not in DROP: F.append((k,i));E.append(e)
for f,e in zip(m['f'],m['e']): F.append(tuple(str(f)[:-4].split('/')));E.append(e)
E=np.array(E);XE=np.array(XE);lab=np.array([a for a,_ in F]);au=np.array([A.get(i,['','?idx'+i])[1] for _,i in F])
C=sorted(set(lab))
T=dict(spasskaya="the Spasskaya Tower of the Moscow Kremlin",gum="the GUM department store on Red Square",tarih_muzesi="the State Historical Museum on Red Square, red brick building",lenin="Lenin's Mausoleum on Red Square",minin="the Monument to Minin and Pozharsky, bronze statue",car_cani="the Tsar Bell",car_topu="the Tsar Cannon",ivan_cani="the Ivan the Great Bell Tower in the Moscow Kremlin",mgu="the main building of Moscow State University",novodevici="the Novodevichy Convent in Moscow",kolomenskoye="the Church of the Ascension in Kolomenskoye, white tented church",ostankino="the Ostankino TV Tower",isci_kolhoz="the Worker and Kolkhoz Woman statue",kanli_kilise="the Church of the Savior on Spilled Blood",isaak="Saint Isaac's Cathedral",bronz_atli="the Bronze Horseman statue",rostral="the red Rostral Columns",singer="the Singer House on Nevsky Prospect",admiralty="the Admiralty building in Saint Petersburg with its golden spire",smolni="the Smolny Cathedral, blue and white",saray_koprusu="the Palace Bridge over the Neva",saray_meydani="Palace Square with the Alexander Column",aziz_vasil="Saint Basil's Cathedral",kurtarici_isa="the Cathedral of Christ the Saviour in Moscow",kazan="the Kazan Cathedral in Saint Petersburg with its curved colonnade",kazan_moskova="the Kazan Cathedral on Red Square in Moscow, small red and white church",kislik_saray="the Winter Palace, green and white Hermitage facade",petropavlovsk="the Peter and Paul Fortress with its golden spire",kunstkamera="the Kunstkamera museum building with a tower",aurora="the cruiser Aurora warship",katerina="the Catherine Palace in Tsarskoye Selo",peterhof="the Peterhof Grand Palace and fountains",bolsoy="the Bolshoi Theatre in Moscow")
T.update({'disisleri': 'the Ministry of Foreign Affairs skyscraper in Moscow, Stalinist tower', 'ukrayna_oteli': 'the Hotel Ukraina, Stalinist skyscraper by the Moskva river', 'caricino': 'the Tsaritsyno Palace, red brick and white stone gothic palace', 'uzay': 'the Monument to the Conquerors of Space, titanium rocket obelisk', 'paskov': 'the Pashkov House, white neoclassical mansion in Moscow', 'zafer_taki': 'the Triumphal Arch of Moscow, black and white', 'izmaylovo': 'the Izmaylovo Kremlin, colourful wooden towers', 'buyuk_kremlin': 'the Grand Kremlin Palace', 'dirilis_kapisi': 'the Resurrection Gate on Red Square with two towers', 'dostluk': 'the Friendship of Nations fountain at VDNKh with golden statues', 'moscow_city': 'the Moscow City skyscrapers', 'zaryadye': 'Zaryadye Park in Moscow with the floating bridge', 'petro_heykeli': 'the Peter the Great statue in Moscow on a ship column', 'lubyanka': 'the Lubyanka building, yellow KGB headquarters', 'beyaz_ev': 'the Russian White House government building in Moscow', 'nikolay1': "the Monument to Nicholas I, equestrian statue on Saint Isaac's Square", 'nikolski': 'the Saint Nicholas Naval Cathedral, blue and white with golden domes', 'cami': 'the Saint Petersburg Mosque with blue tiled dome and minarets', 'katerina_aniti': 'the Monument to Catherine the Great in Saint Petersburg', 'cesme': 'the Chesme Church, pink and white striped', 'narva': 'the Narva Triumphal Gate, green', 'lahta': 'the Lakhta Center skyscraper', 'stroganov': 'the Stroganov Palace, pink baroque palace', 'kronstadt': 'the Kronstadt Naval Cathedral', 'budist': 'the Buddhist temple Datsan Gunzechoinei in Saint Petersburg', 'troitski': 'the Trinity Bridge over the Neva', 'yusupov': 'the Yusupov Palace on the Moika, yellow', 'yeliseyev': 'the Eliseyev Emporium on Nevsky Prospect with a huge window', 'vladimir': 'the Vladimirskaya Church in Saint Petersburg, yellow with black domes', 'peterhof_pp': 'the Saints Peter and Paul Cathedral in Peterhof, red brick'})
assert set(T)==set(C),set(C)^set(T)
mm,_,_=open_clip.create_model_and_transforms('ViT-B-16',pretrained='/tmp/w/b16_s.pt');tk=open_clip.get_tokenizer('ViT-B-16')
P=["a photo of {}.","{}, Russia","a tourist photo of {}","{} in winter"]
with torch.inference_mode(): t=np.stack([(lambda v:(v/np.linalg.norm(v)))(torch.nn.functional.normalize(mm.encode_text(tk([p.format(T[c]) for p in P])),dim=-1).mean(0).numpy()) for c in C])
np.savez('/tmp/w/text.npz',c=np.array(C),t=t)
SS=E@E.T;TS=E@t.T;SX=XE@E.T;TX=XE@t.T
def top(S,mask):
    out=np.full((S.shape[0],len(C)),0.)
    for j,c in enumerate(C):
        q=np.where((lab==c)[None]&mask,S,-9);q=-np.sort(-q,1)[:,:3];ok=q>-1
        out[:,j]=np.where(ok.any(1),(q*ok).sum(1)/np.maximum(ok.sum(1),1),.3)
    return out
mask=au[:,None]!=au[None]; I=top(SS,mask);IX=top(SX,np.ones(SX.shape,bool))
y=np.array([C.index(l) for l in lab]);thin={'zafer_taki', 'vladimir', 'moscow_city', 'troitski', 'stroganov', 'cami', 'zaryadye', 'izmaylovo', 'beyaz_ev', 'ukrayna_oteli', 'buyuk_kremlin', 'dostluk', 'yeliseyev', 'yusupov', 'peterhof_pp', 'paskov', 'kronstadt', 'nikolski', 'dirilis_kapisi', 'caricino', 'cesme', 'uzay', 'narva', 'disisleri', 'lahta', 'lubyanka', 'katerina_aniti', 'petro_heykeli', 'budist', 'nikolay1'}
tn=np.array([l in thin for l in lab])
for w in (0,.5,1,1.5,2,3,4):
    R=I+w*TS;r=(R>R[np.arange(len(y)),y][:,None]).sum(1);RX=(IX+w*TX).max(1);b=R.max(1)
    print('w',w,'top1 %.3f top3 %.3f | yeni yerler top1 %.3f top3 %.3f'%((r==0).mean(),(r<3).mean(),(r[tn]==0).mean(),(r[tn]<3).mean()),'| bilinmeyen eleme @90 tut: %.2f @80: %.2f'%((RX<np.quantile(b,.1)).mean(),(RX<np.quantile(b,.2)).mean()))
    if w==.5:
        g=lambda M:(lambda z:z[:,0]+2*(z[:,0]-z[:,1]))(-np.sort(-M,1));b=g(R);RX=g(IX+w*TX);open('/tmp/w/thr.txt','w').write('%.4f'%np.quantile(b,.15));print('esik',np.quantile(b,.15),'bilinmeyen eleme',(RX<np.quantile(b,.15)).mean())
    if w in(0,.5): print('  zayif',sorted((round((r[y==j]<3).mean(),2),c,int((y==j).sum())) for j,c in enumerate(C))[:9])
print(len(y))
