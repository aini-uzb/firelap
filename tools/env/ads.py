"""Реклама, флаги, растяжки и дорожные указатели. Всё на английском, марки выдуманы, отделка как у вывесок (street.py): мрамор, золото, тонкие буквы.
python tools/env/ads.py [браузер]   складывает game/assets/ads_a.webp (восемь щитов), ads_b.webp (растяжки), ads_g.webp (указатели), ads_f.webp (флаги), ads_s.webp (щиты открытых трасс)"""
import os, sys, tempfile, math
import street as st
from street import stone, mono, F, SKIN
from PIL import Image
OUT = os.environ.get('STREET_OUT') or os.path.join(st.ROOT, 'game'); C = st.C; C.clear(); st.W, st.H = 2048, 4096
put = lambda x, y, w, h, html: C.append(f'<div class=c style="left:{x}px;top:{y}px;width:{w}px;height:{h}px">{html}</div>')
G, D = '#dcb468', '#4a3820'
ring = lambda cx, cy, r, w=2: f'<circle cx={cx} cy={cy} r={r} stroke-width={w} />'
line = lambda *p, w=2: f'<path d="M{" L".join(f"{a:.1f} {b:.1f}" for a, b in p)}" stroke-width={w} />'
pol = lambda cx, cy, r, a: (cx + r * math.sin(a), cy - r * math.cos(a))


def gem():
    # огранка бриллианта сверху: восьмиугольник, звезда и рундист
    o = ring(256, 395, 104, 2.4); T = [pol(256, 395, 46, i * math.pi / 4 + math.pi / 8) for i in range(8)]; S = [pol(256, 395, 74, i * math.pi / 4) for i in range(8)]; R = [pol(256, 395, 104, i * math.pi / 8) for i in range(16)]
    for i in range(8): o += line(T[i], T[(i + 1) % 8], w=2.2) + line(T[i], S[i]) + line(T[i], S[(i + 1) % 8]) + line(S[i], R[2 * i]) + line(S[i], R[2 * i - 1]) + line(S[i], R[2 * i + 1]) + line(T[i], R[2 * i + 1], w=1.4)
    return o


def watch():
    o = ring(256, 398, 112, 5) + ring(256, 398, 100, 1.4)
    for i in range(60): o += line(pol(256, 398, 92 if i % 5 else 80, i * math.pi / 30), pol(256, 398, 98, i * math.pi / 30), w=1.4 if i % 5 else 4)
    return o + ring(256, 440, 22, 1.4) + line(pol(256, 398, 14, math.pi * 1.68 + math.pi), pol(256, 398, 52, math.pi * 1.68), w=5) + line(pol(256, 398, 18, .34 * math.pi + math.pi), pol(256, 398, 78, .34 * math.pi), w=3.4) + line((256, 440), pol(256, 440, 17, 2.4), w=1.6) + ring(256, 398, 4, 4) + '<rect x=366 y=388 width=16 height=20 rx=3 stroke-width=2 />'


def flask(): return '<rect x=176 y=330 width=160 height=150 rx=16 stroke-width=3 /><rect x=190 y=344 width=132 height=122 rx=8 stroke-width=1.4 /><rect x=232 y=296 width=48 height=34 stroke-width=2.4 /><rect x=222 y=262 width=68 height=36 rx=5 stroke-width=3 /><path d="M190 404 Q256 390 322 404" stroke-width=1.6 /><rect x=216 y=384 width=80 height=46 stroke-width=1.4 />'
def coupe(): return '<path d="M44 420 C70 392 120 388 168 374 C214 338 300 330 356 362 C402 372 452 384 470 404 C474 416 470 424 462 428 L430 430 M350 430 L166 430 M86 430 L52 428 Z" stroke-width=3.2 /><path d="M176 374 C216 348 292 342 344 366 L336 376 Z M262 346 L262 376" stroke-width=1.8 /><path d="M60 404 C140 396 330 398 462 404" stroke-width=1.4 />' + ring(126, 428, 34, 3) + ring(126, 428, 24, 1.4) + ring(390, 428, 34, 3) + ring(390, 428, 24, 1.4) + ''.join(line(pol(c, 428, 6, a * 1.2566), pol(c, 428, 24, a * 1.2566), w=2) for c in (126, 390) for a in range(5)) + line((30, 463), (482, 463), w=1.2)
def flutes(): return ''.join(f'<g transform="rotate({a} {x} 470)"><path d="M{x-26} 292 C{x-26} 360 {x-18} 392 {x} 396 C{x+18} 392 {x+26} 360 {x+26} 292 Z" stroke-width=2.8 /><path d="M{x-24} 316 H{x+24}" stroke-width=1.4 /><path d="M{x} 396 V468 M{x-28} 470 H{x+28}" stroke-width=2.8 />' + ''.join(f'<circle cx={x+dx} cy={y} r={r} stroke-width=1.4 />' for dx, y, r in ((-6, 366, 3), (7, 350, 2.4), (-2, 336, 3), (9, 374, 2), (-10, 346, 2))) + '</g>' for x, a in ((212, 7), (300, -7)))
def wing(): return '<path d="M182 430 A74 74 0 0 1 330 430" stroke-width=3 />' + ''.join(line(pol(256, 430, 90, a), pol(256, 430, 108 if i % 2 else 132, a), w=2.2) for i, a in enumerate(x * math.pi / 12 - math.pi / 2 for x in range(13))) + ''.join(f'<path d="M{70+i*26} {444+i*16} q15 -9 31 0 t31 0 t31 0 t31 0 t31 0 t31 0' + ' t31 0' * (6 - 2 * i if i < 3 else 0) + '" stroke-width=2 />' for i in range(3))
def palace(): return ''.join(f'<path d="M{70+i*54} 480 V{372 if i in (3,4) else 392} a20 20 0 0 1 40 0 V480" stroke-width=2 />' for i in range(7)) + line((50, 480), (464, 480), w=3) + line((56, 340), (458, 340), w=3) + '<path d="M180 340 L257 286 L334 340 M257 286 V262 L290 270 L257 278" stroke-width=2.6 />' + ''.join(line((62 + i * 54, 346), (62 + i * 54, 480), w=1.2) for i in range(8))
def gown(): return '<path d="M232 288 C240 304 236 318 226 332 C236 348 244 356 240 376 C214 420 176 456 150 492 C222 504 300 504 366 490 C330 456 288 420 272 376 C268 356 276 348 286 332 C276 318 272 304 280 288 C268 300 244 300 232 288 Z" stroke-width=3 /><path d="M240 376 C250 382 262 382 272 376 M250 384 C236 424 214 462 196 496 M258 384 C258 424 258 462 258 500 M264 384 C280 424 302 462 322 494" stroke-width=1.4 />'


# щит: имя и строка держатся на высоте 0,3 клетки, рисунок ниже. Узкий длинный щит показывает только имя (adQ в city.js)
A = [('AUVRELLE', 'HIGH JEWELLERY', 'noir', 'Z', 66, gem), ('KESSENDORF', 'FINE TIMEPIECES', 'midnight', 'Z', 53, watch), ('VELISSE', 'THE NIGHT HAS A SCENT', 'bordeaux', 'P', 92, flask), ('Stratton Vane', 'MOTOR CARS', 'ivory', 'C', 78, coupe),
     ('Perlenne', 'CHAMPAGNE BAR', 'emerald', 'C', 104, flutes), ('Asteria', 'FLY TO THE SEA', 'ivory', 'I', 112, wing), ('GRAND SERENNE', 'HOTEL AND RESIDENCES', 'noir', 'Z', 42, palace), ('CORVENZA', 'COUTURE', 'ivory', 'N', 68, gown)]
for i, (t, s, sk, f, z, art) in enumerate(A):
    dk = SKIN[sk][2] == 'dark'; c = 'dk' if dk else 'au'; b = {'B': 700, 'Z': 600, 'C': 600}.get(f, 400)
    put(i % 4 * 512, i // 4 * 512, 512, 512, f'<div class=b>{stone(sk, 512, 512)}<div class="ed {c}e" style="inset:12px"></div><svg class=mb width=512 height=512 fill=none stroke="{D if dk else G}" stroke-linejoin=round stroke-linecap=round><g transform="translate(256 392) scale(.86) translate(-256 -392)">{art()}</g></svg>'
        f'<div style="position:absolute;left:0;right:0;top:0;height:308px;display:flex;align-items:center;justify-content:center"><div class="t on {c}" style="font:{b} {z}px/1.1 {F[f]};letter-spacing:{".1em" if t.isupper() else ".02em"}">{t}</div></div><div class="t sub {c}" style="position:absolute;top:214px;left:0;right:0;font:400 21px/1 Josefin;letter-spacing:.3em;margin:0">{s}</div></div>')
B = [('AUVRELLE', 'HIGH JEWELLERY', 'noir'), ('KESSENDORF', 'FINE TIMEPIECES', 'midnight'), ('VELISSE', 'PARFUM', 'bordeaux'), ('CORVENZA', 'COUTURE', 'ivory'), ('PERLENNE', 'CHAMPAGNE BAR', 'emerald'), ('CITY LEAGUE', 'SEASON 95', 'noir'), ('ROUTE 95', 'PREMIUM FUEL', 'brass'), ('ASTERIA', 'FLY TO THE SEA', 'midnight')]
for i, (t, s, sk) in enumerate(B):
    c = 'dk' if SKIN[sk][2] == 'dark' else 'au'
    put(i % 2 * 1024, 1024 + i // 2 * 64, 1024, 64, f'<div class=b>{stone(sk, 1024, 64)}<div class="ed {c}e" style="inset:4px"></div></div>' + ''.join(f'<div style="position:absolute;left:{x}px;width:512px;top:0;height:64px;display:flex;align-items:center;justify-content:center;gap:18px"><div class="t {c}" style="font:600 33px/1 Cinzel;letter-spacing:.08em">{t}</div><div class="t {c}" style="font:400 15px/1 Josefin;letter-spacing:.16em">{s}</div></div>' for x in (0, 512)))
# дорожные указатели: эмаль, тонкая рамка, стройные прописные. Порядок районов тот же, что в city.js
N = [('DOWNTOWN', 'Towers'), ('GARDEN AVENUE', 'Residential'), ('GREEN PARK', 'Boulevards'), ('OLD TOWN', 'Cobblestones'), ('NIGHT MARKET', 'Bright lights'), ('SOUTH SIDE', 'To the sea'), ('RIVIERA', '1.2 km straight'), ('GRAND BRIDGE', 'Across the bay'), ('PORT', 'Cargo yard'), ('TUNNEL', 'Through the mountain'), ('FOREST ROAD', 'Hills'),
     ('VILLAGE', 'Tight corners'), ('FACTORIES', 'Concrete road'), ('HIGHWAY', 'Full throttle'), ('RIVER BRIDGE', 'Downtown ahead'), ('FINANCIAL DISTRICT', 'Finish ahead'), ('GRAND ARCADE', 'Through the mall'), ('STADIUM', 'Sports district'), ('HIGHRISES', 'Residential'), ('UNIVERSITY', 'Quads and courtyards'), ('AIRPORT', 'Long straight'), ('TECHNOPARK', 'Glass and steel'), ('ROOFTOP ROUTE', 'Shortcut and jump'), ('THROUGH THE HOUSE', 'Shortcut')]
KEY = ['down', 'mid', 'park', 'old', 'neon', 'mid2', 'sea', 'bridge', 'port', 'tunnel', 'forest', 'vill', 'works', 'hwy', 'bridge2', 'biz', 'shop', 'stad', 'sleep', 'uni', 'air', 'tech', 'roof', 'house']
for i, (t, s) in enumerate(N):
    bg, fg = ('#0b4632', '#f4ead0') if any(k in KEY[i] for k in ('hwy', 'bridge', 'tunnel', 'port')) else ('#0b5f7c', '#ffffff') if i == 22 else ('#c79a3e', '#17140e') if i == 23 else ('#0d2a58', '#f4ead0')
    z = min(58, round(560 / len(t)))
    put(i % 4 * 512, 1280 + i // 4 * 160, 512, 160, f'<div class=b style="background:linear-gradient({bg},{bg} 60%,#0002),{bg};color:{fg}"><i class=sh></i><div style="position:absolute;inset:9px;border:3px solid {fg};border-radius:10px"></div><div style="position:absolute;inset:16px;border:1px solid {fg};border-radius:6px;opacity:.6"></div><div class=t style="font:600 {z}px/1.1 Josefin;letter-spacing:.08em;margin-top:6px">{t}</div><div class=t style="font:400 25px/1 Josefin;letter-spacing:.12em;margin-top:8px">{s}</div></div>')
for k in (0, 1):
    q = lambda X: f'M{X} 18 L{X+66} 18 L{X+150} 112 L{X+66} 206 L{X} 206 L{X+84} 112 Z' if k else f'M{X+150} 18 L{X+84} 18 L{X} 112 L{X+84} 206 L{X+150} 206 L{X+66} 112 Z'
    put(k * 1024, 1280 + 1024, 1024, 224, f'<svg width=1024 height=224><rect width=1024 height=224 fill="#ffc21a"/><path d="{" ".join(q(60 + i * 200) for i in range(5))}" fill="#111"/></svg>')
for i, (t, bg, fg) in enumerate((('LEAGUE 95', '#5a0f16', '#ecd096'), ('CITY', '#0b1c3c', '#ecd096'), ('SUMMER', '#0a3a2e', '#f2e2b4'), ('FINISH', '#101114', '#ecd096'))):
    put(i * 128, 2560, 128, 512, f'<div class=b style="background:linear-gradient({bg},{bg})"><div style="position:absolute;inset:7px;border:2px solid {fg};opacity:.8"></div><div class=t style="font:500 {58 if len(t) < 8 else 52}px/1 Cinzel;letter-spacing:.12em;color:{fg};transform:rotate(-90deg)">{t}</div></div>')
# щиты вдоль открытых трасс, 1024 на 256
S = [('NORDVARR', 'MOTOR OIL', 'noir', 'Z', 116), ('Voltega', 'ELECTRIC', 'emerald', 'C', 140), ('ROUTE 95', 'PREMIUM FUEL', 'bordeaux', 'J', 118), ('MIRVENNE', 'GRAND TOURING', 'ivory', 'P', 136), ('Gravenne &amp; Co', 'WATCHMAKERS', 'brass', 'C', 118), ('ASTERIA', 'AIRWAYS', 'midnight', 'N', 122), ('SEVERNYX', 'RACING', 'noir', 'Z', 112), ('APEXOR', 'TYRES', 'ivory', 'J', 126)]
for i, (t, s, sk, f, z) in enumerate(S):
    c = 'dk' if SKIN[sk][2] == 'dark' else 'au'; b = {'B': 700, 'Z': 600, 'C': 600, 'J': 600}.get(f, 400)
    put(i % 2 * 1024, 3072 + i // 2 * 256, 1024, 256, f'<div class=b>{stone(sk, 1024, 256)}<div class="ed {c}e" style="inset:12px;border-width:3px"></div><div class="t on {c}" style="font:{b} {z}px/1.05 {F[f]};letter-spacing:{".08em" if t.isupper() else ".02em"}">{t}</div><div class="t sub {c}" style="font:400 28px/1 Josefin;letter-spacing:.42em;margin:10px -.42em 0 0">{s}</div></div>')
if __name__ == '__main__':
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d:
        im = st.shot('body{height:4096px!important}', 'ads', d)
        for n, y, w, h in (('a', 0, 2048, 1024), ('b', 1024, 2048, 256), ('g', 1280, 2048, 1280), ('f', 2560, 512, 512), ('s', 3072, 2048, 1024)):
            p = os.path.join(OUT, 'assets', f'ads_{n}.webp'); im.crop((0, y, w, y + h)).save(p, quality=88, method=6); print(n, os.path.getsize(p) // 1024, 'КБ')
