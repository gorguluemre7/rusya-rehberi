import subprocess,time,sys
from playwright.sync_api import sync_playwright
from PIL import Image
s=subprocess.Popen(['python3','-m','http.server','8097','-d','/tmp/w/site'],stdout=-3,stderr=-3);time.sleep(1)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-proxy-server']);er=[]
    g=b.new_page(viewport={'width':430,'height':932},device_scale_factor=2,has_touch=True);g.on('pageerror',lambda e:er.append(str(e)));g.on('console',lambda m:m.type=='error' and er.append(m.text));U='http://localhost:8097/';O=[]
    def sh(): g.wait_for_timeout(350);f=f'/tmp/w/mm{len(O)}.png';g.screenshot(path=f);O.append(f)
    def pick(lab,txt): g.fill(f'[aria-label="{lab}"]',txt);g.click('.sugg .row')
    g.goto(U+'#metro');g.wait_for_selector('.mmap');sh()
    pick('Nereden','komsomolskaya');pick('Nereye','kropotk');sh();print(g.locator('.steps').inner_text())
    g.evaluate("document.querySelector('.mwrap').scrollIntoView()");sh()
    pick('Nereden','vnukovo');pick('Nereye','vdnkh');print(g.locator('.card h2').first.inner_text(),g.locator('.steps').inner_text());g.evaluate("document.querySelector('.mwrap').scrollIntoView()");sh()
    g.click('text=St. Petersburg');pick('Nereden','moskovskaya');pick('Nereye','admiral');print(g.locator('.steps').inner_text());g.evaluate("document.querySelector('.mwrap').scrollIntoView()");sh()
    g.goto(U+'#');g.goto(U+'#yer/mgu');g.evaluate('scrollTo(0,9999)');sh();g.click('text=Yol tarifi için');sh()
    print('tasma',g.evaluate('document.documentElement.scrollWidth-innerWidth'),er);b.close()
s.kill()
a=[Image.open(x).resize((430,932)) for x in O];W=Image.new('RGB',(440*len(a),932))
for i,x in enumerate(a):W.paste(x,(i*440,0))
W.save('/tmp/w/mm.png')
