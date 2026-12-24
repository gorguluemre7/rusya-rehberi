import subprocess,time
from playwright.sync_api import sync_playwright
from PIL import Image
s=subprocess.Popen(['python3','-m','http.server','8098','-d','/tmp/w/site'],stdout=-3,stderr=-3);time.sleep(1)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-proxy-server']);er=[]
    g=b.new_page(viewport={'width':430,'height':932});g.on('pageerror',lambda e:er.append(str(e)));U='http://localhost:8098/';O=[]
    def sh(n,full=False): g.wait_for_timeout(300);g.screenshot(path=f'/tmp/w/p{n}.png',full_page=full);O.append(f'/tmp/w/p{n}.png')
    g.goto(U+'#cumle');sh(0);g.click('text=Bu adrese gitmek');sh(1);g.click('text=Kapat')
    g.goto(U+'#adres');g.fill('[aria-label="Yerin adı"]','Otelimiz');g.fill('textarea','Невский проспект, 57, Санкт-Петербург');g.click('text=Kaydet');g.fill('[aria-label="1 ruble kaç lira"]','0,5');g.fill('[aria-label="Ruble tutarı"]','1.250,50');sh(2)
    print(g.locator('.big').inner_text());g.reload();print('kayit duruyor',g.locator('text=Otelimiz').count(),g.locator('[aria-label="1 ruble kaç lira"]').input_value())
    g.goto(U+'#bilgi');sh(3);g.evaluate('scrollTo(0,9999)');sh(4)
    g.set_viewport_size({'width':430,'height':932});g.goto(U+'#');g.evaluate('scrollTo(0,0)');sh(5);print(er);b.close()
s.kill()
a=[Image.open(x) for x in O];W=Image.new('RGB',(440*len(a),932))
for i,x in enumerate(a):W.paste(x,(i*440,0))
W.save('/tmp/w/pages.png')
D=__import__('json').load(open('/tmp/w/site/guide.json'));W=Image.new('RGB',(9*180,7*122));
for i,x in enumerate(D['sights']):W.paste(Image.open('/tmp/w/site/d/'+x['img']).resize((178,120)),(i%9*180,i//9*122))
W.save('/tmp/w/heroes.png');print([x['id'] for x in D['sights']])
