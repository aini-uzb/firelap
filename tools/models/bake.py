import json,base64,numpy as np,cv2
from playwright.sync_api import sync_playwright
import sys
out=[]
with sync_playwright() as p:
  b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);pg=b.new_page();pg.on('console',lambda m:print(m.text[:300]));pg.on('pageerror',lambda e:print('ERR',e))
  pg.goto('http://localhost:8123/bake.html');pg.wait_for_function('window.ready')
  for k in range(8):
    o=pg.evaluate('bake(%d)'%k)
    if 'err' in o: print(k,o);continue
    print(k,o['tris'],round(o['R'],2),o['H'],o['sz'],o['tint'],o['bt'],o['lt'],o['bk']);out.append(o)
import pickle;pickle.dump(out,open('trees.pkl','wb'))
