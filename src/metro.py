"""Metro data for both cities. Base stations: npm 'metrostations' 6.0.0 (MIT, 2021), brought up to date by hand (24 Dec 2026)."""
import json,math,re
import os;B=os.path.dirname(os.path.abspath(__file__))+'/metrodata/'
def raw(c):
    s=json.load(open(B+c+'/Stations/index.json')); return {t['id']:t for t in (s if isinstance(s,list) else s['stations'])}
TR=dict(zip('абвгдзийклмнопрстуфыэ','abvgdziyklmnoprstufye'));TR.update(ж='zh',х='kh',ц='ts',ч='ch',ш='sh',щ='shch',ъ='',ь='',ю='yu',я='ya')
def lat(s):
    o=''
    for i,c in enumerate(s):
        l=c.lower();p=s[i-1].lower() if i else ' '
        t={'е':'ye' if p in ' -аеёиоуыэюяъь' else 'e','ё':'yo'}.get(l) or TR.get(l,l)
        o+=t.capitalize() if c!=l else t
    return re.sub(r'([iy])y\b',r'\1y',o)
fl=lambda x:float(x) if x else None
class City:
    def __init__(s): s.st=[];s.lines=[];s.tr=[]
    def add(s,ru,la,la1=None,lo=None,line=None,ok=True): s.st.append(dict(r=ru,l=la,la=la1,lo=lo,h=line,ok=ok)); return len(s.st)-1
    def line(s,no,ad,color,paths,ring=False): s.lines.append(dict(n=no,a=ad,c=color,p=paths,ring=ring))
# rough positions for the drawing only (never used for 'nearest station')
ROUGH={'Лефортово':(55.7643,37.7025),'Филатов луг':(55.6009,37.4082),'Прокшино':(55.5862,37.4335),'Ольховая':(55.5692,37.4588),'Новомосковская':(55.5602,37.4691),'Пыхтино':(55.6250,37.2982),'Яхромская':(55.8806,37.5457),'Варшавская':(55.6533,37.6195),'Зюзино':(55.6561,37.5742),'Новаторская':(55.6703,37.5203),'Аминьевская':(55.6977,37.4648),'Нижегородская':(55.7322,37.7283),'Авиамоторная':(55.7519,37.7174)}
def fill(C,path):
    for i in path:
        q=C.st[i]
        if q['la'] is None and q['r'] in ROUGH: q['la'],q['lo']=ROUGH[q['r']];q['ok']=False
    """stations with no published coordinates sit evenly between their neighbours; they are not used for 'nearest station'"""
    i=0
    while i<len(path):
        if C.st[path[i]]['la'] is None:
            j=i
            while j<len(path) and C.st[path[j]]['la'] is None: j+=1
            if i==0: path=path[::-1]; continue
            a=C.st[path[i-1]]; b=C.st[path[j]] if j<len(path) else None
            for k in range(i,j):
                t=(k-i+1)/(j-i+1)
                q=C.st[path[k]]; q['ok']=False
                q['la'],q['lo']=(a['la']+(b['la']-a['la'])*t,a['lo']+(b['lo']-a['lo'])*t) if b else (a['la']-.02*(k-i+1),a['lo']-.03*(k-i+1))
            i=j
        else: i+=1
def moscow():
    R=raw('Moscow')
    for i,(ru,la) in {80:('Москва-Сити','Moskva-City'),81:('Деловой центр','Delovoy Tsentr'),253:('Москва-Сити','Moskva-City'),147:('Боровское шоссе','Borovskoye Shosse'),151:('Мичуринский проспект','Michurinsky Prospekt'),216:('Петровский парк','Petrovsky Park')}.items(): R[i].update(local_name=ru,intl_name=la) # renamed in 2024, or spelling
    C=City();ID={}
    def o(i,line,ru=None,la=None):
        t=R[i];ID[i]=C.add(ru or t['local_name'],la or t['intl_name'],fl(t['geo_lat']),fl(t['geo_lon']),line);return ID[i]
    r=lambda a,b:range(a,b+1)
    N={}
    def n(key,ru,la,line,at=None,xy=None):
        if at: xy=(fl(R[at]['geo_lat']),fl(R[at]['geo_lon']))
        N[key]=C.add(ru,la,*(xy or (None,None)),line); return N[key]
    L=[('1','Sokolniçeskaya','#e42313',[[*(o(i,'1') for i in r(1,25)),o(26,'1','Новомосковская','Novomoskovskaya'),n('potapovo','Потапово','Potapovo','1',xy=(55.5526,37.4931))]]),
    ('2','Zamoskvoretskaya','#2c9c4b',[[o(i,'2') for i in r(27,50)]]),('3','Arbatsko-Pokrovskaya','#0072ba',[[o(i,'3') for i in r(51,72)]])]
    f=[o(i,'4') for i in r(73,85)]; k=ID[82]
    L.append(('4','Filyovskaya','#1ebcef',[[ID[i] for i in (73,74,75,76,77,78,79,82,83,84,85)],[ID[80],ID[81],k,ID[83],ID[84],ID[85]]]))
    L+=[('5','Koltsevaya (halka)','#915133',[[o(i,'5') for i in r(86,97)]]),('6','Kalujsko-Rijskaya','#ef7e24',[[o(i,'6') for i in r(98,121)]]),('7','Tagansko-Krasnopresnenskaya','#943e90',[[o(i,'7') for i in r(122,144)]])]
    L.append(('8А','Solntsevskaya','#f2b800',[[n('vnukovo','Аэропорт Внуково','Aeroport Vnukovo','8А',xy=(55.6067,37.2883)),n('pykhtino','Пыхтино','Pykhtino','8А'),*(o(i,'8А') for i in r(145,155)),n('dc8','Деловой центр','Delovoy Tsentr','8А',at=81)]]))
    L.append(('8','Kalininskaya','#f2b800',[[o(i,'8') for i in r(156,163)]]))
    L.append(('9','Serpuhovsko-Timiryazevskaya','#8f9294',[[o(i,'9') for i in r(164,188)]]))
    L.append(('10','Lyublinsko-Dmitrovskaya','#a3bd1f',[[n('fiz','Физтех','Fiztekh','10',xy=(55.9226,37.5467)),n('lian','Лианозово','Lianozovo','10',xy=(55.8975,37.5445)),n('yahr','Яхромская','Yakhromskaya','10'),*(o(i,'10') for i in r(189,211))]]))
    w='11';ring=[n('mr11','Марьина Роща','Maryina Roshcha',w,at=195),n('ri11','Рижская','Rizhskaya',w,at=104),n('so11','Сокольники','Sokolniki',w,at=4),o(272,w),o(262,w),o(263,w),n('ni11','Нижегородская','Nizhegorodskaya',w,at=264),n('te11','Текстильщики','Tekstilshchiki',w,at=138),n('pe11','Печатники','Pechatniki',w,at=204),n('naza','Нагатинский Затон','Nagatinsky Zaton',w),n('klen','Кленовый бульвар','Klenovy Bulvar',w,xy=(55.6755,37.6846)),n('ka11','Каширская','Kashirskaya',w,at=44),n('vars','Варшавская','Varshavskaya',w),n('kakh','Каховская','Kakhovskaya',w,at=182),n('zyuz','Зюзино','Zyuzino',w),n('voro','Воронцовская','Vorontsovskaya',w,at=116),n('no11','Новаторская','Novatorskaya',w),n('ve11','Проспект Вернадского','Prospekt Vernadskogo',w,at=18),n('mi11','Мичуринский проспект','Michurinsky Prospekt',w,at=151),n('amin','Аминьевская','Aminyevskaya',w),n('davy','Давыдково','Davydkovo',w,xy=(55.7153,37.4517)),n('ku11','Кунцевская','Kuntsevskaya',w,at=58),n('tere','Терехово','Terekhovo',w),o(274,w),o(273,w,'Народное Ополчение','Narodnoye Opolcheniye'),o(214,w,None,'Khoroshyovskaya'),o(215,w),o(216,w),o(217,w)]
    L.append((w,'Bolşaya Koltsevaya (büyük halka)','#5fb9bd',[ring])); fill(C,ring)
    L.append(('12','Butovskaya','#93a8d8',[[o(i,'12') for i in r(218,224)]]))
    R[245].update(geo_lat='55.7127',geo_lon='37.6778')
    L.append(('14','Moskova Merkez Halkası (MЦK)','#d4555c',[[o(i,'14') for i in r(231,261)]]))
    L.append(('15','Nekrasovskaya','#de64a1',[[o(i,'15') for i in r(264,271)]]))
    t='16';L.append((t,'Troitskaya','#0f8a6c',[[n('zil','ЗИЛ','ZIL',t,at=247),n('krym','Крымская','Krymskaya',t,at=249),n('akad','Академическая','Akademicheskaya',t,at=113),n('vavi','Вавиловская','Vavilovskaya',t),n('no16','Новаторская','Novatorskaya',t,xy=(C.st[N['no11']]['la'],C.st[N['no11']]['lo'])),n('udn','Университет Дружбы Народов','Universitet Druzhby Narodov',t),n('tyul','Генерала Тюленева','Generala Tyuleneva',t),n('tyut','Тютчевская','Tyutchevskaya',t),n('korn','Корниловская','Kornilovskaya',t),n('komm','Коммунарка','Kommunarka',t),n('nm16','Новомосковская','Novomoskovskaya',t,at=26)]]))
    C.st[N['no16']]['ok']=False
    y='17';L.append((y,'Rublyovo-Arhangelskaya','#5b6770',[[n('dc17','Деловой центр','Delovoy Tsentr',y,at=212),o(213,y),n('zven','Звенигородская','Zvenigorodskaya',y),n('na17','Народное Ополчение','Narodnoye Opolcheniye',y,at=273),n('karb','Бульвар Генерала Карбышева','Bulvar Generala Karbysheva',y)]]))
    for a in L: C.line(*a,ring=a[0] in('5','11','14'))
    for l in C.lines:
        for p in l['p']: fill(C,p)
    bad={(142,163),(11,83),(63,84)}; T=set()
    for i,x in R.items():
        for j in x['stationTransfers']:
            a,b=sorted((i,j))
            if (a,b) not in bad and a in ID and b in ID: T.add((ID[a],ID[b]))
    for a,b in [('ri11',104),('mr11',195),('so11',4),('ni11',264),('ni11',242),('te11',138),('pe11',204),('ka11',44),('kakh',182),('voro',116),('no11','no16'),('ve11',18),('mi11',151),('ku11',58),('ku11',73),('na17',273),(213,254),('dc17',81),('dc17','dc8'),('dc8',81),('dc17',253),('nm16',26),('zil',247),('krym',249),('akad',113)]:
        g=lambda k:N[k] if isinstance(k,str) else ID[k]; T.add(tuple(sorted((g(a),g(b)))))
    C.tr=sorted(T); return C
def spb():
    R=raw('Saint-Petersburg');C=City();ID={}
    def o(i,line): t=R[i];ru=t['local_name'];ID[i]=C.add(ru,lat(ru),fl(t['geo_lat']),fl(t['geo_lon']),line);return ID[i]
    r=lambda a,b:range(a,b+1)
    C.line('1','Kirovsko-Vıborgskaya','#d6083b',[[o(i,'1') for i in r(1,19)]]);C.line('2','Moskovsko-Petrogradskaya','#0078c8',[[o(i,'2') for i in r(20,37)]]);C.line('3','Nevsko-Vasileostrovskaya','#009a49',[[o(i,'3') for i in r(38,49)]])
    C.line('4','Lahtinsko-Pravoberejnaya','#ea7125',[[C.add('Горный институт',lat('Горный институт'),59.93156,30.26301,'4'),*(o(i,'4') for i in r(50,57))]])
    C.line('5','Frunzensko-Primorskaya','#702884',[[o(i,'5') for i in r(58,72)]])
    k=C.st[ID[16]];pu=C.add('Путиловская','Putilovskaya',k['la'],k['lo'],'6');yz=C.add('Юго-Западная','Yugo-Zapadnaya',59.853,30.200,'6',ok=False)
    C.line('6','Krasnoselsko-Kalininskaya','#8a5a3c',[[yz,pu]])
    C.tr=[tuple(sorted((ID[a],ID[b]))) for a,b in [(10,43),(11,51),(12,65),(13,30),(28,42),(29,50),(29,64),(50,64),(44,53)]]+[tuple(sorted((ID[16],pu)))]
    for i in (31,34): C.st[ID[i]]['x']=1
    return C
NOTE=dict(M=["Tek biniş (2 Ocak 2027'den itibaren): Troyka kartıyla 84 ruble, Rus banka kartıyla 93 ruble. Troyka kartını gişeden veya otomattan nakitle alın.",
"Lyublinsko-Dmitrovskaya hattında (10) inşaat var. Dubrovka ile Peçatniki arasının 2027'de uzun süre kapatılması planlanıyor; tarihi açıklanmadı. Metrodaki duyurulara bakın.",
"MЦK halkası (14) yer üstünde gider ve aynı bilet geçer. Banliyö trenleri (MЦД) bu haritada yok."],
P=["Frunzenskaya ve Park Pobedı istasyonları onarım için kapalı. Trenler durmadan geçer. Frunzenskaya'nın Haziran 2027'de, Park Pobedı'nın daha sonra açılması bekleniyor.",
"Tek biniş 2026'da jetonla 95, Podorojnik kartıyla 65 rubleydi. 2027 ücreti henüz kesinleşmemişti.",
"Pulkovo Havalimanı'na metro gitmez. Moskovskaya istasyonundan 39 veya 39Э numaralı otobüse binin."])
def pack():
    out={}
    for k,C in (('M',moscow()),('P',spb())):
        for i,s in enumerate(C.st): assert s['la'],s
        out[k]=dict(s=[[s['r'],s['l'],round(s['la'],4),round(s['lo'],4),s['h'],int(s['ok']),s.get('x',0)] for s in C.st],h=C.lines,t=C.tr,n=NOTE[k])
    return out
METRO_DATE='24 Aralık 2026'
if __name__=='__main__':
    m=pack()
    for k,c in m.items():
        print(k,len(c['s']),{l['n']:len({x for p in l['p'] for x in p}) for l in c['h']},'aktarma',len(c['t']))
        far=[(c['s'][a][0],c['s'][b][0],round(d)) for a,b in c['t'] if (d:=111000*math.hypot(c['s'][a][2]-c['s'][b][2],(c['s'][a][3]-c['s'][b][3])*.56))>700];print('uzak aktarma',far)
        gap=[]
        for l in c['h']:
            for p in l['p']:
                for a,b in zip(p,p[1:]):
                    d=111*math.hypot(c['s'][a][2]-c['s'][b][2],(c['s'][a][3]-c['s'][b][3])*.56)
                    if d>4.5 or d<.3: gap.append((l['n'],c['s'][a][0],c['s'][b][0],round(d,1)))
        print('aralik',gap); print([s[0] for s in c['s'] if not s[5]])
    print([s[1] for s in m['P']['s']])
