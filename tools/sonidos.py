# Prepara los sonidos del juego a partir de grabaciones libres (CC0): corta, mezcla, nivela y empaca todo en public/snd/.
# Las grabaciones originales no van en el repositorio (pesan varios GB): los enlaces están en CREDITOS.md. Se acomodan así:
#   fs/<número de Freesound>.mp3    snd/ffl/Prepared SFX Library/ (The Free Firearm Sound Library)    snd/oga/ (OpenGameArt)    vsco/VCSL/ (Versilian)
# python tools/sonidos.py <carpeta de grabaciones> <carpeta temporal> public/snd      (pide numpy y ffmpeg)
import subprocess, sys, json, os, shutil, numpy as np
from concurrent.futures import ThreadPoolExecutor
SRC, TMP, OUT = sys.argv[1:4]; SR = 44100; FF = shutil.which('ffmpeg') or '/opt/homebrew/bin/ffmpeg'; rng = np.random.default_rng(7); FFL = f'{SRC}/snd/ffl/Prepared SFX Library/'; cache = {}
def crudo(p):
    if p not in cache: r = subprocess.run([FF, '-v', 'error', '-i', p, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True); cache[p] = np.frombuffer(r.stdout, np.float32).reshape(-1, 2).astype(np.float64)
    return cache[p]
def ruta(s): return f'{SRC}/fs/{s}.mp3' if isinstance(s, int) or s.isdigit() else FFL + s + '.wav' if '/' in s and not s.startswith('oga') else f'{SRC}/snd/{s}'
def t(n): return np.arange(int(n * SR)) / SR
def mono(x): return x.mean(1) if x.ndim > 1 else x
def est(x): return x if x.ndim > 1 else np.stack([x, x], 1)
def filtro(x, hp=0, lp=0, orden=2):
    n = len(x); m = 1 << (n + 2048 - 1).bit_length(); f = np.fft.rfftfreq(m, 1 / SR); g = np.ones_like(f)
    if hp: g *= 1 / np.sqrt(1 + (hp / np.maximum(f, 1e-3)) ** (2 * orden))
    if lp: g *= 1 / np.sqrt(1 + (f / lp) ** (2 * orden))
    X = np.fft.rfft(x, m, axis=0); return np.fft.irfft(X * (g[:, None] if x.ndim > 1 else g), m, axis=0)[:n]
def tono(x, k):  # k > 1 = más agudo y corto
    n = int(len(x) / k); i = np.arange(n) * k; return np.interp(i, np.arange(len(x)), x) if x.ndim == 1 else np.stack([np.interp(i, np.arange(len(x)), x[:, c]) for c in range(2)], 1)
def bordes(x, a=.002, b=.03):
    x = x.copy(); na, nb = max(1, int(a * SR)), max(1, min(len(x), int(b * SR))); e = np.ones(len(x)); e[:na] = np.linspace(0, 1, na); e[-nb:] *= np.cos(np.linspace(0, np.pi / 2, nb)) ** 2; return x * (e[:, None] if x.ndim > 1 else e)
def corte(s, a=0, b=None, ini=True, pre=.003, k=1, hp=0, lp=0, m=True, fa=.002, fb=.04, u=.06):
    x = crudo(ruta(s)); x = x[int(max(0, a - (.03 if ini else 0)) * SR):None if b is None else int(b * SR)]; x = mono(x) if m else x
    if ini: # arranca justo en el ataque
        e = np.abs(mono(x)); i = np.argmax(e > e.max() * u); x = x[max(0, i - int(pre * SR)):]
    if hp or lp: x = filtro(x, hp, lp)
    return bordes(tono(x, k) if k != 1 else x, fa, fb)
def nivel(x, db, pico=-.6): # nivel por el tramo más fuerte (50 ms) con tope de pico
    m = mono(x) ** 2; w = min(len(m), int(.05 * SR)); r = np.sqrt(np.convolve(m, np.ones(w) / w, 'valid').max() + 1e-12); x = x * 10 ** (db / 20) / r; p = np.abs(x).max(); L = 10 ** (pico / 20); return x if p <= L else np.tanh(x / L * 1.02) * L if p < L * 1.9 else np.tanh(x / p * 1.9) * L
def suma(*l): # capas: (x, ganancia, retraso)
    n = max(len(x) + int(d * SR) for x, g, d in l); st = any(x.ndim > 1 for x, _, _ in l); o = np.zeros((n, 2) if st else n)
    for x, g, d in l: i = int(d * SR); o[i:i + len(x)] += (est(x) if st else x) * g
    return o
def golpe(f0, f1, dur, q=14): x = t(dur * 4); f = f1 + (f0 - f1) * np.exp(-x / dur * 2.2); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x / dur) * np.minimum(1, x * 900)
def soplo(dur, fs, q=1.1): # silbido de aire: ruido con banda que se desplaza
    n = int(dur * SR); r = rng.standard_normal(n + 4096); o = np.zeros(n); B = 512; w = np.hanning(B * 2)
    for i in range(0, n - B, B): u = i / n; f0 = np.interp(u, np.linspace(0, 1, len(fs)), fs); s = np.fft.rfft(r[i:i + B * 2] * w); f = np.fft.rfftfreq(B * 2, 1 / SR); s *= np.exp(-(np.log(np.maximum(f, 20) / f0) ** 2) * 2.2 * q); y = np.fft.irfft(s) * w; e = min(n, i + B * 2); o[i:e] += y[:e - i]
    return o * np.sin(np.linspace(0, np.pi, n)) ** 1.4
S = {}  # nombre -> lista de (señal, kbps)
def pon(n, x, k=80): S.setdefault(n, []).append((x, k))
# ---- disparos: cercano + cola a media distancia + golpe grave ----
G = {
  'pistolB': ('Walther PPQ/X_39P', [1.40, 6.44, 10.66], 'Walther PPQ/X_31P', [1.08, 5.24], 1, .95, (150, 60, .035, .55), -9.5),
  'revolver': ('Smith & Wesson 642/V_27P', [.80, 6.21], 'Smith & Wesson 642/V_22P', [.67, 5.50], .88, 1.25, (130, 48, .055, .9), -7.5),
  'pistolHeavy': ('1911/A_42P', [.94, 5.00], '1911/A_34P', [1.54, 6.65], .86, 1.25, (125, 44, .06, .95), -7.5),
  'smgB': ('Carl Gustav M45/G_31P', [.31, 3.50, 6.72], 'Carl Gustav M45/G_20P', [.34, 2.25, 5.26], 1.02, .62, (150, 62, .03, .5), -10),
  'persuader': ('PPSh/P_30P', [.96, 4.38, 8.24, 11.42, 15.09], 'PPSh/P_16P', [.29, 5.25, 9.04], .9, .68, (140, 55, .034, .65), -9.6),
  'shotgunB': ('Model 12/K_22P', [.84, 7.44], 'Model 12/K_17P', [.90, 7.05], .95, 1.35, (115, 42, .075, 1.05), -7),
  'sawnoff': ('Nova/O_21P', [.43, 3.46], 'Nova/O_17P', [.69, 3.70], .84, 1.5, (105, 38, .085, 1.2), -6.4),
  'sniperC': ('Mosin Nagant/M_21P', [1.03, 5.01, 9.15, 14.13], 'Mosin Nagant/M_26P', [1.13, 6.10, 10.74], 1, 1.7, (125, 45, .06, .85), -7.2),
  'rifleA': ('Arisaka/E_25P', [.52, 4.03], 'Arisaka/E_18P', [.36, 4.48], .97, 1.15, (130, 48, .05, .8), -8),
  'rifleB': ('Marlin 336/I_22P', [.74, 7.00], 'Marlin 336/I_17P', [.60, 6.84], 1.1, .95, (145, 56, .04, .65), -8.8),
  'ak74': ('AK-47/C_28P', [.61, 3.25, 6.02, 9.15], 'AK-47/C_31P', [.33, 4.40], .98, .78, (135, 50, .042, .8), -8.4),
  'carbine': ('AR-15/D_32P', [.70, 5.64], 'AR-15/D_24P', [.54, 3.91], 1.02, .74, (150, 58, .034, .6), -9),
  'lmgC': ('SKS/U_14P', [3.57, 6.75, 10.21, 13.29, 16.77], 'SKS/U_19P', [2.61, 8.01, 12.78], .92, .82, (120, 45, .048, .95), -7.8),
  'sniperBolt': ('Tikka/W_29P', [.57, 5.66], 'Tikka/W_24P', [.75, 5.37], .86, 2.1, (110, 40, .08, 1.1), -6.2),
  'cal50': ('Mosin Nagant/M_21P', [5.01, 9.15, 14.13], 'Tikka/W_24P', [.75, 5.37], .74, 2.4, (95, 33, .11, 1.5), -5.4),
}
def aprieta(x, r=.5, v=.006): # comprime la dinámica: levanta el eco natural de la grabación
    e = np.abs(x).max(1); w = int(v * SR); c = np.cumsum(np.concatenate([np.zeros(w), e, np.zeros(w)])); e = (c[2 * w:] - c[:-2 * w]) / (2 * w); e = np.maximum(e[:len(x)], 1e-9); return x * ((e / e.max() + .0012) ** (r - 1))[:, None]
def disparo(cerca, a, lejos, b, k, dur, gr, db, i):
    k *= 1 + (i % 3 - 1) * .012; c = corte(cerca, a, a + dur * 1.3 + .1, m=False, k=k, hp=45); l = corte(lejos, b, b + dur * 1.3 + .1, m=False, k=k, hp=70, lp=9000); c = aprieta(c, .56); l = aprieta(l, .5); c /= np.abs(c).max(); l /= np.abs(l).max(); g = golpe(gr[0] * 1.25, gr[1] * 1.45, gr[2] * .62)
    x = suma((c, 1, 0), (l, .5, .003), (est(g), gr[3] * .34, 0)); x = x[:int(dur * SR)]; q = np.arange(len(x)) / SR; x = np.tanh(x * 1.5) * np.exp(-q / (dur * .27))[:, None]; return nivel(bordes(x, .0005, dur * .25), db)
for n, (c, A, l, B, k, dur, gr, db) in G.items():
    for i, a in enumerate(A[:4]): pon('d_' + n, disparo(c, a, l, B[i % len(B)], k, dur, gr, db, i), 112)
# chispa dulce de las armas del Trapiche
x = t(.5); pon('d_mejora', nivel(bordes((np.sin(2 * np.pi * np.cumsum(1900 * np.exp(-x * 7) + 220) / SR) * .6 + np.sin(2 * np.pi * np.cumsum(2850 * np.exp(-x * 9) + 330) / SR) * .4) * np.exp(-x * 9) + filtro(rng.standard_normal(len(x)), 2500, 9000) * np.exp(-x * 26) * .25, .001, .1), -16))
# ---- mecanismos ----
M = {
  'pistola': {'mag-': [(104407, .07, .45), (372886, 0, .23)], 'mag+': [(812532, .83, 1.2), ('oga/clipload1.wav', 0, .2)], 'atras': [(841325, 0, .12), (841326, .0, .12)], 'adelante': [(233320, .04, .28), (854486, .05, .6)]},
  'magnum': {'mag-': [(104407, .07, .45)], 'mag+': [(812532, .83, 1.2)], 'atras': [(240698, .34, .52)], 'adelante': [(854486, .05, .6), (233320, .04, .28)], 'abre': [(177863, .30, .62)], 'eyecta': [(693125, 0, 1.1)], 'cartucho': [(177863, .76, .95), (177863, 1.06, 1.2), ('oga/singlebullet1.wav', 0, .25)], 'cierra': [(177863, 2.88, 3.29)], 'gira': [(795313, .87, 1.12), (795313, 2.78, 3.0)]},
  'smg': {'mag-': [(379982, 0, .5), (815879, .03, .35)], 'mag+': [(379977, 0, .36), (815879, .59, .9)], 'atras': [(815879, 1.36, 1.5), ('oga/gunreload1.wav', .07, .28)], 'adelante': [(815879, 1.68, 1.8), ('oga/gunreload1.wav', 1.27, 1.46)]},
  'rifle': {'mag-': [(674742, 0, .38), (379982, 0, .5)], 'mag+': [(674742, .85, 1.35), (171209, 1.0, 1.42)], 'atras': [(153560, 0, .2), (432141, .58, .88)], 'adelante': [(153560, .34, .64), ('oga/reload.wav', 1.03, 1.3)]},
  'cerrojo': {'perno-': [(802673, .09, .7)], 'perno+': [(802673, 1.03, 1.55)], 'mag-': [(379982, 0, .5)], 'mag+': [(171209, 1.0, 1.42)]},
  'escopeta': {'bomba-': [(677662, .68, .95), ('oga/shotgunsounds/ShotgunSounds/Rack.mp3', .63, .82)], 'bomba+': [(677662, .97, 1.32), ('oga/shotgunsounds/ShotgunSounds/Rack.mp3', .82, 1.04)], 'cartucho': [(882671, 0, .37), (882671, 1.55, 1.83), (108793, .07, .37), ('oga/shotgunsounds/ShotgunSounds/Shell in Chamber.mp3', .69, .86)], 'abre': [('oga/toy-double-barrel-shotgun-reloading.wav', .19, .5)], 'eyecta': [(620929, .07, .95)], 'cierra': [('oga/toy-double-barrel-shotgun-reloading.wav', 1.17, 1.4)]},
  'mg': {'atras': [(432141, .58, .88)], 'adelante': [(432141, 1.29, 1.9)], 'tapa+': [('oga/equipmentclicks.wav', 1.94, 2.16)], 'tapa-': [('oga/gun_reload_-_starninjas/gun_reload.1.ogg', .2, .78)], 'mag-': [(815879, .03, .35)], 'mag+': [('oga/gun_reload_-_starninjas/gun_reload.2.ogg', .66, 1.26)], 'cinta': [('oga/equipmentclicks.wav', 3.77, 4.08)]},
  'fuego': {'tanque-': [(379982, 0, .5)], 'tanque+': [(379977, 0, .36)], 'valvula': [(90143, 0, .8)]},
}
TON = {'mg': .86, 'cerrojo': .96, 'fuego': .7}
for c, d in M.items():
    for e, l in d.items():
        for s, a, b in l: pon(f'm_{c}_{e}', nivel(corte(s, a, b, k=(1 if e == 'valvula' else TON.get(c, 1)), hp=90, fb=.06, pre=.012, u=.06 if e in ('valvula', 'eyecta', 'gira') else .3), -17 if e not in ('eyecta', 'gira', 'valvula') else -21), 72)
for s, a, b, k in ((432141, .58, .88, .78), (432141, 1.29, 1.9, .78)): pon('m_cal50_' + ('atras' if a < 1 else 'adelante'), nivel(corte(s, a, b, k=k, hp=70, pre=.012, u=.3), -16), 72)
pon('m_cal50_mag-', nivel(corte(674742, 0, .38, k=.78, hp=70, pre=.012, u=.3), -17), 72); pon('m_cal50_mag+', nivel(corte('oga/gun_reload_-_starninjas/gun_reload.2.ogg', .66, 1.26, k=.82, hp=70), -15), 72)
pon('seco', nivel(corte(674568, 0, .13), -20)); pon('seco', nivel(corte(725402, 0, .15), -20)); pon('clic', nivel(corte('oga/equipmentclicks.wav', .08, .31), -24)); pon('clic', nivel(corte('oga/equipmentclicks.wav', 1.08, 1.2), -24))
for i in range(3): pon('tela', nivel(bordes(filtro(soplo(.26 + i * .05, [500, 1500, 700], .7), 250, 5200) * (1 + .5 * np.sin(np.linspace(0, 40 + i * 9, int((.26 + i * .05) * SR)))), .02, .1), -30))
# casquillos
for k in (1, 1.12, .9): pon('casq', nivel(corte(347604, .66, 1.05, k=k, hp=1200, fb=.12), -25), 64)
pon('casqE', nivel(corte(620929, .05, 1.2, hp=300, fb=.3), -24), 64)
# ---- cuerpo ----
for s, a, b in ((87571, .52, 1.4), (87572, .04, 1.3), (414296, 0, 1.3), (159669, .05, 1.0), (641046, 0, 1.0), (511194, .05, .75)): pon('visceras', nivel(corte(s, a, b, fb=.15), -14))
for s, a, b in ((779805, 0, .3), (495118, .07, .42), (641040, .01, .45), (323525, 0, .35)): pon('carne', nivel(suma((corte(s, a, b, fb=.08), 1, 0), (golpe(150, 70, .03), .12, 0)), -17), 64)
for s, a, b in ((134025, .5, 1.05), (144159, .16, .6), (578874, .04, .56)): pon('hueso', nivel(corte(s, a, b, fb=.1), -15))
for s, a, b in ((504626, .08, 1.3), (417994, .09, 1.2), (187136, .34, .9)): pon('caeCuerpo', nivel(corte(s, a, b, fb=.2), -17))
pon('cuchillo', nivel(suma((corte(385966, .19, .5, fb=.08), 1, 0), (corte(779805, 0, .3), .5, .03)), -14)); pon('cuchillo', nivel(suma((corte(323525, 0, .66, fb=.12), 1, 0), (corte(385966, .19, .5), .6, 0)), -14))
for f in ([380, 1500, 500], [300, 1100, 420], [450, 1900, 600]): pon('aire', nivel(soplo(.3, f), -23), 64)
# ---- voces ----
Z = {'gemido': [(426628, .26, 3.57), (196723, .06, 3.2), (473525, .08, 3.6), (643766, .08, 3.4), (463721, .08, 2.27), (133974, .28, 2.51), (323819, .07, 3.0), (193759, 0, 1.76), (554936, .1, 2.6), (554936, 5.05, 6.4), (754438, .16, .95), (546402, 1.6, 4.6)], 'ataque': [(42201, .05, 1.7), (614674, .74, 1.4), (518155, .02, .5), (144004, 0, 1.0), (342204, 0, 1.6), (555420, .03, .6), (213509, .6, 2.0)], 'grito': [(435651, .09, 2.2), (179345, .01, 2.3), (245223, .2, 3.0), (396797, .22, 1.3)], 'muerte': [(534602, .3, 2.2), (744096, 0, 1.0), (555412, .01, .65), (555426, .05, .6), (554936, 3.2, 4.93)]}
DB = {'gemido': -21, 'ataque': -17, 'grito': -16, 'muerte': -18}
for n, l in Z.items():
    for s, a, b in l: pon(n, nivel(corte(s, a, b, hp=75, fa=.01, fb=.25), DB[n]), 72)
for s, a, b, k in ((398908, 1.49, 4.4, 1), (489901, .01, 2.5, .92), (85568, .02, 1.7, .84), (204912, .13, 2.7, .95)): x = corte(s, a, b, k=k, hp=40, fa=.01, fb=.35); pon('jefe', nivel(suma((x, 1, 0), (filtro(tono(x, .62), 30, 420), .7, 0)), -12), 88)
for s, a, b in ((144004, 0, 1), (42201, .05, 1.5)): x = corte(s, a, b, k=.7, fb=.2); pon('jefeAtaca', nivel(x, -13), 80)
pon('comen', nivel(corte(448089, 0, 5.6, ini=False, fa=.05, fb=.5), -20), 72)
# ---- madera ----
for s, a, b in ((164472, .07, .6), (66780, .01, .55), (66772, .04, .9), (536777, .04, .85), (723974, .05, 1.05), (569694, 1.0, 1.5)): pon('tabla', nivel(corte(s, a, b, hp=60, fb=.12), -14))
for s, l in ((337816, (.71, 1.35, 2.02, 2.91)), (540139, (.99, 2.16, 3.26))):
    for a in l: pon('clava', nivel(corte(s, a, a + .26, hp=70, fb=.08), -16), 64)
for s, a, b in ((577455, .12, 1.4), (596484, .54, 1.5), (803551, .72, 1.0)): pon('cae', nivel(corte(s, a, b, fb=.2), -20))
# ---- pasos ----
P = {'concreto': (521590, (.10, .69, 1.26, 1.81, 2.39, 3.01), .2, -24), 'tierra': (521588, (.10, .86, 1.56, 2.23), .32, -25), 'pasto': (521587, (.10, .80, 1.49, 2.27, 3.05, 3.79), .28, -27), 'madera': (533044, (3.24, 6.82, 7.73, 8.61, 9.59, 10.54), .42, -23), 'metal': (698697, (0, 1.51, 3.01, 4.53, 6.03, 7.48), .45, -23)}
for n, (s, l, d, db) in P.items():
    for a in l: x = corte(s, a, a + d, hp=60, fb=.1); pon('p_' + n, nivel(suma((x, 1, 0), (corte(834029, 1.62 + (a % 1) * .1, 1.75), .9, 0)) if n == 'metal' else x, db), 64)
pon('salto', nivel(suma((corte(521590, .10, .3), 1, 0), (corte(521590, .69, .9, k=.85), .9, .03)), -20), 64)
# ---- fuego, explosiones, impactos ----
for s, b in ((235968, 4.2), (609587, 3.2)): x = corte(s, 0, b, m=False, fb=1.4); pon('explosion', nivel(suma((x / np.abs(x).max(), 1, 0), (est(golpe(80, 28, .28)), .75, 0)), -5.6), 112)
pon('lejana', nivel(corte(149966, .01, 3, fb=1.2), -18)); pon('mecha', nivel(corte(45650, 1, 3.2, ini=False, fa=.05, fb=.2), -25), 64)
for s, a, b in ((392975, 0, .4), (148840, 0, .3), (148840, .43, 1.6)): pon('rebote', nivel(corte(s, a, b, hp=500, fb=.15), -22), 64)
for k in (1, .8, 1.25): x = rng.standard_normal(int(.22 * SR)) * np.exp(-t(.22) * 34); pon('muro', nivel(suma((filtro(x, 300, 5200), 1, 0), (golpe(240, 90, .02), .4, 0), (filtro(rng.standard_normal(int(.35 * SR)) * (rng.random(int(.35 * SR)) > .994) * np.exp(-t(.35) * 9), 1500), 1.6, .04)), -23), 64)
for s, a in ((164472, .07), (66780, .01)): pon('astilla', nivel(corte(s, a, a + .25, k=1.3, hp=250, fb=.08), -23), 64)
for a in (.10, .24): pon('lamina', nivel(corte(379977, 0, .3, k=1.5 + a, hp=700, fb=.1), -22), 64)
def lazo(s, a, b, x=.8, db=-24, m=False, hp=0, lp=0, cola=.25): # lazo sin costura; deja cola repetida a cada lado
    y = crudo(ruta(s))[int(a * SR):int(b * SR)]; y = mono(y) if m else y; y = filtro(y, hp, lp) if hp or lp else y; n = int(x * SR); r = np.linspace(0, np.pi / 2, n); r = r if y.ndim == 1 else r[:, None]; c = y[:-n].copy(); c[:n] = y[:n] * np.sin(r) + y[-n:] * np.cos(r); q = int(cola * SR); z = np.concatenate([c[-q:], c, c[:q]]); return nivel(z, db), len(c) / SR
LZ = {}
def lz(n, *a, k=96, **o): x, d = lazo(*a, **o); LZ[n] = [.25, round(.25 + d, 5)]; pon(n, x, k)
lz('l_lanza', 490166, 3, 8.5, db=-15); pon('lanzaIni', nivel(corte(260555, .05, 1.2, fb=.4), -16)); pon('lanzaFin', nivel(corte(490166, 11.6, 13.4, ini=False, fa=.02, fb=1), -19))
lz('l_fuego', 813328, 4, 16, db=-24, m=True, k=72); lz('l_fuego2', 564621, 0, 11, db=-24, m=True, k=72); lz('l_vapor', 365071, 1, 7, db=-27, m=True, k=72); lz('l_fabrica', 272265, 1, 14, x=1.5, db=-23); lz('l_maquina', 271096, .2, 6.5, db=-22, m=True, k=72); lz('l_zumbido', 398274, .2, 3.1, x=.5, db=-20, m=True, k=72)
lz('l_viento', 638434, 0, 20.5, x=2, db=-25); lz('l_nave', 591664, 0, 23.8, x=2, db=-25); lz('l_grillos', 637083, 20, 42, x=2, db=-34, k=80); lz('l_horda', 669845, 2, 28, x=2, db=-27, m=True, lp=2600, k=72); lz('l_dron', 397091, 6, 34, x=3, db=-26, k=72)
# ---- máquinas ----
for s, a, b in ((90143, 0, .9), (234782, .04, 1.4), (457294, .01, 2.4)): pon('vapor', nivel(corte(s, a, b, fb=.4, hp=150), -20))
pon('switch', nivel(suma((corte(131599, .24, 1.0, k=.85, fb=.2), 1, 0), (golpe(95, 40, .12), .35, 0)), -10), 88); pon('breaker', nivel(corte(404049, 0, .3), -18)); pon('valvula', nivel(corte(104367, .3, 2.1, k=.9, fa=.02, fb=.2), -20))
for s, a, b in ((396240, .12, 1.2), (160421, 0, 1.4), (396240, 1.55, 2.6)): pon('chispazo', nivel(corte(s, a, b, fb=.25), -19))
pon('silbato', nivel(suma((corte(71778, .07, 3.1, k=.8, fb=.8), 1, 0), (corte(71778, .07, 3.1, k=.6, fb=.8), .55, .02)), -15), 88)
pon('portonLento', nivel(suma((corte(410560, 0, 2.9, fb=.7), 1, 0), (corte(54269, .37, 2.6, fb=.5), .5, .15)), -14), 88); pon('derrumbe', nivel(suma((corte(241601, .01, 1.95, fb=.3), 1, 0), (corte(596484, .54, 1.5), .9, .55), (corte(66772, .04, .9), .8, .95), (corte(577455, .12, 1.4), .8, 1.3)), -13), 88)
x = crudo(ruta(271096))[int(.2 * SR):int(5.2 * SR)]; pon('molienda', nivel(bordes(suma((mono(x), 1, 0), *[(corte(164472, .07, .6, k=.8 + .1 * (i % 4)), .8, .35 + i * .36) for i in range(8)], (corte(104367, .3, 3.2, k=.62), .5, .4), (golpe(60, 34, .5), .6, 0)), .15, 1.2), -14), 88)
# ---- dinero, tragos ----
pon('compra', nivel(corte(209578, .09, 1.5, fb=.3), -19)); pon('moneda', nivel(corte(17502, .27, 1.2, fb=.4), -24), 64); x = t(.22); pon('no', nivel(bordes(np.sign(np.sin(2 * np.pi * 116 * x)) * .3 * np.exp(-x * 11) + golpe(170, 80, .06)[:len(x)] * .8, .002, .05), -21), 64)
pon('destapa', nivel(corte(400923, .01, 1.0, fb=.3), -19)); pon('trago', nivel(corte(320139, 1.5, 2.3, fb=.15), -20)); pon('trago', nivel(corte(194808, 1.85, 3.78, fb=.3), -20)); pon('vidrio', nivel(corte(212698, .5, 1.2, fb=.2), -20)); pon('vidrio', nivel(corte(233605, .42, .95, fb=.15), -20))
pon('corazon', nivel(corte(22416, 0, .78, fb=.1), -14), 64); pon('campana', nivel(corte(569356, 0, 5, k=.8, fb=2), -17), 72)
for s, a, b in ((128307, 0, 13), (267550, 4.7, 14), (347562, .6, 12)): pon('trueno', nivel(corte(s, a, b, m=False, lp=1500, fa=.03, fb=3), -21), 64)
pon('rondaFin', nivel(corte(725225, 0, 4.2, m=False, fb=1.2), -17), 88); pon('susto', nivel(corte(814048, 0, 7.5, m=False, fb=3), -13), 88); pon('jefeLlega', nivel(corte(840810, .3, 7, m=False, fb=2.5), -13), 88); pon('final', nivel(corte(460042, 0, 5, m=False, fb=2), -14), 88)
# ---- cajita de música: vals propio en la menor ----
def lengua(f, d, v=1): x = t(d); return v * sum(a * np.sin(2 * np.pi * f * r * x + r) * np.exp(-x * q) for r, a, q in ((1, 1, 2.6), (2.01, .22, 5), (3.98, .12, 8), (6.2, .16, 16), (9.7, .07, 30))) * np.minimum(1, x * 2500)
MI = lambda n: 440 * 2 ** ((n - 69) / 12)
VALS = [(0, 76), (1, 81), (2, 80), (3, 81), (5, 84), (6, 83), (7, 80), (8, 76), (9, 77), (10, 75), (11, 76), (12, 72), (13, 74), (14, 77), (15, 76), (17, 72), (18, 71), (19, 68), (20, 71), (21, 69)]; BAJO = [(0, 57), (3, 60), (6, 56), (9, 53), (12, 50), (15, 57), (18, 52), (21, 45)]
def caja(neg, oct=0, ruido=.012, desafina=0): dur = 22 * neg + 2.5; o = np.zeros(int(dur * SR)); r2 = np.random.default_rng(3); [o.__setitem__(slice(int(p * SR), int(p * SR) + len(l)), o[int(p * SR):int(p * SR) + len(l)] + l) for p, l in [(b * neg + r2.uniform(0, .012), lengua(MI(n + 12 + oct) * (1 + r2.uniform(-desafina, desafina)), 2.2, .8)) for b, n in VALS] + [(b * neg, lengua(MI(n + 12 + oct), 2.2, .5)) for b, n in BAJO]]; return bordes(o + filtro(r2.standard_normal(len(o)), 2000, 7000) * ruido * .2, .002, 1.2)
pon('cajita', nivel(caja(.165), -20), 80); x = caja(.44, -5, .02, .006); d = mono(crudo(ruta(397091)))[int(10 * SR):int(10 * SR) + len(x)]; pon('cajaLenta', nivel(suma((x, 1, 0), (d / np.abs(d).max(), .7, 0)), -20), 80)
# premio y avisos
x = t(1.6); pon('premio', nivel(bordes(suma(*[(lengua(MI(n), 1.4, .8), 1, i * .07) for i, n in enumerate((76, 80, 83, 88))]), .002, .4), -19), 72); pon('mejora', nivel(suma((corte(569356, 0, 2.6, k=1.5, fb=1.2), 1, 0), *[(lengua(MI(n), 1.6, .3), 1, .1 + i * .09) for i, n in enumerate((69, 76, 81, 84, 88))]), -17), 80)
pon('bono', nivel(suma(*[(lengua(MI(n), 1.5, .6), 1, i * .055) for i, n in enumerate((64, 71, 76, 80, 83, 88))]), -17), 72)
# ---- caja misteriosa: su tonada va aparte, en public/snd/musica/caja.mp3 ----
pon('cajaAbre', nivel(suma((corte(573654, .12, 1.7, fb=.4), 1, 0), (corte(377552, .22, .9, k=.7, fb=.25), .55, .06), (corte(815493, .05, .4, fb=.1), .45, 0)), -16)); pon('cajaCierra', nivel(suma((corte(732683, .17, 1.2, k=.84, fb=.3), 1, 0), (golpe(120, 46, .1), .42, 0), (corte(815493, .1, .4, fb=.1), .3, .07)), -12))
for a, b in ((.02, .3), (.27, .6), (.55, .95)): pon('cajaTiembla', nivel(suma((corte(146805, a, b, k=.9, fb=.1), 1, 0), (golpe(150, 70, .04), .3, 0)), -17), 64)
pon('cajaCae', nivel(suma((corte(732683, .17, 1.2, k=.6, fb=.4), 1, 0), (corte(573654, .45, 1.5, k=.7, fb=.4), .7, .05), (golpe(78, 28, .26), .85, 0), (corte(146805, .02, 1.1, k=.7, fb=.4), .5, .16)), -9), 88)
x = np.zeros(int(4.2 * SR)); co = tono(mono(crudo(ruta(126543)))[int(2.9 * SR):int(5.2 * SR)], .82)[::-1]; pl = mono(crudo(f'{SRC}/vsco/VCSL/Idiophones/Struck Idiophones/Suspended Cymbal 1/susCymb1_cresc_4s.wav'))[int(.87 * SR):int(5 * SR)]; k = np.minimum(1, t(2.7) / 2.7) ** 1.6; co = co[-len(k):] * k[-len(co):] / np.abs(co).max(); pl = pl / np.abs(pl).max() * bordes(np.ones(len(pl)), .3, 1.2)
pon('cajaVa', nivel(bordes(suma((x, 1, 0), (co, .55, 2.7 - len(co) / SR), (pl, .5, 0), (soplo(1.5, (260, 700, 2600, 6000)), .16, 1.55), (golpe(130, 26, .5), .95, 2.7), (corte(149966, .01, 1.4, k=.8, fb=.6), .5, 2.72)), .05, .5), -12), 80)
pon('osoRie', nivel(corte(350554, 0, 4.6, k=1.04, fb=.7), -14), 88)
# ---- reparar ventanas: la tabla sube con un soplo y se clava de un golpe seco, con martillo y peso ----
for i, (s, a, b) in enumerate(((66772, .04, .34), (536777, .04, .3), (723974, .05, .4))): pon('tablaFlota', nivel(bordes(suma((corte(s, a, b, k=1.25, hp=220, fb=.12), .5, 0), (soplo(.46, (300, 900 + i * 160, 2300 + i * 300), .9), .4, 0)), .03, .1), -20), 64)
for (s, a, b), (h, q) in zip(((164472, .07, .6), (66780, .01, .55), (66772, .04, .9), (569694, 1.0, 1.5)), ((337816, .71), (540139, .99), (337816, 2.02), (540139, 2.16))): pon('tablaGolpe', nivel(suma((corte(s, a, b, hp=50, k=.92, fb=.14), 1, 0), (corte(h, q, q + .26, hp=70, fb=.08), .8, .004), (golpe(150, 56, .07), .75, 0)), -11), 80)
# ---- barrida: el golpe al caer y luego la ropa y la suela raspando, cada vez menos ----
def raspa(s, a, dur=.8, k=1, hp=90, q=1.25): x = corte(s, a, a + dur * k + .02, ini=False, k=k, hp=hp, fa=.01, fb=.1); return x / np.abs(x).max() * np.linspace(1, 0, len(x)) ** q
for a, b, k in ((.1, .06, 1), (.95, .3, .93), (1.8, .5, 1.07)):
    ropa, caer = raspa(334219, b, .5, k, 200), (golpe(118, 50, .05), .5, 0); pon('barridaPiso', nivel(suma((raspa(488508, 0, .82, k), 1, 0), (raspa(481863, a, .78, k * 1.04, 120), .75, 0), (ropa, .4, .01), caer), -16), 72)
    pon('barridaTierra', nivel(suma((raspa(504383, .16, .76, k, q=.9), 1, 0), (raspa(467301, .3 + a * .7, .8, k * .96, 300), .6, 0), (ropa, .35, .01), caer), -17), 72)
# ---- armas míticas ----
def nor(x): return x / (np.abs(x).max() + 1e-9)
def gota(dur, f0, f1, q): x = t(dur); f = f1 + (f0 - f1) * np.exp(-x * q); m = np.sin(2 * np.pi * np.cumsum(f * 1.503) / SR) * 2.4 * np.exp(-x * q * .8); return np.sin(2 * np.pi * np.cumsum(f) / SR + m) * np.exp(-x * 4.5 / dur) * np.minimum(1, x * 1500) # nota que cae de aguda a grave
# El Cocuyo: gota de luz con un aleteo detrás. Al pegar revienta, y lo que mata se deshace en campanitas y zumbido
for k, a in ((1, 1.30), (1.06, 1.42), (.95, 1.22)): pon('d_cocuyo', nivel(bordes(suma((gota(.42, 1750 * k, 170 * k, 13), .75, 0), (gota(.3, 3300 * k, 420 * k, 17), .28, .004), (nor(corte(519414, 0, .5, k=k, hp=120, fb=.2)), .6, 0), (golpe(150, 55, .05), .75, 0), (nor(corte(466795, a, a + .42, ini=False, k=1.25, hp=160, fa=.03, fb=.25)), .3, .06)), .0008, .16), -9.5), 104)
for k in (1, .91): pon('cocuyoPega', nivel(suma((nor(corte(752035, .09, .95, k=k, hp=110, fb=.3)), 1, 0), (nor(corte(880771, 0, .95, k=k, hp=300, fb=.4)), .6, .01), (nor(filtro(rng.standard_normal(int(.5 * SR)) * np.exp(-t(.5) * 15), 250, 5200)), .42, 0), (golpe(150 * k, 52, .07), .42, 0)), -9), 88)
for k, a in ((.72, 1.7), (.62, 2.0)): pon('cocuyoMuere', nivel(suma((nor(corte(879797, 0, 1.3, k=k, hp=200, fb=.6)), 1, 0), (nor(corte(443047, a, a + .95, ini=False, hp=150, fa=.08, fb=.5)), .5, .03)), -18), 72)
C = 'm_cocuyo_'; pon(C + 'mag-', nivel(suma((nor(corte(578640, .06, .32, fb=.06)), .8, 0), (nor(corte(792282, 1.3, 1.62, hp=250, fb=.08)), 1, .05)), -17), 80); pon(C + 'mag+', nivel(suma((nor(corte(792282, 3.35, 3.78, hp=200, fb=.1)), 1, 0), (nor(corte(592573, 0, 1, k=1.35, hp=200, fb=.25)), .32, .08)), -17), 80); pon(C + 'adelante', nivel(corte(435000, .03, .32, hp=200, fb=.12), -20), 80)
# La Centella: descarga de 280 mil voltios de un laboratorio, con el tronido abajo. Al brincar truena más corto
TR = ((.70, 1.1), (1.62, 1.85), (2.22, 2.55))
for i, (a, b) in enumerate(TR): pon('d_centella', nivel(bordes(suma((nor(corte(367454, 0, 1.3, k=1 + (i - 1) * .04, hp=60, fb=.5)), 1, 0), (nor(corte(403252, a, b, hp=200, fb=.1)), .55, .05), (nor(corte(881275, 0, .65, hp=150, fb=.3)), .6, .02), (golpe(130, 44, .14), .5, 0)), .0008, .4), -6.4), 112)
for (a, b), k in zip(TR, (1, 1.1, .94)): pon('centellaSalta', nivel(suma((nor(corte(403252, a, b, k=k, hp=140, fb=.1)), 1, 0), (nor(corte(853286, .2, .52, k=k, hp=140, fb=.12)), .6, .01), (golpe(140, 60, .03), .35, 0)), -13), 72)
C = 'm_bobina_'; X = lambda s, a, b, **o: nor(corte(s, a, b, hp=80, **o)); pon(C + 'tapa+', nivel(X(131599, .24, .75, k=1.25, fb=.1), -17), 80); pon(C + 'tapa-', nivel(suma((X(131599, .24, .9, fb=.2), 1, 0), (X(396240, 1.55, 1.95, fb=.12), .3, .05), (X(592573, 0, 1, k=.8, fb=.3), .28, .06)), -15), 80)
pon(C + 'mag-', nivel(X(815879, .03, .35, k=.8, fb=.06), -17), 72); pon(C + 'mag+', nivel(suma((X('oga/gun_reload_-_starninjas/gun_reload.2.ogg', .66, 1.26, k=.78, fb=.1), 1, 0), (golpe(120, 60, .05), .3, 0)), -15), 72); pon(C + 'cinta', nivel(X(396240, 1.55, 1.95, fb=.12), -21), 72)
for a, b in TR: pon(C + 'arco', nivel(X(403252, a, min(b, a + .16), k=1.35, fb=.05), -30), 64)
# El Norte: cañonazo de aire. Se bombea a mano y, cuando el cuerpo pega en la pared, truena
for i, (a, k) in enumerate(((0, 1), (.03, .93))): pon('d_norte', nivel(bordes(suma((nor(corte(753138, .1, .75, k=.8 * k, hp=150, fb=.25)), .8, 0), (nor(corte(131302, .28, .74, k=.75 * k, hp=150, fb=.2)), .7, .01), (nor(corte(523978, .05, 1.35, k=.95 * k, ini=False, hp=60, fb=.6)), .55, 0), (nor(corte(186950, a, .5, k=.7 * k, hp=70, fb=.2)), .9, 0), (golpe(120, 38, .2), .5, 0), (nor(soplo(1.5, (900, 1500, 700, 260))), .6, .06), (nor(corte(90143, 0, 1.2, k=.7, hp=200, fb=.6)), .35, .1)), .001, .6), -6), 112)
for s, a, b, k in ((82027, 0, .35, .9), (82027, 0, .35, .76), (504626, .08, .9, .85)): pon('estrella', nivel(suma((nor(corte(s, a, b, k=k, fb=.12)), 1, 0), (golpe(110 * k, 45, .06), .7, 0), (nor(corte(164472, .07, .5, k=.7, hp=60, fb=.15)), .35, .004)), -12), 72)
C = 'm_aire_'; pon(C + 'bomba-', nivel(suma((X(378359, .8, 1.3, fb=.12), 1, 0), (X(677662, .68, .95, k=.85, fb=.08), .45, 0)), -18), 72); pon(C + 'bomba+', nivel(suma((X(445136, 6.85, 7.4, k=1.15, fb=.15), 1, 0), (X(677662, .97, 1.32, k=.85, fb=.1), .5, .02)), -17), 72)
pon(C + 'lleno', nivel(suma((X(185515, 0, .32, fb=.1), 1, 0), (lengua(MI(88), .7, .5), .4, .02)), -21), 72)
# Sale una mítica de la caja
pon('mitica', nivel(suma((nor(corte(844398, 0, 2.6, hp=120, fb=1)), 1, 0), (nor(corte(118934, .6, 2.3, ini=False, hp=70, fa=.05, fb=.8)), .3, 0), (golpe(110, 48, .22), .22, .02)), -14), 88)
# ---- exporta: un solo archivo binario con índice ----
os.makedirs(TMP, exist_ok=True); L = []
for n, l in S.items():
    for i, (x, k) in enumerate(l): L.append((n, i, x, k))
def saca(a):
    n, i, x, k = a; st = x.ndim > 1; sr = 44100 if k > 72 else 32000; p = f"{TMP}/{n.replace('/', '_')}_{i}"; q = [FF, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2' if st else '1', '-i', '-', '-ar', str(sr), '-codec:a', 'libmp3lame', '-b:a', f'{k if st else int(k * .75)}k', p + '.mp3']; subprocess.run(q, input=x.astype(np.float32).tobytes(), check=True); return open(p + '.mp3', 'rb').read()
with ThreadPoolExecutor(8) as Q: D = list(Q.map(saca, L))
os.makedirs(OUT, exist_ok=True); I = {}; o = 0
with open(OUT + '/sonidos.bin', 'wb') as f:
    for (n, i, x, k), b in zip(L, D): f.write(b); I.setdefault(n, []).append([o, len(b)]); o += len(b)
json.dump({'s': I, 'lazos': LZ}, open(OUT + '/sonidos.json', 'w'), separators=(',', ':')); print(len(S), 'nombres,', len(L), 'sonidos,', round(o / 1e6, 2), 'MB'); print(sorted(((sum(b[1] for b in v) // 1000, k) for k, v in I.items()), reverse=True)[:14])
