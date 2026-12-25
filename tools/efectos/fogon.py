# Fogonazos: lenguas de gas turbulento con el centro al rojo blanco. Ocho variantes en 4 × 2 celdas.
# python tools/efectos/fogon.py public/fx/fogon.webp 3        (numpy, scipy y Pillow)
import numpy as np, sys
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
CEL, SS = 256, 2; G = CEL * SS; sem = int(sys.argv[2]) if len(sys.argv) > 2 else 3
def ruido(g, f):                                           # ruido de valor suave y periódico
    n = int(f) + 3; m = g.random((n, n)); u = np.linspace(0, f, G); a, b = np.meshgrid(u, u, indexing='ij'); return map_coordinates(m, [a, b], order=3, mode='wrap') * 2 - 1
def fb(g, f, o=5):
    r = np.zeros((G, G)); a = 1.; s = 0.
    for _ in range(o): r += a * ruido(g, f); s += a; a *= .55; f *= 2.03
    return r / s
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def uno(k):
    g = np.random.default_rng(sem * 977 + k); u = np.linspace(-1, 1, G); y, x = np.meshgrid(u, u, indexing='ij'); r0 = np.hypot(x, y); w = .3 * sm(.02, .8, r0); X = x + w * fb(g, 3) + .1 * w * fb(g, 14, 3); Y = y + w * fb(g, 3) + .1 * w * fb(g, 14, 3); r = np.hypot(X, Y); n = g.integers(3, 7); a0 = g.uniform(0, 6.283); I = np.zeros((G, G))
    for i in range(n):
        an = a0 + i / n * 6.283 + g.normal() * .38; L = g.uniform(.34, .92) * (1 if g.random() < .72 else .62); an_c, an_s = np.cos(an), np.sin(an); q = X * an_c + Y * an_s; v = -X * an_s + Y * an_c; k01 = np.clip(q / L, 0, 1); W = L * g.uniform(.17, .30) * (.16 + np.sqrt(k01)) * (1 - k01 ** 1.7) + .004; I += g.uniform(.7, 1.15) * np.exp(-(v / W) ** 2 * 1.5) * (1 - k01 ** 2) ** 1.1 * sm(-.05, .05, q)
    I = I * .62 + 1.45 * np.exp(-(r / .15) ** 2) + .42 * np.exp(-(r / .34) ** 2)
    th = np.arctan2(Y, X); m = g.random((64, 9)); rad = map_coordinates(m, [(th / 6.2832 + .5) * 64, r * 5], order=3, mode='wrap'); rad2 = map_coordinates(g.random((150, 14)), [(th / 6.2832 + .5) * 150, r * 9], order=3, mode='wrap'); I *= .62 + .55 * rad + .28 * rad2; I *= .82 + .38 * fb(g, 9, 4); I = np.clip(I, 0, None) * sm(1., .72, r0)
    for _ in range(g.integers(5, 12)):                     # granos de pólvora encendidos
        an, d, l = g.uniform(0, 6.283), g.uniform(.4, .93), g.uniform(.02, .07); q = x * np.cos(an) + y * np.sin(an) - d; v = -x * np.sin(an) + y * np.cos(an); I += 1.1 * np.exp(-(q / l) ** 2 * 2 - (v / .0042) ** 2) * g.uniform(.4, 1)
    I = np.maximum(I - .035, 0); c = np.stack([np.clip(I * 1.25, 0, 9) ** .92, np.clip(I, 0, 9) ** 1.5 * .66, np.clip(I, 0, 9) ** 2.5 * .34], -1); c = 1 - np.exp(-c * 1.35); return c.reshape(CEL, SS, CEL, SS, 3).mean((1, 3))
im = np.zeros((CEL * 2, CEL * 4, 3))
for k in range(8): y, x = divmod(k, 4); im[y * CEL:(y + 1) * CEL, x * CEL:(x + 1) * CEL] = uno(k)
Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8), 'RGB').save(sys.argv[1], quality=90, method=6)
