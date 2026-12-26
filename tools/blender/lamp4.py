"""Лампы и мелкий ремонт машин копии cars4: python tools/blender/lamp4.py "chal demon" | all [base=папка]
Берёт готовый файл из tools/blender/out/base4 (копия из игры до этих правок: git show 165ceae:game/assets/cars/<код>.glb), строит лампы заново (lampkit.py) и кладёт в game/assets/cars. Повторный запуск ничего не накапливает.
Рисунок огня внутри ламп: game/lamps4.js, места там те же |x| и y"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from lampkit import *
DR, DK = (.10, .006, .007), (.030, .004, .005) # тёмно-красная и почти чёрная изнанка фонаря
def ring(b, R, z, w, C=1): # «беговая дорожка» Dodge: кольцо стекла, под ним выпуклый световод, внутри утопленная тёмная ниша
    I = inset(R, w); b.sheet('lensr', R, z, .0, .011, hole=[I], lods=(0, 1)); b.sheet('brake', R, z, .016, .011, hole=[I]); M = inset(R, w / 2); b.tube('brake', M, z, .016, w * .4, .009, closed=1, n=7); b.wall('gloss', R, z, 0, .017, DK); b.wall('gloss', I, z, 0, .017, DK, out=1); b.trace('pt', M, .0085); return I
def chal(b):
    b.rear = 1; bx = (.18, .86, .78, .97); R = b.outline('_(lensr|brake)', bx); z = Surf(b, '_lensr', bx, 4); b.rm('brake|lensr', (.18, .86, .8, .95, -2.6, -2.35)); I = ring(b, R, z, .031)
    C = inset(R, .037); b.sheet('brake', C, z, .030, .012, sx=2); b.wall('gloss', C, z, .004, .030, DR); b.light('bs', .60, .873, .17, .011, .008, .55); b.light('br', .33, .873, .075, .012, .008) # в нише: стоп снаружи, задний ход внутри
DO = {k: v for k, v in globals().items() if k in 'chal chal70 demon charger stang hoon camaro camls capri gt3 p930 rwb delor afsona'.split()}
if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if '=' not in x]; ids = list(DO) if a == ['all'] else ' '.join(a).split()
    for i in ids: b = Build(i); DO[i](b); b.done()
