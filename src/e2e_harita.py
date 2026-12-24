# real browser: map packs, an invented plan file, marks, backup, then network off AND server gone
import json,os,subprocess,sys,time,tempfile
from playwright.sync_api import sync_playwright
PLAN=sys.argv[1] if len(sys.argv)>1 else None; OUT=tempfile.mkdtemp(); DOCS=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','docs')
if not PLAN:
    PLAN=OUT+'/plan.json';st=lambda i,ad,yer,**k:dict(id=i,ad=ad,yer=yer,saat='10.00',tur='gezi',**k)
    json.dump(dict(format='rusya-rehberi-plan',v=1,ad='Örnek',gunler=[
        dict(tarih='2030-01-01',ad='Örnek gün',duraklar=[st('a','Kilise, dışarıdan','kanli_kilise'),st('b','Singer Evi','singer',nasil='yuru'),st('c','Avrora','aurora',istege=True),dict(id='m',ad='Mola',tur='mola')]),
        dict(tarih='2030-01-02',ad='İkinci gün',duraklar=[st('d','Kilise, içeri','kanli_kilise'),st('e','GUM','gum'),st('f','Saray','katerina')])]),open(PLAN,'w'))
srv=subprocess.Popen(['python3','-m','http.server','8098','-d',DOCS],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
U='http://localhost:8098/';shot=lambda n:g.screenshot(path=f'{OUT}/{n}.png')
def ok(c,t):print('OK ' if c else 'HATA',t);bad.append(t) if not c else None
bad=[];errs=[]
try:
  with sync_playwright() as p:
    c=p.chromium.launch_persistent_context(OUT+'/prof',headless=True,executable_path=os.environ.get('CHROMIUM') or None,viewport={'width':430,'height':880},device_scale_factor=2,has_touch=True,args=['--no-proxy-server'],accept_downloads=True)
    c.set_default_timeout(12000)
    def page():
        g=c.new_page();g.on('pageerror',lambda e:errs.append(str(e)));g.on('console',lambda m:m.type=='error' and errs.append(m.text));return g
    g=page();g.goto(U);g.click('text=Rehberi indir');g.wait_for_selector('text=Fotoğraf çek',timeout=120000)
    g.click('#tabs >> text=Plan');g.set_input_files('input[accept*=json]',PLAN);g.wait_for_selector('.days');shot('plan')
    bads=OUT+'/bozuk.json';open(bads,'w').write('{"format":"x"}');g.set_input_files('input[accept*=json]',bads);g.wait_for_selector('text=planı değil');ok(True,'yanlis dosya reddedildi')
    g.click('#tabs >> text=Daha')
    for i in range(3):g.locator('text=Haritayı indir').first.click();g.wait_for_function(f"document.querySelectorAll('main').length&&[...document.querySelectorAll('.soft')].filter(x=>x.textContent.startsWith('Telefonda, internetsiz')).length=={i+1}",timeout=120000)
    shot('daha')
    g.click('#tabs >> text=Plan');g.locator('.stop').first.click();g.click('.states >> text=Dışarıdan gördüm');shot('durak');g.close()
    srv.kill();srv.wait();c.set_offline(True)
    g=page();g.goto(U+'#plan');g.wait_for_selector('.days');ok(g.locator('.stop .mark.disaridan').count()==1,'isaret kapatip acinca duruyor')
    seen=0
    for n in range(g.locator('.days button').count()):
        g.locator('.days button').nth(n).click();seen+=g.locator('.stop .mark').count()
    ok(seen==1,'baska gunun ziyareti etkilenmedi');g.locator('.days button').first.click()
    g.click('text=Bu günü haritada göster');g.wait_for_selector('.pin');g.wait_for_timeout(2500)
    ink=lambda:g.evaluate("(()=>{const s=new Set();for(const c of document.querySelectorAll('.smap canvas')){const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=0;i<d.length;i+=404)s.add(d[i]<<16|d[i+1]<<8|d[i+2])}return s.size})()")
    n=ink();ok(n>20,f'cevrimdisi zemin cizildi ({n} renk)');shot('harita-gun')
    g.locator('.pin').first.click(force=True);g.wait_for_selector('main .card h2');g.wait_for_timeout(1200);shot('harita-kart')
    # GPS refused: manual place still works
    g.click('text=Konumum');g.wait_for_selector('text=Konum alınamadı',timeout=30000);g.click('text=Yerimi elle seç');g.locator('.smap').click(position={'x':40,'y':60});g.wait_for_selector('.me');ok(True,'konum izni yokken elle secim')
    if g.locator('select').count()>1:g.locator('select').first.select_option('yerler')
    for a in ('Moskova','Petersburg','Puşkin'):
        g.click(f'.seg >> text={a}');g.wait_for_selector('.pin');g.wait_for_timeout(2500);n=ink();ok(n>20,f'{a} zemini, {g.locator(".pin").count()} yer, {n} renk');shot('harita-'+a[:3])
    g.click('#tabs >> text=Daha')
    with g.expect_download() as d:g.click('text=Yedek al')
    B=OUT+'/yedek.json';d.value.save_as(B);g.evaluate('localStorage.clear()');g.reload();g.click('#tabs >> text=Daha');g.locator('input[accept*=json]').set_input_files(B);g.wait_for_selector('text=Yedek geri yüklendi')
    g.click('#tabs >> text=Plan');g.wait_for_selector('.days');ok(g.locator('.stop .mark.disaridan').count()==1,'yedekten geri geldi')
    g.click('#tabs >> text=Rehber');g.fill('input[type=search]','Мавзолей');ok(g.locator('main .row').count()==1,'Rusca arama')
    g.fill('input[type=search]','Fabergé');g.click('main .row');g.wait_for_timeout(300);shot('kart');g.click('#tabs >> text=Metro');g.wait_for_selector('.mmap');ok(True,'metro')
    for h in ('','plan','harita','daha','yer/faberge','bilgi'):
        g.goto(U+'#'+h);g.wait_for_timeout(300);w=g.evaluate('document.documentElement.scrollWidth-innerWidth');ok(w<=0,f'yatay tasma yok: {h or "rehber"}')
    c.close()
finally:srv.kill()
print('tarayici hatalari',errs,'\nekranlar',OUT);sys.exit(bool(bad))
