# real browser: download once, cut the network AND the server, reopen, identify photos
import subprocess,sys,time,glob,json,random,os
from playwright.sync_api import sync_playwright
n=int(sys.argv[1]) if len(sys.argv)>1 else 24
srv=subprocess.Popen(['python3','-m','http.server','8099','-d','/tmp/w/site'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
with sync_playwright() as p:
    c=p.chromium.launch_persistent_context('/tmp/w/prof%d'%time.time(),executable_path='/usr/bin/google-chrome',headless=True,viewport={'width':430,'height':880},device_scale_factor=1.5,args=['--no-proxy-server'])
    g=c.new_page();errs=[];g.on('pageerror',lambda e:errs.append(str(e)));g.on('console',lambda m:m.type=='error' and errs.append(m.text))
    g.goto('http://localhost:8099/');g.screenshot(path='/tmp/w/s0.png');t=time.time()
    g.click('text=Rehberi indir');g.wait_for_selector('text=Fotoğraf çek',timeout=90000);print('indirme',round(time.time()-t,1));g.close()
    srv.kill();srv.wait();c.set_offline(True)
    g=c.new_page();g.on('pageerror',lambda e:errs.append(str(e)));g.on('console',lambda m:m.type=='error' and errs.append(m.text))
    g.goto('http://localhost:8099/');g.wait_for_selector('text=Fotoğraf çek');g.wait_for_timeout(500);g.screenshot(path='/tmp/w/s1.png')
    D=json.load(open('/tmp/w/site/guide.json'));nm={s['id']:s['tr'] for s in D['sights']}
    J=[j for j in json.load(open('/tmp/gld/jobs.json')) if j[0] in nm and j[2]];random.seed(3);ok=0;T=[]
    for k,i,_ in random.sample(J,n):
        t=time.time();g.set_input_files('#lib',f'/tmp/gld/img/{k}/{i}.jpg');g.wait_for_selector('main .row',timeout=60000) if not T else g.wait_for_function("!document.body.innerText.includes('inceleniyor')&&document.querySelector('main .row')")
        T.append(time.time()-t);top=g.locator('main .row b').all_inner_texts();ok+=top[0]==nm[k]
    print('ilk sirada',ok,'/',n,'(referanstaki fotograflar: yalniz boru hatti testi) ilk sure',round(T[0],1),'sonraki',round(sorted(T[1:])[len(T)//2-1],2))
    g.screenshot(path='/tmp/w/s2.png');g.click('main .row');g.wait_for_timeout(400);g.screenshot(path='/tmp/w/s3.png')
    print('yatay tasma',g.evaluate('document.documentElement.scrollWidth-innerWidth'),'hatalar',errs)
    c.close()
