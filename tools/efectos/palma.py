# Palma trenzada para los sombreros: una tira cosida en espiral, vista desde el centro de la copa (arriba) hasta el filo del ala.
# Uso: python palma.py <carpeta de salida>   -> palma_c.webp (color; la transparencia sólo recorta el fleco) y palma_n.webp (normal)
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
N, rng = 1024, np.random.default_rng(7)
LARGO, FILAS, TREN = .345, 37, .875          # metros de perfil, vueltas de la tira, parte de la imagen que es trenza (el resto, fleco)
def radio(s):                                # radio medio del sombrero a lo largo del perfil: tapa, pared de la copa y ala
    return np.where(s < .075, s, np.where(s < .2, .075 + (s - .075) * .13, .0913 + (s - .2)))
def ruido(f, sx=1, sy=1, semilla=0):         # ruido que se repite en horizontal
    r = np.random.default_rng(semilla).standard_normal((N, N)); r = gaussian_filter(r, (N / f / 6 * sy, N / f / 6 * sx), mode=('reflect', 'wrap')); return r / r.std()
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); u = xx / N; T = int(N * TREN); s = yy / T * LARGO; H = np.zeros((N, N)); C = np.zeros((N, N, 3)); som = np.ones((N, N))
paja = np.array([[.60, .47, .29], [.55, .43, .27], [.66, .53, .34], [.47, .37, .23], [.57, .47, .31], [.42, .32, .19]])
al = LARGO / FILAS; fila = np.minimum((s / al).astype(int), FILAS - 1); b = (s / al - fila) * 2 - 1      # -1 borde de arriba, 1 borde de abajo
ond = ruido(5, 1, 1, 3) * .05 + ruido(22, 1, 1, 4) * .035
for k in range(FILAS):
    m = (fila == k) & (yy < T); r = max(.012, float(radio((k + .5) * al))); n = max(2, round(np.pi / 2 * r / .0074)); bb = b[m]; uu = u[m] * n + ond[m] * .8 + rng.random()
    izq = bb < 0; q = np.abs(bb); fase = uu + q * .66 + np.where(izq, 0, .25)                                   # espiga: las dos mitades se abren en V
    hebra = fase * 2; ih = np.floor(hebra).astype(int); f = hebra - ih; lomo = np.sqrt(np.clip(1 - (2 * f - 1) ** 2, 0, 1)); cruza = np.clip(1.25 - np.abs(q - .5) * .9, 0, 1)
    fibra = np.sin(f * 19 + ih * 2.1) * .06 + np.sin(f * 41 + ih * 5.7) * .035
    h = (.32 + .68 * lomo) * cruza * np.clip((1 - q) * 6, 0, 1) ** .5 + fibra * lomo; h = h * .55 + .45 * np.clip(1 - (bb * .5 + .5) * .75, 0, 1)            # cada vuelta monta sobre la siguiente
    H[m] = h; tono = np.random.default_rng(100 + k); tabla = paja[tono.integers(0, 6, 997)] * tono.uniform(.8, 1.16, (997, 1)); id_ = (ih % (2 * n) + izq * 311 + k * 37) % 997
    C[m] = tabla[id_] * (1 + fibra[:, None] * 1.4) * (.5 + .5 * np.clip(lomo * 1.5, 0, 1))[:, None]
    som[m] = np.clip(.42 + 2.4 * (bb * .5 + .5), 0, 1) * np.clip(.62 + (1 - q) * 2.2, 0, 1)                   # sombra de la vuelta de arriba y de la costura
# hebras rotas, sueltas y manchadas
im = np.zeros((N, N)); from PIL import ImageDraw
def rayas(n, l0, l1, w, sem):
    g = np.random.default_rng(sem); I = Image.new('L', (N * 2, N * 2), 0); d = ImageDraw.Draw(I)
    for _ in range(n):
        x, y, a, l = g.uniform(0, 2 * N), g.uniform(20, 2 * T - 30), g.uniform(0, np.pi), g.uniform(l0, l1) * 2; pts = [(x + np.cos(a + j * .05) * l * j / 6, y + np.sin(a + j * .05) * l * j / 6) for j in range(7)]
        for dx in (-2 * N, 0, 2 * N): d.line([(px + dx, py) for px, py in pts], fill=int(g.uniform(130, 255)), width=w)
    return np.asarray(I.resize((N, N), Image.LANCZOS)) / 255.
su = rayas(230, 14, 60, 4, 11); H = H * (1 - su) + su * 1.12; C = C * (1 - su[..., None]) + su[..., None] * np.array([.72, .6, .42]); som = som * (1 - su) + su
ro = np.clip((ruido(44, 1.9, .55, 21) + ruido(9, 1, 1, 22) * .55 - 2.75) * 2.2, 0, 1); H = H * (1 - ro * .95); som *= 1 - ro * .8                          # hebras perdidas
edad = np.clip(.5 + ruido(3, 1, 1, 31) * .2 + ruido(14, 1, 1, 32) * .11, 0, 1)[..., None]; C = C * (.74 + .4 * edad) * (1 - (1 - edad) * np.array([.0, .06, .14])); C *= 1.16 * (.45 + .55 * som)[..., None]
# fleco: puntas de palma con transparencia
g = np.random.default_rng(5); I = Image.new('RGBA', (N * 2, (N - T) * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(I); A = (N - T) * 2
for i in range(330):
    x, l, a = g.uniform(0, 2 * N), A * g.uniform(.12, 1) ** 1.7 * .93, g.normal(0, .34); c = tuple((paja[g.integers(0, 6)] * 255 * g.uniform(.7, 1.15)).astype(int)); w = int(g.integers(5, 12))
    for dx in (-2 * N, 0, 2 * N):
        p = [(x + dx + np.sin(a + j * a * .16) * l * j / 5, l * j / 5) for j in range(6)]; [d.line([p[j], p[j + 1]], fill=(*c, 255), width=max(2, int(w * (1 - j / 6.5)))) for j in range(5)]
fl = np.asarray(I.resize((N, N - T), Image.LANCZOS)) / 255.
al_ = np.ones((N, N)); al_[T:] = fl[..., 3]; C[T:] = np.where(fl[..., 3:] > .02, fl[..., :3], np.array([.5, .4, .25])); C[T:] *= np.clip(.55 + (yy[T:] - T) / (N - T) * 1.6, 0, 1)[..., None]
# normal con las medidas reales de cada renglón
al_m = gaussian_filter(np.where(yy < T, H, 0), .7, mode=('nearest', 'wrap')) * .0021; du = np.pi / 2 * np.maximum(.012, radio(np.minimum(s, LARGO))) / N; dv = LARGO / T
gx = (np.roll(al_m, -1, 1) - np.roll(al_m, 1, 1)) / (2 * du); gy = np.gradient(al_m, axis=0) / dv; gy[T - 2:] = 0; gx[T - 2:] = 0; gx, gy = np.clip(gx, -1.6, 1.6), np.clip(gy, -1.6, 1.6); l = np.sqrt(gx ** 2 + gy ** 2 + 1)
n = np.stack([-gx / l, -gy / l, 1 / l], -1) * .5 + .5; o = sys.argv[1].rstrip('/')
M = 768; guarda = lambda a, modo, q, f: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), modo).resize((M, M), Image.LANCZOS).save(o + f, quality=q, method=6)
guarda(np.dstack([C, al_]), 'RGBA', 78, '/palma_c.webp'); guarda(n, 'RGB', 80, '/palma_n.webp')
