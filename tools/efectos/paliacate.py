# Estampado del paliacate: orla, flores y bizcochitos. Rojo = blanco del dibujo, verde = negro del contorno, azul = tela (trama, arrugas y desgaste).
# python tools/efectos/paliacate.py public/z/paliacate.webp        (numpy, scipy y Pillow)
import sys, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
N = 2048; W = Image.new('L', (N, N), 0); K = Image.new('L', (N, N), 0); w, k = ImageDraw.Draw(W), ImageDraw.Draw(K); g = np.random.default_rng(4)
def gota(x, y, s, a, gordo=1.):                            # el bizcocho o boteh: una gota con la punta enroscada
    t = np.linspace(0, 1, 60); r = np.sin(np.pi * t ** .62) * .42 * gordo; lx = -.95 + 1.7 * t ** .9 + 0; cur = .55 * np.clip(.45 - t, 0, 1) ** 1.5 * 3.2
    izq = np.stack([cur - r, -lx], 1); der = np.stack([cur + r, -lx], 1)[::-1]; P = np.concatenate([izq, der]) * s; c, q = np.cos(a), np.sin(a); return [(x + p * c - o * q, y + p * q + o * c) for p, o in P]
def pinta(x, y, s, a, dentro=True):
    w.polygon(gota(x, y, s * 1.16, a, 1.12), fill=255); k.polygon(gota(x, y, s, a), fill=255)
    if dentro:
        k.polygon(gota(x, y, s * .72, a, .84), fill=0); w.polygon(gota(x, y, s * .72, a, .84), fill=0); k.polygon(gota(x, y, s * .5, a, .74), fill=255); c, q = np.cos(a), np.sin(a)
        for i in range(4): u, e = s * (-.2 + i * .19), s * (.05 + .02 * i); X, Y = x + u * q, y - u * c; k.ellipse([X - e, Y - e, X + e, Y + e], fill=0); w.ellipse([X - e, Y - e, X + e, Y + e], fill=255)
    c, q = np.cos(a), np.sin(a)
    for i in range(15):                                    # puntitos alrededor
        b = i / 15 * 6.283; dx, dy = np.cos(b) * s * .74, np.sin(b) * s * 1.24; X, Y = x + dx * c - dy * q, y + dx * q + dy * c; r = s * .055; w.ellipse([X - r, Y - r, X + r, Y + r], fill=255)
def flor(x, y, s, n=8):
    for i in range(n): b = i / n * 6.283; X, Y = x + np.cos(b) * s * .62, y + np.sin(b) * s * .62; r = s * .3; w.ellipse([X - r, Y - r, X + r, Y + r], fill=255); r *= .45; k.ellipse([X - r, Y - r, X + r, Y + r], fill=255)
    r = s * .36; k.ellipse([x - r, y - r, x + r, y + r], fill=255); r *= .6; k.ellipse([x - r, y - r, x + r, y + r], fill=0); w.ellipse([x - r, y - r, x + r, y + r], fill=255)
for d, e in ((46, 9), (74, 22), (330, 14), (356, 6)): w.rectangle([d, d, N - d, N - d], outline=255, width=e)
for i in range(60):                                        # hilera de puntos y ondas de la orla
    t = 118 + i * (N - 236) / 59
    for X, Y in ((t, 124), (t, N - 124), (124, t), (N - 124, t)): w.ellipse([X - 11, Y - 11, X + 11, Y + 11], fill=255)
for i in range(9):
    t = 330 + i * (N - 660) / 8
    for j, (X, Y, a) in enumerate(((t, 228, 0), (t, N - 228, np.pi), (228, t, -np.pi / 2), (N - 228, t, np.pi / 2))): (pinta(X, Y, 62, a + (.5 if i % 2 else -.5)) if i % 2 == 0 else flor(X, Y, 46))
for X in (228, N - 228):
    for Y in (228, N - 228): flor(X, Y, 78, 10)
for i in range(6):                                         # campo: bizcochos grandes en rombo, con flores entre ellos
    for j in range(6):
        X, Y = 480 + i * 217 + (j % 2) * 0, 480 + j * 217
        (pinta(X, Y, 84, (.8 if (i + j) % 4 == 0 else -2.3)) if (i + j) % 2 == 0 else flor(X, Y, 44))
for i in range(5):
    for j in range(5): X, Y = 588 + i * 217, 588 + j * 217; [w.ellipse([X + dx - 9, Y + dy - 9, X + dx + 9, Y + dy + 9], fill=255) for dx, dy in ((0, 0), (30, 0), (-30, 0), (0, 30), (0, -30))]
M = 512; ch = lambda im: np.asarray(im.resize((M, M), Image.LANCZOS)) / 255.; bl, ne = ch(W), ch(K); bl = bl * (1 - ne)
r = lambda s, q: (lambda a: a / a.std())(gaussian_filter(np.random.default_rng(q).standard_normal((M, M)), s, mode='wrap')); yy, xx = np.mgrid[0:M, 0:M]
tr = .5 + .5 * np.sin(xx * np.pi * .9) * np.sin(yy * np.pi * .9); te = np.clip(.62 + r(22, 1) * .09 + r(5, 2) * .045 + r(1, 3) * .03 + (tr - .5) * .06, 0, 1); des = np.clip(1.02 - np.clip(r(9, 5) - .5, 0, 2) * .32 - np.clip(r(2, 6) - 1.1, 0, 2) * .3, .15, 1)
Image.fromarray((np.clip(np.dstack([bl * des, ne * des, te]), 0, 1) * 255 + .5).astype(np.uint8)).save(sys.argv[1], quality=82, method=6)
