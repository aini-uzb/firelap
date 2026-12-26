"""Картинка улицы: вывески, вертикальные вывески, афиши, двери, решётки, ставни. Всё нарисовано здесь, марки выдуманы.
python tools/env/street.py [браузер]   складывает game/assets/street.webp (цвет, в прозрачности: что светится ночью) и game/street_map.js (где что лежит)
Рисует обычный браузер без окна: две одинаковые страницы, на второй белым отмечено то, что светится."""
import json, os, subprocess, sys, tempfile, base64
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); W, H = 2048, 2048; OUT = os.environ.get('STREET_OUT') or os.path.join(ROOT, 'game')
BROWSER = sys.argv[1] if len(sys.argv) > 1 else r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
F = {'S': "Sofia", 'T': "Tektur", 'X': "'Exo 2'", 'G': "Geologica", 'Z': "Cinzel", 'I': "Italiana", 'J': "Josefin", 'C': "Cormorant", 'V': "Vibes", 'P': "Poiret", 'B': "Bodoni", 'N': "Tenor"}
# вывески: имя, чем торгует (0 ресторан и шампанское, 1 ювелирный дом, 2 галерея и редкие книги, 3 мода, 4 часы, 5 парфюм, 6 салон и спа, 7 клуб, 8 цветы, 9 автосалон и яхты, 10 отель и банк),
# отделка, шрифт, размер, приписка, монограмма. Все имена выдуманы, настоящих марок здесь нет
S = [
    ('La Vorelle', 0, 'noir', 'I', 54, 'RESTAURANT', 'V'), ('Perlenne', 0, 'emerald', 'C', 56, 'CHAMPAGNE BAR', 'P'), ('CAVIARRA', 0, 'midnight', 'Z', 44, 'CAVIAR HOUSE', ''), ('Café Orvelle', 0, 'ivory', 'I', 50, 'PATISSERIE', 'O'),
    ('The Gilt Room', 0, 'noir', 'C', 50, 'COCKTAILS', ''), ('Dolcevere', 0, 'bordeaux', 'I', 52, 'CHOCOLATIER', 'D'), ('AUVRELLE', 1, 'noir', 'Z', 46, 'HIGH JEWELLERY', 'A'), ('Castavere', 1, 'ivory', 'C', 58, 'DIAMONDS', 'C'),
    ('ORLENNE', 1, 'emerald', 'B', 46, 'FINE JEWELS', 'O'), ('Halvenne', 1, 'midnight', 'I', 56, 'JEWELLERS', 'H'), ('Galerie Obrenne', 2, 'ivory', 'N', 38, 'CONTEMPORARY ART', ''), ('VOSSMERE', 2, 'noir', 'J', 44, 'ART GALLERY', ''),
    ('Quillmore', 2, 'emerald', 'C', 56, 'RARE BOOKS', 'Q'), ('CORVENZA', 3, 'noir', 'B', 48, 'COUTURE', ''), ('Vaudrelle', 3, 'ivory', 'I', 56, 'EVENING WEAR', 'V'), ('Hartwyck &amp; Sons', 3, 'midnight', 'C', 44, 'BESPOKE TAILORS', ''),
    ('BELMARCHI', 3, 'brass', 'N', 42, 'LEATHER GOODS', ''), ('Sablienne', 3, 'noir', 'V', 50, 'SILK HOUSE', 'S'), ('ALDMERE', 3, 'bordeaux', 'Z', 46, 'SHOEMAKERS', 'A'), ('KESSENDORF', 4, 'noir', 'Z', 40, 'FINE TIMEPIECES', 'K'),
    ('Montrelac', 4, 'emerald', 'C', 56, 'WATCHMAKERS', 'M'), ('OSTRANDE', 4, 'brass', 'B', 46, 'CHRONOMETERS', ''), ('Tavernhall', 4, 'midnight', 'C', 54, 'WATCHES SINCE 1884', 'T'), ('Ambrelune', 5, 'ivory', 'I', 54, 'PARFUMERIE', 'A'),
    ('VELISSE', 5, 'noir', 'P', 58, 'PARFUM', ''), ('Olvanne', 5, 'bordeaux', 'C', 58, 'FRAGRANCE HOUSE', 'O'), ('Celandre', 6, 'ivory', 'C', 58, 'HAIR AND BEAUTY', 'C'), ('AURELANE', 6, 'emerald', 'P', 50, 'SPA', 'A'),
    ('The Ninth Note', 7, 'neon', 'C', 50, '', '#ffb45a'), ('Blue Meridian', 7, 'neon', 'I', 52, '', '#5ab8ff'), ('ONYXA', 7, 'neon', 'P', 62, '', '#e8d6ff'), ('Regalia Cinema', 7, 'bulb', 'Z', 36, '', ''),
    ('Rosamere', 8, 'ivory', 'V', 52, 'FLORIST', 'R'), ('Fleurienne', 8, 'emerald', 'I', 52, 'FLOWERS', 'F'), ('STRATTON VANE', 9, 'noir', 'J', 38, 'MOTOR CARS', ''), ('AURIC MOTORS', 9, 'midnight', 'N', 38, 'CLASSIC AND SPORT', ''),
    ('Halcyonne', 9, 'ivory', 'I', 54, 'YACHTS', 'H'), ('GRAND SERENNE', 10, 'noir', 'Z', 34, 'HOTEL', 'S'), ('Valtore &amp; Co', 10, 'brass', 'C', 52, 'PRIVATE BANK', ''), ('The Marlowe Crest', 10, 'bordeaux', 'C', 42, 'RESIDENCES', ''),
]
# вертикальные вывески у стены: текст, отделка, цвет неона, шрифт
B = [('HOTEL', 'noir', '', 'Z'), ('CINEMA', 'bordeaux', 'bulb', 'Z'), ('BAR', 'neon', '#ffb45a', 'P'), ('CAFE', 'emerald', '', 'I'), ('COUTURE', 'noir', '', 'B'), ('GALLERY', 'ivory', '', 'N'), ('THEATRE', 'bordeaux', 'bulb', 'Z'), ('CLUB', 'neon', '#5ab8ff', 'P'),
     ('SPA', 'ivory', '', 'I'), ('CAVIAR', 'midnight', '', 'Z'), ('FASHION', 'noir', '', 'N'), ('JAZZ', 'neon', '#d9a8ff', 'P'), ('PARFUM', 'noir', '', 'I'), ('WATCHES', 'emerald', '', 'Z'), ('JEWELS', 'midnight', '', 'B'), ('LOUNGE', 'brass', '', 'N')]
P = [('Jazz on<br>the Roof', 'July 14', '#10182a', '#e8c37a', 'moon'), ('City<br>Grand Prix', 'Season 95', '#7a1218', '#f6e3c0', 'speed'), ('Moonlight<br>Sonata', 'Parus Theatre', '#1c1226', '#e6d2f2', 'moon'), ('Concours<br>of Elegance', 'Port, Dock 4', '#e9dfc8', '#20242a', 'speed'), ('Riviera<br>Regatta', 'Every Sunday', '#0c3f4c', '#f4e2b0', 'sun'), ('Midnight<br>Run', '10 km', '#0b0d10', '#d8b066', 'speed'), ('Orchid<br>Garden', 'Exhibition', '#efe8da', '#2b4a3a', 'sun'), ('Cinema<br>and Stars', 'Park, 9 pm', '#2a0f22', '#f0b88a', 'moon')]
M, C = {}, []  # место каждой картинки и сама разметка


def cell(k, x, y, w, h, html): M[k] = [x, y, w, h]; C.append(f'<div class=c style="left:{x}px;top:{y}px;width:{w}px;height:{h}px">{html}</div>')


# отделка: камень или металл, цвет букв. Мрамор рисует шум с тонкими жилами, у каждой вывески свой рисунок
SKIN = {'noir': ('#0b0b0e', '#d9c7a0', 'gold', .22), 'emerald': ('#062a22', '#7fb59c', 'gold', .16), 'midnight': ('#0b1424', '#8aa3c8', 'gold', .2), 'bordeaux': ('#2c0a12', '#b98a8a', 'gold', .16), 'ivory': ('#e9e2d3', '#a8957a', 'dark', .5), 'brass': ('#b48a45', '#fff0c0', 'dark', 0)}
SEED = [0]


def stone(st, w, h):
    bg, vein, _, k = SKIN[st]; SEED[0] += 1; n = SEED[0]
    if st == 'brass': return f'<i style="background:linear-gradient(100deg,#8f6a2e,#d8b26a 18%,#a67c38 34%,#e8c880 52%,#9c7334 70%,#d2aa60 88%,#8a662c)"></i><i style="background:repeating-linear-gradient(90deg,#fff0 0 2px,#0000000d 2px 3px)"></i>'
    return (f'<svg class=mb width={w} height={h}><filter id=m{n} x=0 y=0 width=100% height=100%><feTurbulence type=fractalNoise baseFrequency="{.0045 + n % 5 * .0007:.4f} {.013 + n % 3 * .003:.4f}" numOctaves=5 seed={n * 7 + 3} /><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  3.2 0 0 0 -1.1"/>'
            f'<feComponentTransfer><feFuncA type=table tableValues="0 0 0 .05 .1 1 .08 .03 0 0 0 .04 .5 .03 0 0"/></feComponentTransfer><feComposite in2=SourceGraphic operator=in result=v /><feFlood flood-color="{vein}" flood-opacity="{k}"/><feComposite in2=v operator=in /></filter><rect width={w} height={h} fill="{bg}"/><rect width={w} height={h} fill="#fff" filter="url(#m{n})"/></svg>')


def mono(c, dark):
    g = '#4a3820' if dark else '#dcb468'
    return f'<svg class=mo width=62 height=62 viewBox="0 0 62 62"><g fill=none stroke="{g}"><circle cx=31 cy=31 r=29.5 stroke-width=1.6 /><circle cx=31 cy=31 r=25.5 stroke-width=.8 /></g><text x=31 y=43 text-anchor=middle font-family=Cinzel font-size=33 font-weight=500 fill="{g}" class=on_>{c}</text></svg>'


def sign(t, kind, st, f, sz, sub, mg, w, h):
    fs = F[f]
    if st == 'neon': return f'<div class=b style="background:#0a0a0d">{stone("noir", w, h)}<div class="fr on" style="color:{mg}"></div><div class="t on ne" style="--n:{mg};font:400 {sz}px/1 {fs};color:{mg};letter-spacing:.05em">{t}</div></div>'
    if st == 'bulb': return f'<div class=b>{stone("bordeaux", w, h)}<div class="bl on" style="color:#ffd890"></div><div class="t on au" style="font:600 {sz}px/1 {fs};letter-spacing:.06em">{t}</div></div>'
    dark = SKIN[st][2] == 'dark'; cl = 'dk' if dark else 'au'; up = t.replace('&amp;', '&').isupper(); sp = .16 if up else .03
    tx = f'<div><div class="t on {cl}" style="font:{700 if f == "B" else 600 if f in "ZCJ" else 400} {sz}px/1.04 {fs};letter-spacing:{sp}em;margin-right:-{sp}em">{t}</div><div class="t sub {cl}" style="font:400 12.5px/1 Josefin;letter-spacing:.42em;margin:7px -.42em 0 0">{sub}</div></div>'
    return f'<div class=b>{stone(st, w, h)}<div class="ed {cl}e"></div><div class=rw>{mono(mg, dark) if mg else ""}{tx}</div></div>'


for i, (t, k, st, f, sz, sub, mg) in enumerate(S): cell(f's{i}', i % 4 * 512, i // 4 * 104, 512, 104, sign(t, k, st, f, sz, sub, mg, 512, 104))
for i, (t, st, nc, f) in enumerate(B):
    n = len(t); fz = min(66, round(392 / n * .86)); L = ''.join(f'<span>{c}</span>' for c in t); neon = st == 'neon'; dark = not neon and SKIN[st][2] == 'dark'
    ed = f'<div class="fr on" style="color:{nc}"></div>' if neon else '<div class="bl on" style="color:#ffd890"></div>' if nc == 'bulb' else f'<div class="ed {"dk" if dark else "au"}e"></div>'
    cell(f'v{i}', i * 128, 1040, 128, 448, f'<div class="b vv">{stone("noir" if neon else st, 128, 448)}{ed}<div class="t on {"ne" if neon else "dk" if dark else "au"} v" style="--n:{nc or "#fff"};font:{700 if f == "B" else 600 if f == "Z" else 400} {fz}px/1.12 {F[f]};{"color:" + nc if neon else ""}">{L}</div></div>')
art = {'moon': '<circle cx=88 cy=74 r=40 fill="currentColor" opacity=.9/><path d="M0 210 L40 150 L70 190 L110 130 L150 200 L176 170 V280 H0Z" fill="currentColor" opacity=.35/>', 'speed': ''.join(f'<path d="M-20 {38+q*19} L200 {-12+q*19} V{-4+q*19} L-20 {49+q*19}Z" fill="currentColor" opacity={.12+.1*q:.2f} />' for q in range(6)), 'sun': '<circle cx=88 cy=96 r=46 fill="currentColor"/>' + ''.join(f'<path d="M88 96 L{88+int(140*__import__("math").cos(a*.5236-.09))} {96+int(140*__import__("math").sin(a*.5236-.09))} L{88+int(140*__import__("math").cos(a*.5236+.09))} {96+int(140*__import__("math").sin(a*.5236+.09))}Z" fill="currentColor" opacity=.3 />' for a in range(12))}
for i, (t, s, bg, fg, a) in enumerate(P): cell(f'p{i}', i * 176, 1488, 176, 280, f'<div class="b lit po" style="background:{bg};color:{fg};--e:.55"><svg width=176 height=280>{art[a]}</svg><div class=pt style="font:400 {[36,31,36,31][i % 4]}px/1 {F["INCB"[i % 4]]}">{t}</div><div class=ps style="font:400 15px Josefin;letter-spacing:.14em">{s}</div></div>')
# двери: подъезд, магазин, ворота, служебная; решётки и кондиционер; ставни; доска с меню; закрытые ставни бутиков и панно
X = 8 * 176
def door(bg, body): return f'<div class=b style="background:{bg}">{body}</div>'
def pane(x, y, w, h, c='#1b2a30', e=.5): return f'<div class="pn lit" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;background:linear-gradient(160deg,#5a7480,{c} 45%,#26363c);--e:{e}"></div>'
cell('d0', X, 1488, 128, 280, door('#4a2c1c', '<i class=wd></i>' + ''.join(f'<div class=pl style="left:{x}px;top:{y}px;width:44px;height:{h}px"></div>' for x in (12, 72) for y, h in ((120, 56), (188, 80))) + pane(14, 34, 40, 74) + pane(74, 34, 40, 74) + '<div class=hd style="left:54px;top:150px"></div><div class=ln style="left:63px"></div><div class=no>12</div>'))
cell('d1', X + 128, 1488, 128, 280, door('#23272b', pane(8, 10, 53, 262, '#1d3138', .55) + pane(67, 10, 53, 262, '#1d3138', .55) + '<div class=bar style="left:48px;top:96px"></div><div class=bar style="left:74px;top:96px"></div><div class=op>Open</div>'))
cell('d2', X + 256, 1488, 128, 280, door('#5b666d', '<div class=pl style="left:12px;top:14px;width:104px;height:252px;opacity:.5"></div><div class=vent style="left:28px;top:40px"></div><div class=hd style="left:100px;top:146px"></div><div class=wn>Private</div><i class=gr></i>'))
cell('d3', X + 384, 1488, 128, 280, door('#1f4a3f', '<div class=pl style="left:12px;top:150px;width:104px;height:112px"></div>' + pane(14, 34, 100, 104) + '<div class=cr></div><div class=hd style="left:104px;top:150px"></div><div class=no>7</div>'))
cell('g0', X + 512, 1488, 128, 128, '<div class=b style="background:#d9dcd8"><svg width=128 height=128><rect x=6 y=6 width=116 height=116 rx=8 fill="#c8ccc8" stroke="#8f9591" stroke-width=3 /><circle cx=54 cy=64 r=42 fill="#1c2022"/>' + ''.join(f'<path d="M54 64 L{54+40*__import__("math").cos(a*1.2566):.0f} {64+40*__import__("math").sin(a*1.2566):.0f} L{54+38*__import__("math").cos(a*1.2566+.7):.0f} {64+38*__import__("math").sin(a*1.2566+.7):.0f}Z" fill="#6f7779"/>' for a in range(5)) + ''.join(f'<circle cx=54 cy=64 r={r} fill=none stroke="#a8aeab" stroke-width=1.6 />' for r in range(8, 44, 5)) + ''.join(f'<path d="M104 {20+q*8} h14" stroke="#7c8380" stroke-width=3 />' for q in range(11)) + '</svg></div>')
cell('g1', X + 512, 1616, 128, 128, '<div class=b style="background:#6d757a"><svg width=128 height=128>' + ''.join(f'<rect x=6 y={6+q*12} width=116 height=9 fill="#3a4146"/><rect x=6 y={6+q*12} width=116 height=3 fill="#99a2a7"/>' for q in range(10)) + '</svg></div>')
crest = lambda cx, cy, r, ch, f, z: f'<g fill=none stroke="#d9b36a"><circle cx={cx} cy={cy} r={r} stroke-width=3 /><circle cx={cx} cy={cy} r={r-8} stroke-width=1.2 /></g><text x={cx} y={cy+z*.36:.0f} text-anchor=middle fill="#e8c784" style="font:400 {z}px {f}">{ch}</text>'
cell('r0', 0, 1768, 384, 280, '<div class=b style="background:#1a1512"><div class=roll style="opacity:.55"></div><svg width=384 height=280><rect x=14 y=14 width=356 height=252 fill=none stroke="#b98d4c" stroke-width=2 />' + crest(192, 112, 58, 'V', F['Z'], 64) + f'<text x=192 y=214 text-anchor=middle fill="#e8c784" style="font:500 25px {F["J"]};letter-spacing:.3em">OPENING SOON</text><text x=192 y=242 text-anchor=middle fill="#b99a66" style="font:400 17px {F["C"]};letter-spacing:.16em">FLAGSHIP BOUTIQUE</text></svg></div>')
cell('r1', 384, 1768, 384, 280, '<div class=b style="background:#10231d"><div class=roll style="opacity:.5"></div><svg width=384 height=280><rect x=14 y=14 width=356 height=252 fill=none stroke="#b98d4c" stroke-width=2 />' + f'<text x=192 y=138 text-anchor=middle fill="#e8c784" style="font:400 56px {F["I"]};letter-spacing:.08em">Atelier</text><path d="M112 164 H272" stroke="#b98d4c" stroke-width=1.5 /><text x=192 y=196 text-anchor=middle fill="#b99a66" style="font:500 18px {F["J"]};letter-spacing:.3em">BY APPOINTMENT</text></svg></div>')
cell('r2', 768, 1768, 256, 280, f'<div class=b>{stone("noir", 256, 280)}<svg width=256 height=280 style="position:absolute;inset:0;z-index:2"><rect x=16 y=16 width=224 height=248 fill=none stroke="#b98d4c" stroke-width=2 />' + ''.join(f'<path d="M128 {176-q*9} C{128-26-q*9} {150-q*12} {128-34-q*8} {112-q*9} 128 {60+q*9} C{128+34+q*8} {112-q*9} {128+26+q*9} {150-q*12} 128 {176-q*9}Z" fill=none stroke="#d9b36a" stroke-width=1.6 />' for q in range(4)) + f'<text x=128 y=222 text-anchor=middle fill="#e8c784" style="font:400 24px {F["Z"]};letter-spacing:.14em">LUMENNE</text><text x=128 y=244 text-anchor=middle fill="#b99a66" style="font:500 12px {F["J"]};letter-spacing:.3em">PRIVATE GARDENS</text></svg></div>')
cell('m0', 1024, 1768, 128, 192, '<div class=b style="background:#191c1b"><div class=fr2 style="color:#a8794a"></div><div class=pt style="top:16px;font:400 27px Italiana;color:#e8c98c">Menu</div>' + ''.join(f'<div style="position:absolute;left:20px;top:{58+q*21}px;font:400 15px Cormorant;color:#e6dfcd;width:88px;display:flex;justify-content:space-between"><span>{a}</span><span>{b}</span></div>' for q, (a, b) in enumerate((('Oysters', 48), ('Caviar', 120), ('Lobster', 86), ('Truffle', 64), ('Mousse', 22), ('Brut', 35)))) + '</div>')
def kiosk(t, st, f, sz):
    c = 'dk' if SKIN[st][2] == 'dark' else 'au'; return f'<div class=b>{stone(st, 256, 128)}<div class="ed {c}e"></div><div class="t on {c}" style="font:400 {sz}px/1.02 {F[f]};letter-spacing:.08em">{t}</div></div>'


cell('k0', 1152, 1768, 256, 128, '' + kiosk('GELATO', 'midnight', 'I', 50) + '')
cell('k1', 1152, 1896, 256, 128, '' + kiosk('CHAMPAGNE', 'noir', 'Z', 30) + '')
cell('k2', 1408, 1768, 256, 128, '' + kiosk('PRESS', 'emerald', 'N', 48) + '')
cell('k3', 1408, 1896, 256, 128, '' + kiosk('South<br>Pier', 'ivory', 'I', 46) + '')
cell('w0', 1024, 1960, 128, 88, '<div class=b style="background:repeating-linear-gradient(-45deg,#e0a818 0 14px,#17181a 14px 28px)"></div>')
cell('u0', 1664, 1768, 192, 192, '<div class="b lit" style="background:#101418;--e:.8"><svg width=192 height=192 color="#4dffb0">' + ''.join(f'<rect x={14+(q%4)*42} y={14+q//4*42} width=36 height=36 fill="{c}"/>' for q, c in enumerate(['#d8262a', '#f0a01e', '#1f6fd0', '#e8e2d4', '#2f9a5a', '#e8e2d4', '#c02a7a', '#f2d23a', '#1f9aa8', '#e06a2a', '#e8e2d4', '#7a3ab0', '#f0a01e', '#1f6fd0', '#d8262a', '#2f9a5a'])) + '</svg></div>')
for i, (t, f, x, y) in enumerate((('SEVERLINE', "900 31px 'Exo 2'", 1664, 1960), ('Meridienne', '900 31px Geologica', 1856, 1768), ('PORT 95', '900 50px Sofia', 1856, 1856), ('OKEANA', '900 42px Tektur', 1856, 1944))):
    cell(f'c{i}', x, y, 192, 88, f'<div class=b style="background:#fff"><div class=t style="font:{f};color:#15181c">{t}</div><div style="font:700 13px Sofia;color:#333">{["2 480 KG", "NET 28 T", "TARE 2.3 T", "SERIES 95"][i]}</div></div>')
CSS = """@font-face{font-family:Cinzel;font-weight:100 900;src:url(B/Cinzel.ttf)}@font-face{font-family:Italiana;font-weight:100 900;src:url(B/Italiana.ttf)}@font-face{font-family:Josefin;font-weight:100 900;src:url(B/Josefin.ttf)}@font-face{font-family:Cormorant;font-weight:100 900;src:url(B/Cormorant.ttf)}@font-face{font-family:Vibes;font-weight:100 900;src:url(B/GreatVibes.ttf)}@font-face{font-family:Poiret;font-weight:100 900;src:url(B/Poiret.ttf)}@font-face{font-family:Bodoni;font-weight:100 900;src:url(B/Bodoni.ttf)}@font-face{font-family:Tenor;font-weight:100 900;src:url(B/Tenor.ttf)}
@font-face{font-family:Sofia;font-weight:1 1000;src:url(A/sofia-sans-condensed-cyrillic-wght-normal.woff2);unicode-range:U+400-4FF}@font-face{font-family:Sofia;font-weight:1 1000;src:url(A/sofia-sans-condensed-latin-wght-normal.woff2);unicode-range:U+0-2FF,U+2116}
@font-face{font-family:Tektur;font-weight:400 900;src:url(A/t-cyrillic.woff2);unicode-range:U+400-4FF}@font-face{font-family:Tektur;font-weight:400 900;src:url(A/t-latin.woff2);unicode-range:U+0-2FF}
@font-face{font-family:'Exo 2';font-weight:100 900;src:url(A/x-cyrillic.woff2);unicode-range:U+400-4FF}@font-face{font-family:'Exo 2';font-weight:100 900;src:url(A/x-latin.woff2);unicode-range:U+0-2FF}@font-face{font-family:Geologica;font-weight:100 900;src:url(A/geologica.woff2)}
*{box-sizing:border-box}body{margin:0;background:#000;width:2048px;height:2048px;position:relative;overflow:hidden}.c{position:absolute;overflow:hidden}.b{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden}.b>i{position:absolute;inset:0}
.t{position:relative;white-space:nowrap;text-align:center}.sub{margin-top:1px;letter-spacing:.14em}.ch{text-shadow:0 1px 0 #0006,0 2px 0 #0005,2px 5px 5px #0007}.low{text-shadow:0 2px 0 #0008}.v{display:flex;flex-direction:column;align-items:center}
.ne{color:color-mix(in srgb,var(--n) 55%,#fff)!important;text-shadow:0 0 10px var(--n),0 0 22px var(--n)}.sh{background:linear-gradient(#ffffff2e,#fff0 30%,#0000 70%,#0003);box-shadow:inset 0 0 0 3px #0005,inset 0 0 0 5px #ffffff1c}.rib{background:repeating-linear-gradient(90deg,#0000 0 15px,#0003 15px 16px),linear-gradient(#fff2,#0002);box-shadow:inset 0 -4px 0 #0005,inset 0 3px 0 #ffffff26}
.wd{background:repeating-linear-gradient(90deg,#0000 0 63px,#0006 63px 65px),repeating-linear-gradient(1deg,#0002 0 2px,#fff1 2px 3px,#0000 3px 9px);box-shadow:inset 0 0 0 4px #0004}.br{background:repeating-linear-gradient(#0000 0 12px,#0008 12px 13px)}.gr{background:linear-gradient(#0000 60%,#2a1c1066)}
.fr{position:absolute;inset:9px;border:4px solid currentColor;border-radius:12px}.fr2{position:absolute;inset:8px;border:2px solid currentColor;opacity:.75}.fr3{position:absolute;inset:7px;border:3px solid currentColor;border-radius:16px;opacity:.7}
.bl{position:absolute;inset:3px;border:9px dotted currentColor}.po svg{position:absolute;inset:0}.pt{position:absolute;left:0;right:0;top:128px;text-align:center;color:inherit}.po .pt{padding:0 8px;text-align:left;top:138px;left:4px}.ps{position:absolute;left:16px;bottom:12px}
.pl{position:absolute;box-shadow:inset 2px 2px 0 #0007,inset -2px -2px 0 #fff3,0 0 0 1px #0004}.pn{position:absolute;box-shadow:inset 0 0 0 2px #0009}.hd{position:absolute;width:9px;height:26px;border-radius:4px;background:linear-gradient(90deg,#f0d090,#8a6a30)}.ln{position:absolute;top:28px;bottom:6px;width:2px;background:#0008}.no{position:absolute;top:6px;font:800 19px Sofia;color:#f2e2b8}
.bar{position:absolute;width:6px;height:92px;border-radius:3px;background:linear-gradient(90deg,#eef2f3,#8a9296)}.op{position:absolute;left:16px;top:60px;background:#fffbe8;color:#a81c1c;font:800 13px Sofia;padding:3px 5px;border-radius:2px}.wn{position:absolute;top:92px;background:#f4f1e6;color:#222;font:700 13px Sofia;padding:3px 6px}.vent{position:absolute;width:72px;height:34px;background:repeating-linear-gradient(#2a3034 0 4px,#7a858c 4px 7px)}
.mb{position:absolute;inset:0}.mo{flex:none;margin-right:20px;filter:drop-shadow(0 1px 1px #0009)}.rw{position:relative;display:flex;align-items:center;justify-content:center}
.au{background:linear-gradient(#fff6d6,#ecc77c 30%,#a87830 54%,#f4d798 74%,#b98a40);-webkit-background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 1px 1px #000c) drop-shadow(0 0 7px #ffb04a3a)}.dk{color:#33261a;text-shadow:0 1px 0 #fff6}
.ed{position:absolute;inset:6px;border:1.5px solid;box-shadow:inset 0 0 0 3px #0000,inset 0 0 0 3.7px}.aue{color:#c99a50}.dke{color:#7a623c}.b:has(>.mb)::after{content:"";position:absolute;inset:0;background:linear-gradient(#ffffff22,#fff0 26%,#0000 74%,#0004);pointer-events:none}
.cr{position:absolute;left:14px;top:34px;width:100px;height:104px;background:linear-gradient(#1f4a3f,#1f4a3f) 48px 0/4px 100% no-repeat,linear-gradient(#1f4a3f,#1f4a3f) 0 50px/100% 4px no-repeat}.roll{position:absolute;inset:0;background:repeating-linear-gradient(#ffffff26 0 2px,#0000 2px 10px,#0006 10px 13px)}
"""
# вторая страница: чёрное не светится, белое светится в полную силу, --e слабее
GLOW = """.c .b{background:#000!important;color:#000}.mb,.ed{display:none!important}.b::after{display:none}.au{background:none!important;-webkit-text-fill-color:#fff!important;filter:drop-shadow(0 0 9px #fff5)!important}.dk{-webkit-text-fill-color:#a0a0a0!important}.sub{-webkit-text-fill-color:#8a8a8a!important}.c svg .on_{fill:#b0b0b0!important}.b>i,.pl,.hd,.bar,.ln,.no,.op,.wn,.vent,.cr,.roll,.fr2,.fr3{display:none}.t,.pt,.ps{color:#000!important;text-shadow:none!important}.c svg *{fill:none!important;stroke:none!important}
.c .lit{background:rgb(calc(var(--e)*255),calc(var(--e)*255),calc(var(--e)*255))!important}.c .on{color:#fff!important}.c .ne{text-shadow:0 0 9px #fff8!important}.low{color:#383838!important}.po .pt,.po .ps{color:transparent!important}"""
A_ = 'file:///' + os.path.join(ROOT, 'game', 'assets', 'fonts').replace('\\', '/')

B_ = 'file:///' + os.path.join(ROOT, 'tools', 'env', 'fonts').replace('\\', '/')


def shot(css, name, d):
    p = os.path.join(d, name + '.html'); open(p, 'w', encoding='utf8').write('<meta charset=utf8><style>' + (CSS + css).replace('url(A/', f'url({A_}/').replace('url(B/', f'url({B_}/') + '</style>' + ''.join(C)); o = os.path.join(d, name + '.png')
    subprocess.run([BROWSER, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--allow-file-access-from-files', '--user-data-dir=' + os.path.join(d, 'prof'), f'--window-size={W},{H}', '--virtual-time-budget=4000', '--screenshot=' + o, 'file:///' + p.replace('\\', '/')], check=True, capture_output=True, timeout=120); return Image.open(o).convert('RGB').crop((0, 0, W, H))


if __name__ == '__main__':
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d:
        c, e = shot('', 'c', d), shot(GLOW, 'e', d).convert('L')
        im = c.copy(); im.putalpha(e); im.save(os.path.join(OUT, 'assets', 'street.webp'), quality=88, alpha_quality=80, method=6, exact=True)
        if len(sys.argv) > 2: c.save(sys.argv[2] + '_c.png'); e.save(sys.argv[2] + '_e.png')
    open(os.path.join(OUT, 'street_map.js'), 'w', encoding='utf8', newline='\n').write('// Где что лежит на картинке улицы assets/street.webp: x, y, ширина, высота в точках. Пишет tools/env/street.py, руками не править\nexport const SM = ' + json.dumps(M, separators=(',', ':')) + ';\n// чем торгует лавка с этой вывеской: 0 ресторан, 1 ювелирный дом, 2 галерея, 3 мода, 4 часы, 5 парфюм, 6 салон, 7 клуб, 8 цветы, 9 автосалон, 10 отель и банк\nexport const SK = ' + json.dumps([s[1] for s in S]) + ';\n')
    print('готово', len(M), 'картинок', os.path.getsize(os.path.join(OUT, 'assets', 'street.webp')) // 1024, 'КБ')
