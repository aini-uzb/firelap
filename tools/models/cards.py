import re
s=open('shot.py').read()
i=s.index("  a=sys.argv[1:]")
s=s[:i]+'''  pg.evaluate("__g.thumbsMake()");d=pg.evaluate("""(()=>{const L=[...document.querySelectorAll('#cards canvas')],c=document.createElement('canvas');c.width=320;c.height=180*L.length;const x=c.getContext('2d');L.forEach((q,i)=>x.drawImage(q,0,0,q.width,q.height,0,i*180,320,180));return c.toDataURL('image/jpeg',.9)})()""")
  open('assets/cards.jpg','wb').write(base64.b64decode(d.split(',')[1]))
  pg.evaluate("__g.tabTo('car')");pg.evaluate("thumbs&&0") if False else None
  pg.wait_for_timeout(300);pg.evaluate("__g.draw()");pg.screenshot(path='e1.png')
'''
open('cards_t.py','w').write(s)
