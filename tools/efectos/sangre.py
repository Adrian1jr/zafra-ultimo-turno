# Salpicadura de sangre: hilos de líquido que vuelan, se afinan y se rompen en gotas. Tres variantes de 16 cuadros en 8 × 6 celdas.
# python tools/efectos/sangre.py public/fx/sangre.webp 11      (numpy, scipy y Pillow)
import numpy as np, sys, time
from PIL import Image
from scipy.ndimage import gaussian_filter
from concurrent.futures import ProcessPoolExecutor
CEL, SS, FR, VAR = 192, 3, 16, 3; G = CEL * SS
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def variante(v, sem):
    g = np.random.default_rng(sem + v * 101); cen = g.normal(size=(7, 3)); cen /= np.linalg.norm(cen, axis=1, keepdims=True); B = []
    for j in range(78):                                    # hilos
        d = cen[g.integers(7)] + g.normal(size=3) * .55; d /= np.linalg.norm(d); vm = .3 + .7 * g.random() ** 1.5; r0 = .0048 + .013 * g.random() ** 2.6; K = int(34 + 46 * vm)
        s = np.linspace(.16, 1, K); f1, f2, p1, p2 = g.uniform(16, 34), g.uniform(36, 70), g.uniform(0, 6.3), g.uniform(0, 6.3); on = .62 * np.cos(f1 * s + p1) + .38 * np.cos(f2 * s + p2)
        w = np.cumsum(g.normal(size=(K, 3)), 0); w -= w[0]; w /= np.abs(w).max() + 1e-6; vi = g.uniform(.55, 1.3)
        for k in range(K): B.append((0, *(d * vm * s[k]), r0 * (.74 + .08 * s[k]) * g.uniform(.7, 1.3), on[k], *(w[k] * .07), vi * (.25 + .85 * s[k])))
    for j in range(170):                                   # masa del centro
        d = g.normal(size=3) * .11; B.append((1, *d, g.uniform(.01, .04), 0, 0, 0, 0, g.uniform(.16, .5)))
    for j in range(1100):                                  # rocío
        d = cen[g.integers(7)] * .45 + g.normal(size=3) * .7; d /= np.linalg.norm(d); B.append((2, *(d * (.12 + .92 * g.random() ** .75)), g.uniform(.0014, .0044) * (1 + (g.random() < .07) * 1.3), 0, 0, 0, 0, g.uniform(.4, 1.6)))
    B = np.array(B); out = []; yy, xx = np.mgrid[0:G, 0:G].astype(np.float32); ex = lambda t: (1 - np.exp(-3.1 * t)) / (1 - np.exp(-3.1))
    for f in range(FR):
        t = (f + 1.1) / (FR + .1); F = np.zeros((G, G), np.float32); amp = 1.75 * sm(.03, .5, np.array(t))
        for b in B:
            q, dx, dy, dz, r, on, wx, wy, wz, vida = b; pasos = (0, .02, .04) if q == 2 else (0,)
            fin = 1 if t < vida else max(0, 1 - (t - vida) * 3.2)
            if fin <= 0: continue
            for u in pasos:                                # barrido corto en el sentido en que vuela
                e = ex(max(.02, t - u))
                if q == 0: x, y, z = dx * e + wx * t, dy * e + wy * t, dz * e; R = r * (1.1 - .45 * t) * max(0, 1 + amp * on) * fin
                elif q == 1: x, y, z = dx * (.5 + 2.6 * e), dy * (.5 + 2.6 * e), dz; R = r * max(0, 1 - t / vida) ** .6 * (.8 + e * .4)
                else: x, y, z = dx * e, dy * e, dz * e; R = r * fin * min(1, .4 + t * 3)
                y += .15 * t * t; p = 1 / (1 - .24 * z); x *= p; y *= p; R *= p
                if R < .0009: continue
                rp = max(R * G * .94, 1.6); cx, cy = (x * .47 + .5) * G, (y * .47 + .5) * G; x0, x1, y0, y1 = int(max(0, cx - rp)), int(min(G, cx + rp + 1)), int(max(0, cy - rp)), int(min(G, cy + rp + 1))
                if x1 <= x0 or y1 <= y0: continue
                d2 = ((xx[y0:y1, x0:x1] - cx) ** 2 + (yy[y0:y1, x0:x1] - cy) ** 2) / rp ** 2; F[y0:y1, x0:x1] += np.where(d2 < 1, (1 - d2) ** 2, 0) * (.62 if q == 2 else .9)
        a = sm(.36, .62, F); h = np.sqrt(np.clip(F - .34, 0, 2.4)); h = gaussian_filter(h, 1.5); ny, nx = np.gradient(h); k = 7.; n = np.stack([-nx * k, -ny * k, np.ones_like(nx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
        L = np.array([-.45, -.62, .64]); L /= np.linalg.norm(L); H = L + [0, 0, 1]; H /= np.linalg.norm(H); di = .5 + .62 * np.clip(n @ L, 0, 1); sp = np.clip(n @ H, 0, 1) ** 70 * .5; gr = np.clip((F - .5) * .75, 0, 1)[..., None]
        c = (np.array([.37, .0135, .0045]) * (1 - gr) + np.array([.12, .0045, .0018]) * gr) * di[..., None] + sp[..., None] * np.array([1, .84, .7])
        A = a[..., None]; q = (c * A).reshape(CEL, SS, CEL, SS, 3).mean((1, 3)); al = a.reshape(CEL, SS, CEL, SS).mean((1, 3)); c = np.where(al[..., None] > .004, q / np.maximum(al[..., None], .004), np.array([.31, .011, .004])); m = np.linspace(0, 1, CEL); bo = np.minimum(np.minimum(m, 1 - m)[None], np.minimum(m, 1 - m)[:, None]); al *= sm(0, .03, bo)
        out.append(np.concatenate([np.clip(c * 1.6, 0, 1), al[..., None]], -1))
    return out
if __name__ == '__main__':
    t0 = time.time(); sem = int(sys.argv[2]) if len(sys.argv) > 2 else 7
    with ProcessPoolExecutor(VAR) as ex: V = list(ex.map(variante, range(VAR), [sem] * VAR))
    im = np.zeros((CEL * 6, CEL * 8, 4)); C = [c for v in V for c in v]
    for i, c in enumerate(C): y, x = divmod(i, 8); im[y * CEL:(y + 1) * CEL, x * CEL:(x + 1) * CEL] = c
    Image.fromarray((im * 255 + .5).astype(np.uint8), 'RGBA').save(sys.argv[1], quality=86, alpha_quality=88, method=6); print(f'{time.time() - t0:.1f} s')
