# real browser: map packs, an invented plan file, marks, backup, then network off AND server gone
import json,os,subprocess,sys,time,tempfile
from playwright.sync_api import sync_playwright
PLAN=sys.argv[1] if len(sys.argv)>1 else None; PORT=os.environ.get('PORT','8098'); OUT=tempfile.mkdtemp(); DOCS=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','docs')
if not PLAN:
    # invented way along the Griboyedov canal, only to exercise the screens
    YOL=[dict(tur='yuru',m=420,cizgi=[[59.9399,30.3289],[59.9378,30.3268],[59.9358,30.3259]],adim=[dict(t='Güneye doğru başla',m=250,k=[59.9399,30.3289],s='набережная канала Грибоедова'),dict(t='Sağa dön',m=170,k=[59.9378,30.3268],s='Невский проспект',i='Дом Зингера',c='kitapçı',y='sağında')])]
    YOL2=[dict(tur='yuru',m=300,cizgi=[[59.9358,30.3259],[59.9352,30.3275]],adim=[],hedef=['Невский проспект','Nevski Prospekt']),dict(tur='metro',dk=7,cizgi=[[59.9352,30.3275],[59.9563,30.3188]],binis=['Невский проспект','Nevski Prospekt'],inis=['Горьковская','Gorkovskaya'],hat=['2']),dict(tur='uçak',cizgi='bozuk')]
    PLAN=OUT+'/plan.json';st=lambda i,ad,yer,**k:dict(id=i,ad=ad,yer=yer,saat={'b':'11.00','c':'12.00'}.get(i,'10.00'),tur='gezi',**k)
    json.dump(dict(format='rusya-rehberi-plan',v=1,ad='Örnek',gunler=[
        dict(tarih='2030-01-01',ad='Örnek gün',duraklar=[st('a','Kilise, dışarıdan','kanli_kilise'),st('b','Singer Evi','singer',nasil='yuru',yol=YOL),st('c','Avrora','aurora',istege=True,nasil='metro',yol=YOL2),dict(id='m',ad='Mola',tur='mola')]),
        dict(tarih='2030-01-02',ad='İkinci gün',duraklar=[st('d','Kilise, içeri','kanli_kilise'),st('e','GUM','gum'),st('f','Saray','katerina')])]),open(PLAN,'w'))
srv=subprocess.Popen(['python3','-m','http.server',PORT,'-d',DOCS],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
U=f'http://localhost:{PORT}/';shot=lambda n:g.screenshot(path=f'{OUT}/{n}.png')
def ok(c,t):print('OK ' if c else 'HATA',t);bad.append(t) if not c else None
bad=[];errs=[]
try:
  with sync_playwright() as p:
    c=p.chromium.launch_persistent_context(OUT+'/prof',headless=True,executable_path=os.environ.get('CHROMIUM') or None,viewport={'width':430,'height':880},device_scale_factor=2,has_touch=True,args=['--no-proxy-server'],accept_downloads=True)
    c.set_default_timeout(12000)
    def page():
        g=c.new_page();g.on('pageerror',lambda e:errs.append(str(e)));g.on('console',lambda m:m.type=='error' and errs.append(m.text));return g
    g=page();g.goto(U);g.click('text=Rehberi indir');g.wait_for_selector('.snap',timeout=120000)
    g.click('#tabs >> text=Plan');g.set_input_files('input[accept*=json]',PLAN);g.wait_for_selector('.days');shot('plan')
    bads=OUT+'/bozuk.json';open(bads,'w').write('{"format":"x"}');g.set_input_files('input[accept*=json]',bads);g.wait_for_selector('text=planı değil');ok(True,'yanlis dosya reddedildi')
    g.click('#tabs >> text=Daha')
    for i in range(3):g.locator('.end:text-is("İndir")').first.click();g.wait_for_function(f"document.querySelectorAll('main').length&&[...document.querySelectorAll('.item small')].filter(x=>x.textContent.startsWith('Telefonda, internetsiz')).length=={i+1}",timeout=120000)
    shot('daha')
    g.click('#tabs >> text=Plan');g.locator('.stop:has(img)').first.click();g.click('.states >> text=Dışarıdan gördüm');shot('durak');ok(g.locator('main .hero').count()==1 and g.locator('main h2:has-text("Yakından bak")').count()==1,'durakta fotograf ve bilgi');g.close()
    srv.kill();srv.wait();c.set_offline(True)
    g=page();g.goto(U+'#plan');g.wait_for_selector('.days');ok(g.locator('.stop .mark.disaridan').count()==1,'isaret kapatip acinca duruyor')
    seen=0
    for n in range(g.locator('.days button').count()):
        g.locator('.days button').nth(n).click();seen+=g.locator('.stop .mark[role=img]').count()
    ok(seen==1,'baska gunun ziyareti etkilenmedi');g.locator('.days button').first.click()
    g.click('text=Bu günü haritada göster');g.wait_for_selector('.pin');g.wait_for_timeout(2500)
    ink=lambda:g.evaluate("(()=>{const s=new Set();for(const c of document.querySelectorAll('.smap canvas')){const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=0;i<d.length;i+=404)s.add(d[i]<<16|d[i+1]<<8|d[i+2])}return s.size})()")
    n=ink();ok(n>20,f'cevrimdisi zemin cizildi ({n} renk)');shot('harita-gun')
    g.locator('.pin').first.click(force=True);g.wait_for_selector('.sheet h2');g.wait_for_timeout(1200);shot('harita-kart')
    # the way to a stop, all offline
    ways=g.evaluate("JSON.parse(localStorage['rehber-plan']).gunler[0].duraklar.filter(d=>d.yol.some(l=>l.tur==='yuru'&&l.m>=30&&l.adim.length)).map(d=>d.id)")
    for w in ways[:1 if len(sys.argv)<2 else 99]:
        g.goto(U+'#durak/'+w);g.click('.fold:has(.way) summary');g.wait_for_selector('.way');ok(g.evaluate("(()=>{const i=document.querySelector('main .hero');return !i||i.complete})()"),'durak '+w);shot('yol-durak-'+w)
        g.click('.act:has-text("Yol tarifi")');g.wait_for_selector('.smap .turn');g.wait_for_timeout(1500);ok(g.locator('.smap .turn').count()==g.locator('.turns li').count(),'donusler haritada numarali');shot('yol-harita-'+w)
        g.locator('.sheet .tbody').first.click();g.wait_for_timeout(700);ok(g.locator('.smap .turn').count()>0,'adima dokununca harita oraya gider')
    ok(g.locator('.dtag').count()>0,'mesafe haritada yaziyor');g.click('.sheet .x');g.wait_for_selector('.sheet',state='hidden');g.click('[aria-label="Çizgiler ne anlatıyor"]');g.wait_for_selector('text=Düz çizgi yürüyüş')
    # GPS refused: manual place still works
    g.click('[aria-label=Konumum]');g.wait_for_selector('text=Konum alınamadı',timeout=30000);g.click('text=Elle seç');g.locator('.smap').click(position={'x':60,'y':400});g.wait_for_selector('.me');ok(True,'konum izni yokken elle secim')
    if g.locator('select').count()>1:g.locator('select').first.select_option('yerler')
    for a in ('Moskova','Petersburg','Puşkin'):
        g.click(f'.seg >> text={a}');g.wait_for_selector('.pin');g.wait_for_timeout(2500);n=ink();ok(n>20,f'{a} zemini, {g.locator(".pin").count()} yer, {n} renk');shot('harita-'+a[:3])
    g.goto(U+'#yer/faberge');g.click('.act:has-text("Haritada")');g.wait_for_selector('.pin.on');g.wait_for_timeout(1200);r=g.evaluate("(()=>{const a=document.querySelector('.pin.on').getBoundingClientRect(),b=document.querySelector('.sheet').getBoundingClientRect();return [a.x,a.bottom,b.y]})()");ok(150<r[0]<280 and r[1]<r[2],'secilen yer haritanin gorunen ortasinda')
    g.click('#tabs >> text=Daha')
    with g.expect_download() as d:g.click('text=Yedek al')
    B=OUT+'/yedek.json';d.value.save_as(B);g.evaluate('localStorage.clear()');g.reload();g.click('#tabs >> text=Daha');g.locator('input[accept*=json]').set_input_files(B);g.wait_for_selector('text=Yedek geri yüklendi')
    g.click('#tabs >> text=Plan');g.wait_for_selector('.days');ok(g.locator('.stop .mark.disaridan').count()==1,'yedekten geri geldi')
    g.click('#tabs >> text=Rehber');g.fill('input[type=search]','Мавзолей');ok(g.locator('main .item').count()==1,'Rusca arama')
    g.fill('input[type=search]','Fabergé');g.click('main .item');g.wait_for_timeout(300);shot('kart');g.click('#tabs >> text=Metro');g.wait_for_selector('.trip2');ok(True,'metro')
    g.click('#tabs >> text=Rehber');g.evaluate('scrollTo(0,900)');g.wait_for_timeout(200);g.evaluate("addEventListener('click',()=>window.y0=scrollY,{capture:true,once:true})");g.locator('.sight').nth(9).click();g.wait_for_selector('.hero');ok(g.evaluate('scrollY')==0,'kart basindan acilir');g.click('#back');g.wait_for_selector('.sights');g.wait_for_timeout(200);y=g.evaluate('[y0,scrollY]');ok(abs(y[0]-y[1])<5,f'geri donunce liste kaldigi yerde {y}')
    g.locator('.sight').first.click();g.wait_for_selector('.hero');g.click('.act:has-text("Gezdim")');g.go_back();g.wait_for_selector('.sights');ok(g.locator('.seen').count()>=1,'gezilen yer listede isaretli')
    g.goto(U+'#kur');g.locator('.field input').nth(0).fill('1500');g.locator('.field input').nth(1).fill('0,5');ok('750 lira' in g.inner_text('.sumline'),'kur cevirici')
    g.goto(U+'#adres');g.locator('.field input').fill('Otel');g.locator('.field textarea').fill('Невский проспект, 1');g.click('text=Kaydet');g.click('text=Taksiciye göster');g.wait_for_selector('dialog[open]');g.click('text=Kapat');ok(g.locator('main .card h2:text-is("Otel")').count()==1,'adres kaydi')
    # museum works: museum -> list -> work -> next work, and back the same way; all offline
    g.goto(U+'#yer/kislik_saray');g.click('text=Öne çıkan eserler');g.wait_for_selector('h2:text-is("Genelkurmay Binası")');g.wait_for_timeout(600);ok(g.evaluate("[...document.querySelectorAll('main .item img')].slice(0,5).every(i=>i.complete&&i.naturalWidth>0)"),'listede kucuk fotograflar');shot('eser-liste')
    W=g.evaluate("fetch('guide.json').then(r=>r.json()).then(d=>Object.values(d.eserler).flatMap(m=>m.eserler.map(e=>[e.id,!!e.img])))")
    g.locator('main .item:has(img)').first.click();g.wait_for_selector('.where');g.click('h2:text-is("Sıradaki eser") + .group .item');g.wait_for_timeout(300);g.click('#back');g.wait_for_selector('h2:text-is("Genelkurmay Binası")');g.click('#back');g.wait_for_selector('.states, .acts');ok('kislik_saray' in g.url,'eserden muzeye geri donus')
    g.goto(U+'#eser/ogul');g.wait_for_selector('.where');g.click('#back');ok('muze/kislik_saray' in g.url or 'yer/kislik_saray' in g.url,'dogrudan acilan eserden geri')
    bozuk=[]
    for i,img in W:
        g.goto(U+'#eser/'+i);g.wait_for_selector('.where')
        if img:
            try:g.wait_for_function("(()=>{const i=document.querySelector('main .hero');return i&&i.complete&&i.naturalWidth>200})()",timeout=4000)
            except Exception:bozuk.append(i)
        if g.evaluate('document.documentElement.scrollWidth-innerWidth')>0:bozuk.append(i+' tasma')
    ok(not bozuk,f'{len(W)} eser cevrimdisi acildi {bozuk}');g.goto(U+'#eser/ogul');g.wait_for_selector('.where');g.wait_for_timeout(300);shot('eser')
    g.goto(U+'#');g.fill('input[type=search]','rembrandt');ok(g.locator('main .item').count()==2,'eser arama')
    # the "Bugün" part on an invented trip day; a preview before the trip
    g.goto(U+'#plan');g.click('.seg >> text=Bugün');g.wait_for_selector('.next');shot('bugun-once');ok(g.locator('.states').count()==0,'geziden once yalniz deneme gorunumu')
    if len(sys.argv)<2:
        import datetime;T=lambda h:g.clock.set_fixed_time(datetime.datetime(2030,1,1,h,5));nxt=lambda:g.inner_text('.next h2')
        g.evaluate("localStorage.removeItem('rehber-durum')");T(10);g.reload();g.wait_for_selector('.next');shot('bugun');ok(g.locator('.seg [aria-pressed=true]').inner_text()=='Bugün','gezi gunu Bugün acilir')
        first=nxt();g.click('.states >> text=Gezdim');ok(nxt()!=first and g.evaluate('scrollY')==0,'isaretleyince sonraki durak gelir')
        g.click('text=Geri al');ok(nxt()==first,'geri al');T(12);g.reload();g.wait_for_selector('.next');ok(nxt()==first,'geri alinan durak yeniden acinca da sirada')
        g.click('.states >> text=Gezdim');g.click('.next .act:has-text("Yol tarifi")');g.wait_for_selector('.smap .turn');g.click('#tabs >> text=Plan');g.wait_for_selector('.next');ok(True,'yol tarifi haritada')
        g.click('.states >> text=Sonra');g.click('.fold:has-text("Geride kalanlar") summary');g.click('text=Şimdi git');ok(nxt()=='Singer Evi','sonraya birakilan yere donus')
        for _ in range(3):g.locator('.next .states button').first.click()
        g.wait_for_selector('text=Bugünkü plan bitti');ok(g.locator('text=Sıradaki gün').count()==1,'gun bitince yarin');shot('bugun-bitti')
    for h in ('','plan','harita','daha','yer/faberge','muze/tretyakov','eser/bogatirlar','bilgi','cumle','adres','kur','kaynak','metro'):
        g.goto(U+'#'+h);g.wait_for_timeout(300);w=g.evaluate('document.documentElement.scrollWidth-innerWidth');ok(w<=0,f'yatay tasma yok: {h or "rehber"}')
    c.close()
finally:srv.kill()
print('tarayici hatalari',errs,'\nekranlar',OUT);sys.exit(bool(bad))
