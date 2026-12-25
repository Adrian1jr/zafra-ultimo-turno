# Compone la música de los turnos, del final y de la caja misteriosa con muestras libres (CC0): Versilian VSCO-2-CE y VCSL, y de Freesound
# el silbato 71778 y las cajitas de música 731366, 732943, 832392 y 218459.
# Las muestras no van en el repositorio: se bajan de github.com/sgossner/VSCO-2-CE y github.com/sgossner/VCSL.
# python tools/musica.py <carpeta con VSCO-2-CE/ y VCSL/> <carpeta de Freesound> public/snd/musica      (pide numpy y ffmpeg)
# Si cambias un MP3 de public/snd/musica por otro con el mismo nombre, el juego usa el tuyo. Si falta, suena uno de reserva.
import subprocess, sys, os, re, shutil, numpy as np
SRC, FS, OUT = sys.argv[1:4]; SR = 44100; FF = shutil.which('ffmpeg') or '/opt/homebrew/bin/ffmpeg'; SOLO = sys.argv[4:]
NN = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}; C, V, B = 'VSCO-2-CE/Strings/', 'VCSL/Idiophones/', 'VSCO-2-CE/Brass/'
# instrumento: carpeta, corrección de octava y nombre de cada capa (p suave, f fuerte). Las muestras usan C3 = 60, menos el violín solo
INS = {'cello': (C + 'Cello Section/susvib', 0, '_v1_', '_v3_'), 'celloT': (C + 'Cello Section/trem', 0, '_v1_', '_v2_'), 'viola': (C + 'Viola Section/susvib', 0, '_v1_', '_v2_'), 'violaT': (C + 'Viola Section/trem', 0, '_v1_', '_v2_'), 'violin': (C + 'Violin Section/susVib', 0, '_v1', '_v2'), 'violinT': (C + 'Violin Section/Trem', 0, '_v1', '_v2'), 'solo': (C + 'Solo Violin/Arco Vib', -12, '_p.', '_f.'), 'bajo': (C + 'Solo Contrabass/SusVib', 0, '_v1_', '_v3_'),
       'trombon': (B + 'Tenor Trombone/sus', 0, '_v1_', '_v2_'), 'tuba': (B + 'Tuba/sus', 0, '_v1_', '_v2_'), 'corno': (B + 'F Horn/sus', 0, '_v1_', '_v2_'), 'piano': ('VCSL/Chordophones/Zithers/Upright Piano, Knight/Sustains', 0, '_vl1_', '_vl2_'), 'vibra': (V + 'Struck Idiophones/Vibraphone/Bowed', 0, '_', '_'), 'copa': (V + 'Friction Idiophones/Wine Glasses/Sustains/Slow', 0, '_', '_'), 'campana': (V + 'Struck Idiophones/Tubular Bells 1', 0, '_', '_'),
       'arpa': ('VCSL/Chordophones/Composite Chordophones/Folk Harp', 0, '_v3_', '_v3_'), 'organillo': ("VCSL/Aerophones/Edge-blown Aerophones/Renaissance Organ/8'", 0, '_rr1', '_rr1')}
MAL = {'trem_B2_v2_1.wav': -12}; PERC = 'VCSL/Membranophones/Struck Membranophones/'; TIMB = {1: 41.5, 2: 46.8, 3: 49.5, 4: 52.5}; cache, tabla = {}, {}
def lee(p):
    if p not in cache: r = subprocess.run([FF, '-v', 'error', '-i', p, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True); cache[p] = np.frombuffer(r.stdout, np.float32).reshape(-1, 2).astype(np.float64)
    return cache[p]
def muestras(ins, capa):
    if (ins, capa) in tabla: return tabla[ins, capa]
    d, o, p, f = INS[ins]; l = []
    for a in sorted(os.listdir(f'{SRC}/{d}')):
        m = re.search(r'_([A-G]#?)(-?\d)(?=[_.])', a)
        if a.endswith('.wav') and m and (p if capa == 'p' else f) in a: l.append((12 * (int(m[2]) + 2) + NN[m[1]] + o + MAL.get(a, 0), f'{SRC}/{d}/{a}'))
    tabla[ins, capa] = l; return l
db = lambda x: 10 ** (x / 20)
def curva(n, pts): t = np.arange(n) / SR; return db(np.interp(t, [p[0] for p in pts], [p[1] for p in pts]))[:, None]
def estira(x, k, n, i0=0, glis=0): # lee la muestra a otra velocidad; glis en semitonos a lo largo de la nota
    r = np.full(n, float(k)) if not glis else k * 2 ** (np.linspace(0, glis, n) / 12); i = i0 + np.cumsum(r) - r[0]; i = i[i < len(x) - 2]; a = i.astype(int); f = (i - a)[:, None]; return x[a] * (1 - f) + x[a + 1] * f
def coloca(x, pan): m, l = x.mean(1), (x[:, 0] - x[:, 1]) / 2; a = (pan + 1) * np.pi / 4; return np.stack([m * np.cos(a) * 1.414 + l * .6, m * np.sin(a) * 1.414 - l * .6], 1)
def nota(ins, m, dur, g=0, capa='p', pan=0, a=.03, r=.4, salta=0, env=None, glis=0):
    mi, p = min(muestras(ins, capa), key=lambda c: abs(c[0] - m) + .1 * (c[0] > m)); x = lee(p); e = np.abs(x).max(1); i0 = max(0, int(np.argmax(e > e.max() * .05)) - 200) + int(salta * SR); y = estira(x, 2 ** ((m - mi) / 12), int((dur + r) * SR), i0, glis); w = min(len(y), int(.35 * SR)); s = np.cumsum(np.concatenate([[0], (y ** 2).mean(1)])); y = y * db(g - 20) / np.sqrt((s[w:] - s[:-w]).max() / w + 1e-12)
    n = len(y); q = np.ones(n); na = max(1, int(a * SR)); q[:na] *= np.sin(np.linspace(0, np.pi / 2, na)) ** 2; ini = min(n, int(dur * SR)); nr = n - ini
    if nr > 0: q[ini:] *= np.cos(np.linspace(0, np.pi / 2, nr)) ** 2
    y = y * q[:, None]; return coloca(y * curva(n, env) if env else y, pan)
def golpe(p, g=0, k=1, dur=None, pan=0, desde=0, r=.3, env=None, rev=False): # percusión: se nivela por su pico
    x = lee(f'{SRC}/{p}.wav')[int(desde * SR):]; n = int((dur or 1e9) * SR); y = estira(x, k, min(n, int(len(x) / k))); y = y * db(g - 6) / np.abs(y).max(); nr = min(len(y), int(r * SR)); y[-nr:] *= (np.cos(np.linspace(0, np.pi / 2, nr)) ** 2)[:, None]; y = y * curva(len(y), env) if env else y; return coloca(y[::-1].copy() if rev else y, pan)
def timbal(m, g=0, capa='v4', pan=.15, rollo=False, **o): i = min(TIMB, key=lambda k: abs(TIMB[k] - m)); f = [a for a in os.listdir(f'{SRC}/{PERC}Timpani 1/' + ('Roll' if rollo else 'Hit')) if a.startswith(f'Timpani{i}_') and capa in a][0][:-4]; return golpe(f'{PERC}Timpani 1/' + ('Roll/' if rollo else 'Hit/') + f, g, 2 ** ((m - TIMB[i]) / 12), pan=pan, **o)
def fft_filtro(x, hp=0, lp=0, o=2): n = len(x); f = np.fft.rfftfreq(n, 1 / SR); g = np.ones_like(f); g = g / np.sqrt(1 + (hp / np.maximum(f, 1e-3)) ** (2 * o)) if hp else g; g = g / np.sqrt(1 + (f / lp) ** (2 * o)) if lp else g; return np.fft.irfft(np.fft.rfft(x, axis=0) * g[:, None], n, axis=0)
def sala(t60=3.1, pre=.03): # teatro grande y seco de agudos
    z = np.random.default_rng(11); n = int(3.8 * SR); t = np.arange(n) / SR; o = np.zeros((n, 2))
    for lo, hi, k, g in ((60, 400, 1.12, 1), (400, 2200, .92, .8), (2200, 7000, .5, .42)): o += fft_filtro(z.standard_normal((n, 2)), lo, hi) * np.exp(-6.9 * t / (t60 * k))[:, None] * g
    o *= np.minimum(1, t / .045)[:, None]; o = np.concatenate([np.zeros((int(pre * SR), 2)), o]); return o / np.sqrt((o ** 2).sum(0).mean())
class Pista:
    def __init__(s, dur): s.n = int(dur * SR); s.seco = np.zeros((s.n, 2)); s.eco = np.zeros((s.n, 2))
    def pon(s, t, x, eco=.3):
        i = int(t * SR); x = x[-i:] if i < 0 else x; i = max(0, i); x = x[:s.n - i]; s.seco[i:i + len(x)] += x; s.eco[i:i + len(x)] += x * eco
    def saca(s, nombre, nivel=-13, fin=1.2, agudos=9000, wow=0, k=160, t60=3.1):
        h = sala(t60); m = 1 << (s.n + len(h)).bit_length(); y = s.seco + np.fft.irfft(np.fft.rfft(s.eco, m, axis=0) * np.fft.rfft(h, m, axis=0), m, axis=0)[:s.n]; y = fft_filtro(y, 30, agudos)
        if wow: t = np.arange(s.n); i = np.clip(t + wow * SR * (np.sin(t / SR * 2 * np.pi * .55) + .5 * np.sin(t / SR * 2 * np.pi * 1.27 + 1)), 0, s.n - 2); a = i.astype(int); f = (i - a)[:, None]; y = y[a] * (1 - f) + y[a + 1] * f
        w = int(.4 * SR); c = np.cumsum((y ** 2).mean(1)); y = y * db(nivel) / np.sqrt((c[w:] - c[:-w]).max() / w); y = np.tanh(y * 1.05) / 1.05; p = np.abs(y).max(); y = y * min(1, db(-1) / p); nf = int(fin * SR); y[-nf:] *= (np.cos(np.linspace(0, np.pi / 2, nf)) ** 2)[:, None]
        os.makedirs(OUT, exist_ok=True); subprocess.run([FF, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-codec:a', 'libmp3lame', '-b:a', f'{k}k', f'{OUT}/{nombre}.mp3'], input=y.astype(np.float32).tobytes(), check=True); s.y = y; print(nombre, f'{s.n / SR:.1f} s, {os.path.getsize(f"{OUT}/{nombre}.mp3") // 1024} KB, pico {20 * np.log10(np.abs(y).max()):.1f} dB'); return y
BOMBO, GONG, PLATO = PERC + 'Bass Drum 2/bassdrum_', V + 'Struck Idiophones/Gong 1/', V + 'Struck Idiophones/Suspended Cymbal 1/susCymb1_'
# ---- empieza el turno: subida de un segundo, golpe, metales graves y segundo golpe en tritono ----
def inicia():
    p = Pista(9.4); z = 1.0
    p.pon(z - 1.24, golpe(PLATO + 'cresc_1.5s', -13, dur=2.6, r=1.2), .4); p.pon(z - 1.0, golpe(BOMBO + 'cresc_short', -9, desde=5.63, dur=1.05, r=.12), .3); p.pon(z - 1.0, golpe(GONG + 'gong_f', -15, dur=1.0, rev=True, r=.02), .5)
    p.pon(z, golpe(BOMBO + 'hit_ff', 2), .35); p.pon(z, timbal(38, -1), .4); p.pon(z, golpe(GONG + 'gong_fff', -8, dur=6, r=3), .4); p.pon(z, golpe(PLATO + 'hit_f1', -14, .8), .4)
    for m, g in ((21, -5), (26, -3), (38, -7), (39, -15)): p.pon(z, nota('piano', m, 5, g, 'f', -.25, a=.002, r=1.5), .35)
    p.pon(z + .02, nota('bajo', 38, 6.4, -8, 'f', .2, a=.05, r=1.2), .3); p.pon(z + .02, nota('cello', 38, 2.5, -10, 'f', .25, a=.04, r=.6), .35)
    sube = lambda a, b: [(0, a), (1.9, b), (2.35, b + 3), (2.5, b - 4)]
    for ins, m, g, pan in (('celloT', 38, 0, .3), ('celloT', 45, -2, .35), ('violaT', 53, -2, -.1), ('violaT', 56, -3, .05), ('violinT', 62, -5, -.45), ('violinT', 63, -6, -.35)): p.pon(z + .25, nota(ins, m, 2.36, g, 'f', pan, a=.25, r=.25, env=sube(-24, -6)), .45)
    for t, m, d in ((.55, 38, .9), (1.5, 41, .46), (2.0, 39, .56)): p.pon(z + t, nota('tuba', m, d, -5, 'f', .1, a=.03, r=.18), .4); p.pon(z + t, nota('trombon', m + 12, d, -7, 'f', .2, a=.03, r=.18), .45)
    q = z + 2.6; baja = [(0, 0), (.25, -2), (3.4, -17)]; p.pon(q, golpe(BOMBO + 'hit_f', 0), .4); p.pon(q, timbal(44, -3), .4); p.pon(q, golpe(GONG + 'gong_2_f', -11, dur=5, r=2.5), .5); p.pon(q, nota('campana', 50, 4.4, -8, pan=-.3, a=.001, r=1.5), .7)
    for m, g in ((32, -5), (38, -8), (44, -11)): p.pon(q, nota('piano', m, 4, g, 'f', -.25, a=.002, r=1.2), .4)
    p.pon(q, nota('tuba', 44, 3.2, -4, 'f', .1, a=.03, r=.6, env=baja), .45); p.pon(q, nota('trombon', 56, 3.1, -6, 'f', .2, a=.03, r=.6, env=baja), .5); p.pon(q, nota('corno', 62, 3, -9, 'f', -.3, a=.05, r=.7, env=baja), .55)
    for m, g, pan in ((80, -11, -.5), (81, -11, -.3), (82, -12, -.6), (87, -17, .4)): p.pon(q + .02, nota('violinT', m, 3.7, g, 'f', pan, a=.03, r=.8, env=[(0, 0), (.5, -4), (3.6, -14)], glis=-1.4), .55)
    w = lee(f'{FS}/71778.mp3')[int(.07 * SR):int(3.1 * SR)]; w = fft_filtro(estira(w, .74, int(len(w) / .74)), 200, 1700); n = len(w); w = w / np.abs(w).max() * np.minimum(1, np.minimum(np.arange(n) / (.4 * SR), (n - np.arange(n)) / (1.4 * SR)))[:, None]; p.pon(z + 3.3, coloca(w, .55) * db(-24), 1.1)
    for t, g in ((4.75, -8), (5.2, -12), (6.35, -11), (6.8, -15)): p.pon(z + t, golpe(BOMBO + 'hit_mp1', g, dur=1.6, r=.6), .3)
    return p.saca('turno-inicia', -12, 1.6)
# ---- termina el turno: lamento corto de los cellos que no resuelve ----
def termina():
    p = Pista(7.9); p.pon(.02, golpe(GONG + 'gong_p', -15, dur=6, r=3), .5); p.pon(.02, golpe(BOMBO + 'hit_mp1', -9), .3)
    for t, l in ((.02, ((26, -7), (38, -5), (45, -10), (53, -13))), (1.75, ((34, -6), (46, -9))), (3.55, ((31, -6), (43, -9))), (4.95, ((33, -5), (45, -8), (52, -14)))):
        for m, g in l: p.pon(t, nota('piano', m, 3, g, 'p', -.25, a=.002, r=1.2), .45)
    for t, d, l in ((.1, 1.75, (53, 57, 62)), (1.75, 1.85, (53, 58, 62)), (3.55, 1.45, (52, 55, 58)), (4.95, 1.9, (52, 55, 58, 61))):
        for i, m in enumerate(l): p.pon(t, nota('viola' if m < 60 else 'violin', m, d, -15 - i, 'p', -.3 + .25 * i, a=.3, r=.55, salta=.15), .5)
    for t, d, m, g in ((.3, 1.5, 69, -5), (1.75, .95, 65, -6), (2.65, .95, 64, -6), (3.55, 1.45, 62, -6), (4.95, 1.9, 61, -7)): p.pon(t, nota('cello', m, d, g, 'p', .3, a=.12, r=.3, salta=.12), .45)
    p.pon(.05, nota('bajo', 38, 3.4, -11, 'p', .2, a=.2, r=.5), .3); p.pon(3.55, nota('bajo', 31, 1.4, -11, 'p', .2, a=.12, r=.4), .3); p.pon(4.95, nota('bajo', 33, 2.0, -11, 'p', .2, a=.12, r=.7), .3)
    p.pon(.2, nota('vibra', 69, 5.4, -21, pan=-.5, a=.6, r=1.2), .7); p.pon(4.95, nota('campana', 57, 2.6, -17, pan=.4, a=.001, r=.8), .9); p.pon(5.35, nota('piano', 86, 2, -19, 'p', .35, a=.002, r=.8), .8); p.pon(5.8, nota('piano', 85, 2, -18, 'p', .35, a=.002, r=.8), .8); p.pon(4.6, nota('copa', 87, 2.6, -27, pan=.5, a=.8, r=.8), .8)
    return p.saca('turno-termina', -15, 1.3)
# ---- fin de la partida: caída, violín solo sobre cuerdas y campanas ----
def fin():
    p = Pista(27); p.pon(.02, golpe(BOMBO + 'hit_ff', 2), .4); p.pon(.02, timbal(38, 0), .4); p.pon(.02, golpe(GONG + 'gong_fff', -7, dur=9, r=5), .5)
    for m, g in ((21, -4), (26, -3), (27, -12), (38, -7)): p.pon(.02, nota('piano', m, 5, g, 'f', -.25, a=.002, r=2), .4)
    for m, g, pan in ((74, -10, -.5), (75, -11, -.3), (80, -12, -.6), (68, -11, .1)): p.pon(.02, nota('violinT', m, 2.5, g, 'f', pan, a=.01, r=.6, env=[(0, 0), (.4, -3), (2.5, -20)], glis=-7), .5)
    for m, g in ((50, -8), (56, -10)): p.pon(.02, nota('trombon', m, 1.9, g, 'f', .2, a=.02, r=.5, env=[(0, 0), (1.9, -14)], glis=-2), .5)
    H = [(2.2, 3, (50, 57, 62, 65), (26, 38)), (5.2, 3, (46, 53, 58, 62), (34, 46)), (8.2, 3, (43, 50, 58, 62), (31, 43)), (11.2, 1.5, (45, 52, 57, 62), (21, 33)), (12.7, 1.5, (45, 52, 57, 61), ()), (14.2, 2.4, (46, 53, 57, 62), (34, 46)), (16.6, 2, (43, 50, 52, 58), (31, 43)), (18.6, 2.2, (45, 52, 55, 58, 61), (33, 45)), (20.8, 4.4, (38, 45, 50, 57), (26, 38))]
    for j, (t, d, l, pi) in enumerate(H):
        f = 3 if j in (5, 6) else 0
        for i, m in enumerate(l): p.pon(t - .08, nota('cello' if m < 52 else 'viola' if m < 60 else 'violin', m, d + .08, -14 - i * .8 + f, 'p', .35 - .22 * i, a=.32, r=.7 if j < 8 else 2, salta=.15, env=[(0, 0), (d * .7, 0), (d, -3)] if j < 8 else [(0, 0), (4.4, -16)]), .5)
        for m in pi: p.pon(t, nota('piano', m, 3.4, -7 + f, 'p', -.3, a=.002, r=1.4), .45)
        if d >= 3: [p.pon(t + .75 * (i + 1), nota('piano', m + 12, 2, -17, 'p', -.1, a=.002, r=.9), .6) for i, m in enumerate(l[1:])]
    p.pon(2.1, nota('bajo', 38, 6, -12, 'p', .2, a=.5, r=1), .3); p.pon(14.1, nota('bajo', 34, 2.4, -9, 'p', .2, a=.15, r=.4), .3); p.pon(20.7, nota('bajo', 26, 4.2, -9, 'p', .2, a=.2, r=1.4), .3)
    MEL = [(2.5, 1.5, 69, 'p', -5), (4.0, 1.3, 74, 'p', -4), (5.3, 1.45, 77, 'p', -3), (6.75, .6, 76, 'p', -4), (7.35, .95, 74, 'p', -5), (8.3, 1.0, 74, 'p', -4), (9.3, .55, 72, 'p', -5), (9.85, 1.4, 70, 'p', -5), (11.3, 1.4, 74, 'p', -4), (12.7, 1.45, 73, 'p', -5), (14.25, 1.25, 77, 'f', -2), (15.5, .5, 76, 'f', -3), (16.0, .65, 74, 'f', -3), (16.65, 1.0, 70, 'f', -4), (17.65, 1.0, 67, 'p', -4), (18.65, .8, 69, 'p', -5), (19.45, .5, 67, 'p', -6), (19.95, .45, 65, 'p', -6), (20.4, .5, 64, 'p', -7), (20.95, 3.4, 62, 'p', -6)]
    for t, d, m, c, g in MEL: p.pon(t - .06, nota('solo', m, d + .04, g, c, -.12, a=.1, r=.2 if d < 3 else 1.4, salta=.3, env=None if d < 3 else [(0, 0), (1.2, -2), (3.4, -18)]), .5)
    for t, d, m in ((14.25, 1.25, 65), (15.5, .5, 64), (16.0, .65, 62), (16.65, 1.0, 58)): p.pon(t - .05, nota('cello', m, d + .04, -10, 'f', .3, a=.09, r=.2, salta=.2), .45)
    p.pon(14.1, nota('corno', 57, 2.3, -15, 'p', -.35, a=.3, r=.6), .6); p.pon(16.5, nota('corno', 55, 2, -16, 'p', -.35, a=.2, r=.6), .6); p.pon(12.3, timbal(38, -8, 'v3', rollo=True, dur=2, r=.15, env=[(0, -22), (1.9, 0)]), .4); p.pon(14.2, golpe(BOMBO + 'hit_mf1', -5), .4); p.pon(20.8, golpe(BOMBO + 'hit_mp1', -5), .4)
    for t, g in ((2.2, -12), (8.2, -14), (14.2, -11), (20.8, -10)): p.pon(t, nota('campana', 50, 5, g, pan=.45, a=.001, r=2), .9)
    return p.saca('fin', -14, 2.4, agudos=7600, wow=.00045, k=144)
# ---- caja misteriosa: huapango de cajita de música (6/8 contra 3/4) en re menor; se le acaba la cuerda y cierra en re mayor ----
def pua(m, g=0, k=0, pan=0): # púa de acero. Las agudas llevan dos muestras en fase: el golpe de una cajita de manivela y la resonancia larga de otra
    o = np.zeros((int(2.4 * SR), 2)); f = 440 * 2 ** ((m - 69) / 12); w = np.hanning(int(.1 * SR)); fase = None
    for i, a, b, mi, v in ((732943, .157, 2.5, 79.27, 0),) if m < 84 else ((218459, 0, 2.45, 90.07, -4), (832392, .174, 1.5, 88.1, -4) if k % 2 else (832392, 3.129, 4.48, 88.06, -4)):
        x = lee(f'{FS}/{i}.mp3')[max(0, int((a - .002) * SR)):int(b * SR)]; r = 2 ** ((m - mi) / 12); y = estira(x, r, min(len(o), int(len(x) / r))); z = (y[:len(w)].mean(1) * w * np.exp(-2j * np.pi * f * np.arange(len(w)) / SR)).sum() * 2 / w.sum(); y = y * db(g + v - 17) / abs(z); n = int(.3 * SR); y[-n:] *= (np.cos(np.linspace(0, np.pi / 2, n)) ** 2)[:, None]
        q = 0 if fase is None else int(round((np.angle(z) - fase) % (2 * np.pi) / (2 * np.pi) * SR / f)); fase = np.angle(z) if fase is None else fase; y = y[:len(o) - q]; o[q:q + len(y)] += y
    return coloca(o + fft_filtro(o, 2200, 6500) * 1.4, pan) # más brillo entre 2 y 6 kHz, que es donde se oye el metal
def tonada():
    p = Pista(7.8); T = [.45]; A = lambda t, l, g, paso=.014, dur=1.6: [p.pon(t + i * paso, nota('arpa', m, dur, g - .4 * i, 'f', -.35 + .1 * i, a=.001, r=.7), .1) for i, m in enumerate(l)]
    MEL = [86, 81, 86, 88, 89, 88,  86, 79, 82, 74, 79, 70,  81, 85, 88, 91, 89, 88,  89, 87, 85]; DUR = [.155] * 12 + [.16, .165, .172, .182, .196, .214] + [.35, .46, .6]; ACE = [0, -4, -3, -1, 0, -3,  0, -6, 0, -6, 0, -6,  -2, -2, -1, 1, 0, 0,  3, 3, 4]
    for d in DUR: T.append(T[-1] + d)
    x = lee(f'{FS}/731366.mp3')[int(.155 * SR):int(.55 * SR)]; p.pon(.08, coloca(x / np.abs(x).max() * curva(len(x), [(0, 0), (.3, 0), (.39, -30)]), .1) * db(-8), .08) # le dan cuerda
    for i, m in enumerate(MEL): # si la misma púa se repite, el cilindro la calla antes de volver a tocarla
        x = pua(m, ACE[i], i, .18 if m > 84 else -.05); j = next((j for j in range(i + 1, len(MEL)) if MEL[j] == m), 0)
        if j: x = x[:int((T[j] - T[i]) * SR)]; x[-600:] *= np.linspace(1, 0, 600)[:, None]
        p.pon(T[i], x, .12)
    for i in (18, 19, 20): p.pon(T[i], pua(MEL[i] - 12, -7, pan=-.15), .12); p.pon(T[i], pua(MEL[i] + 12, -12, i, .35), .12)
    # arpa jarocha: bajo y rasgueo; dos pulsos de tres en los compases de 6/8 y tres de dos en el de 3/4
    for i, b, l in ((0, 50, ()), (2, 0, (57, 62, 65)), (3, 45, ()), (5, 0, (57, 62, 65)), (6, 43, ()), (8, 0, (58, 62, 67)), (10, 0, (58, 62, 67)), (12, 45, ()), (14, 0, (55, 61, 64)), (15, 49, ()), (17, 0, (55, 61, 64))):
        if b: p.pon(T[i], nota('arpa', b, 1.2, -2, 'f', -.2, a=.001, r=.6), .1)
        A(T[i], l, -8)
    A(T[18], (50, 57, 62, 65), -6, .075); A(T[19], (43, 58, 63, 67), -6, .095); A(T[20], (45, 55, 61, 64), -5, .125)
    # organillo al fondo, dos lengüetas apenas desafinadas
    for i, j, l, g in ((0, 6, (62, 65, 69), -17), (6, 12, (62, 67, 70), -16), (12, 18, (61, 64, 67), -14), (18, 19, (62, 65, 69), -12), (19, 20, (63, 67, 70), -11), (20, 21, (61, 64, 67), -10)):
        for m in l: [p.pon(T[i] - .02, nota('organillo', m + q, T[j] - T[i], g, pan=s, a=.05, r=.12), .2) for q, s in ((.07, -.5), (-.06, .5))]
    # se abre: re mayor completo, y ya sin cuerda se le escapan dos notas
    z = T[21]; A(z, (38, 50, 57, 62, 66, 69, 74), -2, .016, 2.6)
    for i, m in enumerate((74, 78, 81, 86, 90, 93, 98)): p.pon(z + .018 * i, pua(m, -1 if m < 84 else 1 if m < 94 else -7, i + 2, -.3 + .1 * i), .2)
    for m in (62, 66, 69, 74): [p.pon(z, nota('organillo', m + q, 1.7, -11, pan=s, a=.03, r=.9, env=[(0, 0), (.5, -2), (2.4, -16)]), .25) for q, s in ((.07, -.5), (-.06, .5))]
    p.pon(z, nota('campana', 62, 2.6, -6, pan=.35, a=.001, r=1), .3); p.pon(z, golpe(V + 'Struck Idiophones/Triangles/Triangle3_Hit_v1_rr1_Mid', -15, dur=2.4, pan=.5, r=1), .2); p.pon(z, golpe(BOMBO + 'hit_mp1', -8, dur=1.6, r=.6), .15)
    p.pon(z + 1.15, pua(82, -13, pan=-.1), .4); p.pon(z + 1.95, pua(81, -16, pan=.1), .45); e = curva(p.n, [(0, -3), (2.3, -2.5), (3.4, -2.5), (z - .1, -1), (z, 0)]); p.seco *= e; p.eco *= e; print('cambios de arma:', ', '.join(f'{t:.2f}'.lstrip('0') for t in T))
    return p.saca('tonada-caja', -13.2, 1.4, agudos=13000, wow=.0011, t60=1.7)
for f in (inicia, termina, fin, tonada):
    if not SOLO or f.__name__ in SOLO: f()
