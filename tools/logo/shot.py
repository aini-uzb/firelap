import sys,time,threading,http.server,functools
from playwright.sync_api import sync_playwright
import os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(*a): pass
    def end_headers(s): s.send_header('cache-control','no-store'); super().end_headers()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory='../../game')); threading.Thread(target=srv.serve_forever,daemon=True).start()
W,Hh=map(int,(sys.argv[1] if len(sys.argv)>1 else '1920x1080').split('x')); TS=[float(t) for t in (sys.argv[2] if len(sys.argv)>2 else '1,2.6').split(',')]; name=sys.argv[3] if len(sys.argv)>3 else 'l'; calm='calm' in sys.argv; js=[a[3:] for a in sys.argv if a.startswith('js=')]
with sync_playwright() as p:
    b=p.chromium.launch(args=[]); pg=b.new_page(viewport=dict(width=W,height=Hh),reduced_motion='reduce' if calm else 'no-preference')
    pg.on('console',lambda m:print('console',m.text)); pg.on('pageerror',lambda e:print('err',e)); req=[]; pg.on('request',lambda r:req.append(r.url.split('/')[-1]))
    for u in ('**/main.js','**/desktop/*'): pg.route(u,lambda r:r.abort())
    pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html')
    pg.add_style_tag(content='#menu,#hud,#touch{display:none!important}')
    pg.evaluate('__ld.step("net");0')
    for j in js: print(pg.evaluate(j))
    # своё время: останавливаем все движения и ставим момент
    for t in TS:
        pg.evaluate('''t=>{__ld.step(t>3?"cars":"city");for(const a of document.getAnimations()){a.pause();const d=a.effect.getComputedTiming().delay||0;a.currentTime=t*1000}}''',t); pg.wait_for_timeout(150); pg.screenshot(path=f'{name}_{t:g}.png')
    print(len(pg.evaluate('document.getAnimations().map(a=>1)')),'движений; запросов webp:',sorted(r for r in req if 'webp' in r)); b.close()
