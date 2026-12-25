import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from body import *; import studio
H = studio.hubs(ROOT)
for i in 'MDROKHS':
    c = Car(i, ROOT + '/assets/cars.json'); hb, R, W = H[i]; z1 = hb[0][1] - R - .06; z0 = hb[2][1] + R + .06; print(i, 'R', R, 'zone', round(z0, 2), round(z1, 2))
    for z in np.linspace(z0, z1, 6):
        r = []
        for y in np.arange(.14, 1.1, .03):
            h, n = c.ray((2.5, y, z), (-1, 0, 0)); r.append('....' if h is None else f'{h[0]:.2f}' + ('' if abs(n[0]) > .72 else '*'))
        print('  z%5.2f' % z, ' '.join(r))
