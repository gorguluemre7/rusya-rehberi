# real browser: the metro screen from the question to the steps, offline after one visit. CHROMIUM=/path/chrome python3 src/e2e_metro.py
import os,subprocess,sys,tempfile,time
from playwright.sync_api import sync_playwright
PORT=os.environ.get('PORT','8096');OUT=tempfile.mkdtemp();DOCS=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','docs')
srv=subprocess.Popen(['python3','-m','http.server',PORT,'-d',DOCS],stdout=-3,stderr=-3);time.sleep(1);U=f'http://localhost:{PORT}/';bad=[];errs=[]
def ok(c,t):print('OK ' if c else 'HATA',t);bad.append(t) if not c else None
try:
  with sync_playwright() as p:
    c=p.chromium.launch_persistent_context(OUT+'/prof',headless=True,executable_path=os.environ.get('CHROMIUM') or None,viewport={'width':430,'height':932},device_scale_factor=2,has_touch=True,geolocation={'latitude':55.7752,'longitude':37.61},permissions=['geolocation'],args=['--no-proxy-server'])
    c.set_default_timeout(10000);g=c.new_page();g.goto(U);g.evaluate('navigator.serviceWorker.ready.then(()=>1)');g.wait_for_timeout(800);g.close()
    srv.kill();srv.wait();c.set_offline(True);g=c.new_page();g.on('pageerror',lambda e:errs.append(str(e)))
    shot=lambda n:(g.wait_for_timeout(350),g.screenshot(path=f'{OUT}/{n}.png'))
    steps=lambda:g.locator('.way2').inner_text()
    def pick(key,text):g.click('.fld.'+key);g.fill('.pickd input',text);g.locator('.pickd .item').first.click();g.wait_for_function("!document.querySelector('.pickd')")
    clean=lambda:g.evaluate("!/null|undefined|NaN/.test(document.querySelector('main').innerText)&&document.documentElement.scrollWidth<=innerWidth")
    g.goto(U+'#metro');g.wait_for_selector('.trip2');shot('1-soru');ok(clean(),'ilk ekran')
    g.click('main .item:has-text("Kızıl Meydan")');g.wait_for_selector('.way2');shot('2-konumdan');ok('Yürü: Kızıl Meydan' in steps() and clean(),'konumdan yere, internetsiz')
    pick('a','vnukovo');ok('8А numaralı sarı hatta bin' in steps(),'havalimanından');shot('3-havalimani')
    pick('a','çistiye prudi');pick('b','kremlin kated');ok('Chistyye Prudy' in steps() and 'Кутафья башня' in steps(),'Türkçe yazımla istasyon, Kremlin girişi')
    g.click('text=Bu yolu metro haritasında');g.wait_for_selector('.mmap');shot('4-harita');g.click('.pickd [aria-label=Kapat]')
    g.click('[aria-label="Yolu temizle"]');g.click('main .item:has-text("Metro haritası")');g.wait_for_timeout(400);b=g.locator('.mmap').bounding_box()
    for y in range(int(b['y']+b['height']/2),int(b['y']+b['height'])-150,25):
        g.touchscreen.tap(215,y);g.wait_for_timeout(400) # quicker taps would count as a double tap and zoom
        if g.locator('.spot').count():break
    ok(g.locator('.spot >> text=Buraya git').count()==1,'haritada istasyona dokunma');shot('5-harita-istasyon');g.click('.spot >> text=Buraya git');g.wait_for_selector('.way2, main .card h2');ok(clean(),'haritadan varış')
    g.click('text=St. Petersburg');g.click('main .item:has-text("Ermitaj")');g.wait_for_selector('text=Nereden başlıyorsun?');ok(clean(),'konum başka şehirde: başlangıç sorulur');shot('6-konum-uzak')
    g.click('text=Başlangıcı seç');g.fill('.pickd input','pulkovo');g.locator('.pickd .item').first.click();ok('39 veya 39Э' in steps(),'Pulkovo otobüsü')
    pick('b','Katerina Sarayı (');ok('186 veya 342' in steps(),'Puşkin otobüsü');pick('b','kronştadt');ok(g.locator('text=için metro yok').count()==1 and clean(),'metro gitmeyen yer')
    g.goto(U+'#yer/bolsoy');g.click('text=Metroyla nasıl giderim?');g.wait_for_selector('.way2');g.wait_for_timeout(300);ok(g.locator('.fld.b').inner_text().endswith('Bolşoy Tiyatrosu') and g.evaluate('scrollY')==0,'yer sayfasından');shot('7-yerden')
    g.click('text=Yeri haritada göster');g.wait_for_selector('.sheet h2');ok(True,'sokak haritasına geçiş')
    c.close()
finally:srv.kill()
ok(not errs,f'tarayıcı hatası yok {errs}');print('ekranlar',OUT);sys.exit(bool(bad))
