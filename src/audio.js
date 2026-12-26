// Sonido: grabaciones libres (CC0) en un solo paquete, colocadas en el espacio, con eco según la sala y ambiente continuo. La música va aparte.
const R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// [volumen, distancia de referencia en metros (0 = en el oído), voces a la vez, variación de tono, envío al eco, binaural]
const T = {
  d_: [.95, 0, 5, .014, .42], d_mejora: [.5, 0, 3, .06, .5], m_: [.62, 0, 6, .03, .08], seco: [.6, 0, 2, .04, .04], clic: [.45, 0, 2, .05, 0], tela: [.55, 0, 2, .08, 0], casq: [.5, 1.1, 6, .13, .12], casqE: [.6, 1.1, 3, .06, .12],
  p_: [.4, 0, 4, .07, .1], pisada: [.34, 1.5, 7, .1, .1], salto: [.55, 0, 2, .05, .1], barridaPiso: [.62, 0, 1, .05, .16], barridaTierra: [.66, 0, 1, .05, .1], hueso: [.9, 0, 2, .06, .1], carne: [.55, 1.8, 5, .12, .1], visceras: [.9, 2, 4, .1, .2], caeCuerpo: [.65, 2.4, 4, .08, .25], cuchillo: [.9, 0, 2, .06, .08], aire: [.7, 1.4, 4, .12, .06],
  gemido: [.62, 2.6, 5, .09, .34, 1], grito: [.62, 3, 3, .07, .42, 1], ataque: [.66, 2, 4, .08, .22, 1], muerte: [.66, 2.4, 4, .08, .3, 1], jefe: [1, 6.5, 2, .03, .55, 1], jefeAtaca: [1, 4, 2, .04, .35, 1], comen: [.8, 2, 2, .05, .1],
  tabla: [.95, 2.6, 5, .08, .34], clava: [.95, 1.5, 3, .06, .26], tablaFlota: [.8, 1.6, 2, .07, .16], tablaGolpe: [1.1, 2.2, 3, .06, .34], cae: [.6, 2, 4, .1, .2], explosion: [1.1, 8, 4, .06, .75], lejana: [.7, 0, 2, .08, .5], mecha: [.7, 1.2, 4, .05, 0], rebote: [.55, 2.4, 3, .16, .4], muro: [.55, 1.8, 5, .15, .16], astilla: [.6, 1.8, 5, .15, .16], lamina: [.6, 1.8, 5, .15, .3],
  lanzaIni: [.8, 0, 2, .04, .2], lanzaFin: [.8, 0, 2, .04, .2], vapor: [.6, 2.4, 3, .1, .2], switch: [1, 3, 1, 0, .5], breaker: [.9, 2.4, 2, .05, .3], valvula: [1, 2.4, 2, .04, .3], chispazo: [.7, 2.4, 4, .1, .3], silbato: [.62, 0, 1, .01, .8], portonLento: [1, 3.4, 2, .03, .4], derrumbe: [1, 3.4, 2, .04, .35], molienda: [1, 3.4, 1, 0, .4],
  cocuyoPega: [1, 5, 4, .05, .5], cocuyoMuere: [.85, 2.4, 4, .08, .35], centellaSalta: [.9, 3, 6, .08, .35], estrella: [1, 3.2, 4, .07, .35], mitica: [.9, 3.4, 1, 0, .4],
  compra: [.6, 0, 2, .02, .05], moneda: [.3, 0, 3, .07, 0], no: [.7, 0, 1, 0, 0], destapa: [.8, 0, 1, .03, .05], trago: [.8, 0, 2, .04, .03], vidrio: [.7, 2, 2, .06, .2], corazon: [1, 0, 1, 0, 0], campana: [.5, 0, 2, .01, .6], trueno: [.95, 0, 2, .1, 0], rondaFin: [.6, 0, 1, 0, .2], susto: [.55, 0, 1, .04, .2], jefeLlega: [.7, 0, 1, 0, .3], final: [.75, 0, 1, 0, .2],
  cajita: [.9, 2.6, 1, 0, .3], cajaLenta: [.6, 0, 1, 0, .25], premio: [.8, 2.6, 2, 0, .3], mejora: [.8, 2.6, 2, 0, .3], bono: [.62, 0, 2, 0, .15],
  caja: [1.5, 3.4, 1, 0, .22], cajaAbre: [.9, 2.2, 2, .02, .25], cajaCierra: [1, 2.6, 2, .03, .35], cajaTiembla: [.8, 2.4, 3, .1, .25], cajaVa: [1, 4.5, 1, 0, .5], cajaCae: [1.1, 4.5, 1, .02, .5], osoRie: [1, 4, 1, .02, .55], turnoIni: [.95, 0, 1, 0, 0], turnoFin: [.9, 0, 1, 0, 0], fin: [1, 0, 1, 0, 0],
}, OTRO = [.7, 2, 4, .05, .15];
// Un archivo por momento en public/snd/musica: se puede cambiar cualquiera por otro con el mismo nombre. Si falta, suena uno del paquete
const MUSICA = { caja: 'tonada-caja', turnoIni: 'turno-inicia', turnoFin: 'turno-termina', fin: 'fin' }, RESERVA = { caja: 'cajita', turnoIni: 'silbato', turnoFin: 'rondaFin', fin: 'final' };
// Salas: mezcla de ecos [cuarto, nave, campo], cuánto entra de afuera y piso
export const ECOS = { cuarto: [.55, .05, .06, .45], alto: [.3, .06, .34, .85], nave: [.08, .62, .08, .22], patio: [.1, .3, .3, .5], campo: [0, .05, .6, 1] };
// Respuesta de una sala: rebotes sueltos y cola difusa que pierde agudos
function impulso(c, d, { pre = .01, luz = .5, dif = 1, ecos = [] }) {
  const sr = c.sampleRate, n = d * sr | 0, b = c.createBuffer(2, n, sr); for (let k = 0; k < 2; k++) { const x = b.getChannelData(k); let y = 0, z = 0; for (let i = pre * sr | 0; i < n; i++) { const t = i / sr; y += (Math.random() * 2 - 1 - y) * (luz * Math.exp(-t * 3.4 / d) + .035); z += (y - z) * .018; x[i] = (y - z) * Math.exp(-6.9 * t / d) * dif; }
    for (const [t, g] of ecos) { const i0 = t * (k ? 1.013 : .989) * sr | 0; let q = 0; for (let i = 0; i < .03 * sr && i0 + i < n; i++) { q += (Math.random() * 2 - 1 - q) * .34; x[i0 + i] += q * g * Math.exp(-i / sr * 150); } } } return b;
}
export class Sound {
  constructor() { this.ctx = null; this.vol = .8; this.B = {}; this.J = null; this.voces = []; this.ult = {}; this.ear = { x: 0, y: 1.6, z: 0, yaw: 0, pitch: 0 }; this.lz = {}; this.oido = 1; this.tapado = 0; this.eco = 'cuarto'; this.hrtf = true; this.piso = () => 'concreto'; this.muro = null; this.relT = 40; }
  // Descarga y decodifica sin esperar a que el usuario haga clic
  async carga(aviso) {
    const [J, bin] = await Promise.all([fetch('./snd/sonidos.json').then(r => r.json()), fetch('./snd/sonidos.bin').then(r => r.arrayBuffer())]); this.J = J; aviso?.(.4); const cx = {}, dec = sr => cx[sr] ||= new OfflineAudioContext(1, 1, sr), Q = []; for (const n in J.s) { this.B[n] = []; J.s[n].forEach((b, i) => Q.push([n, i, b])); } let k = 0; const tot = Q.length;
    const uno = async () => { for (let q; (q = Q.pop());) { const [n, i, [o, l]] = q, sr = n[1] === '_' && 'dm'.includes(n[0]) ? 44100 : /^(l_(viento|nave|dron|horda)|trueno)/.test(n) ? 22050 : 32000; try { const b = await dec(sr).decodeAudioData(bin.slice(o, o + l)); b.ini = this.arranque(b, n); this.B[n][i] = b; } catch { this.B[n][i] = null; } if (++k % 20 === 0) aviso?.(.4 + .6 * k / tot); } }; await Promise.all([...Array.from({ length: 12 }, uno), this.musica()]); for (const n in this.B) this.B[n] = this.B[n].filter(Boolean); aviso?.(1);
  }
  // Con npm run dev, la caja usa tu snd/musica/caja.mp3 mientras exista (propia = oír la publicada). El juego publicado nunca lo busca
  musica(l = Object.keys(MUSICA)) { return Promise.all(l.map(async n => { for (const a of import.meta.env.DEV && n === 'caja' && !this.propia ? ['caja', MUSICA.caja] : [MUSICA[n]]) try { const r = await fetch(`./snd/musica/${a}.mp3`); if (!r.ok) continue; const b = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await r.arrayBuffer()); b.ini = Math.max(0, this.arranque(b, n) - .1); b.archivo = a; this.B[n] = [b]; return; } catch {} })); }
  // El MP3 agrega silencio al inicio: se salta para que el disparo suene en el mismo cuadro
  arranque(b, n) { if (n[0] === 'l' && n[1] === '_') return 0; const x = b.getChannelData(0); let p = 0; for (let i = 0; i < x.length; i += 3) p = Math.max(p, Math.abs(x[i])); const u = p * .03; for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > u) return Math.max(0, i / b.sampleRate - .0015); return 0; }
  start() { if (this.ctx) { this.ctx.resume(); return; } let c; try { c = new AudioContext({ latencyHint: 'interactive' }); } catch { return; } this.grafo(c); if (this.sig) this.ambiente(this.sig); c.resume?.(); }
  grafo(c) {
    this.ctx = c; const G = v => { const g = c.createGain(); g.gain.value = v; return g; }; this.master = G(this.vol); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.Q.value = .4; const comp = c.createDynamicsCompressor(); comp.threshold.value = -15; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .19; const tope = c.createDynamicsCompressor(); tope.threshold.value = -2; tope.knee.value = 0; tope.ratio.value = 20; tope.attack.value = .001; tope.release.value = .06;
    this.fx = G(1); this.amb = G(.62); this.mus = G(1); this.send = G(1); this.fx.connect(this.lp); this.amb.connect(this.lp); this.lp.connect(comp); this.mus.connect(comp); comp.connect(tope).connect(this.master).connect(c.destination);
    this.ec = [[.9, { pre: .006, luz: .5, ecos: [[.011, .9], [.019, .7], [.031, .5], [.044, .4]] }], [2.7, { pre: .02, luz: .36, ecos: [[.029, .8], [.047, .7], [.073, .55], [.112, .4], [.165, .28]] }], [2.3, { pre: .06, luz: .2, dif: .22, ecos: [[.14, .9], [.235, .6], [.37, .42], [.56, .26], [.82, .15]] }]].map(([d, o]) => { const k = c.createConvolver(), g = G(0); k.buffer = impulso(c, d, o); this.send.connect(k).connect(g).connect(this.lp); return g; }); this.sala(this.eco, true);
  }
  setVol(v) { this.vol = v; this.master?.gain.setTargetAtTime(v, this.ctx.currentTime, .02); }
  duck(on) { if (!this.ctx) return; on ? this.ctx.suspend() : this.ctx.resume(); }
  sala(k, ya) { this.eco = k; if (!this.ctx) return; const e = ECOS[k] || ECOS.cuarto, t = this.ctx.currentTime; this.ec.forEach((g, i) => ya ? g.gain.value = e[i] : g.gain.setTargetAtTime(e[i], t, .35)); this.fuera = e[3]; }
  // ---- una voz ----
  play(n, at, o = {}) {
    const c = this.ctx; if (!c || c.state === 'suspended') return null; if (!this.B[n]?.length && RESERVA[n]) n = RESERVA[n]; let K = T[n]; if (n === 'pisada') n = 'p_' + this.piso(at); K ||= T[n.slice(0, 2)] || OTRO; const rd = K[1] || o.de || 0; /* de: distancia para los ruidos de primera persona cuando los hace otro jugador */ const l = this.B[n]; if (!l?.length) return null; const e = this.ear, now = c.currentTime, d = at && rd ? Math.hypot(at.x - e.x, (at.y ?? 0) + (o.alto ?? 1) - e.y, at.z - e.z) : 0; if (d > 46) return null;
    let m = 0, viejo = null; for (const v of this.voces) if (v.K === K) { m++; if (!viejo || v.t < viejo.t) viejo = v; } if (m >= K[2]) this.calla(viejo); let i = Math.random() * l.length | 0; if (l.length > 1 && i === this.ult[n]) i = (i + 1) % l.length; this.ult[n] = i; const b = l[i], s = c.createBufferSource(), g = c.createGain(), w = K[4] * (o.eco ?? 1); s.buffer = b; s.playbackRate.value = (o.tono || 1) * (1 + R(-K[3], K[3])); const vol = K[0] * (o.v ?? 1), v = { n, K, s, g, t: now, at: null }; g.gain.value = vol; s.connect(g);
    if (at && rd) { const p = c.createPanner(), f = c.createBiquadFilter(), tp = this.muro ? this.muro(at) : 0; p.panningModel = K[5] && this.hrtf ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = rd * (o.ref || 1); p.rolloffFactor = 1.15; p.maxDistance = 90; f.type = 'lowpass'; f.Q.value = .3; f.frequency.value = (15500 * Math.exp(-d / 34) + 500) * (1 - tp * .87); if (tp) g.gain.value *= 1 - tp * .35; v.p = p; v.at = at; v.alto = o.alto ?? (at.state ? 1.5 : .2); this.pone(v); g.connect(f).connect(p).connect(this.fx); if (w) { const q = c.createGain(); q.gain.value = w / (1 + d * .07); f.connect(q).connect(this.send); } }
    else { g.connect(o.mus ? this.mus : this.fx); if (w) { const q = c.createGain(); q.gain.value = w; g.connect(q).connect(this.send); } }
    s.onended = () => { const k = this.voces.indexOf(v); if (k >= 0) this.voces.splice(k, 1); g.disconnect(); }; s.start(now + (o.dly || 0), b.ini); this.voces.push(v); return v;
  }
  pone(v) { const p = v.p, a = v.at, x = a.x, y = (a.y || 0) + v.alto, z = a.z; if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); }
  calla(v, t = .015) { if (!v || v.fin) return; v.fin = 1; const n = this.ctx.currentTime; v.g.gain.cancelScheduledValues(n); v.g.gain.setTargetAtTime(0, n, t); try { v.s.stop(n + t * 6); } catch {} v.K = null; }
  // Mecanismo de un arma: si su clase no tiene el ruido, usa el de rifle
  arma(cls, ev) { const B = this.B, n = ['m_' + cls + '_' + ev, 'm_rifle_' + ev, ev].find(k => B[k]?.length); if (n) this.play(n); }
  // ---- continuos ----
  lazo(k, n, o = {}) {
    const c = this.ctx, b = this.B[n]?.[0], L = this.J?.lazos[n]; if (!c || !b || !L) return; this.quita(k, .05); const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = L[0]; s.loopEnd = L[1]; s.playbackRate.value = o.tono || 1; g.gain.value = 0; s.connect(g); const u = o.bus || this.amb; if (o.en) for (const a of o.en) { const p = c.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = o.ref || 2; p.rolloffFactor = o.cae || 1.5; if (p.positionX) { p.positionX.value = a.x; p.positionY.value = a.y || 1; p.positionZ.value = a.z; } else p.setPosition(a.x, a.y || 1, a.z); g.connect(p); p.connect(u); } else if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; g.connect(f).connect(u); this.lz[k + '|f'] = f; } else g.connect(u);
    s.start(0, R(L[0], L[1])); this.lz[k] = { s, g, v: -1 }; this.nivel(k, o.v ?? 1, o.sube ?? 1.2);
  }
  nivel(k, v, t = .4) { const l = this.lz[k]; if (!l || Math.abs(l.v - v) < .004) return; l.v = v; l.g.gain.setTargetAtTime(v, this.ctx.currentTime, t / 3); }
  quita(k, t = .5) { const l = this.lz[k]; if (!l) return; delete this.lz[k]; const n = this.ctx.currentTime; l.g.gain.setTargetAtTime(0, n, t / 3); l.s.stop(n + t * 1.6); }
  // Ambiente de un mapa: {id, fuegos:[{x,y,z}], maquinas:[…], vapor:[…]}
  ambiente(o) {
    this.sig = o; if (!this.ctx) return; for (const k of Object.keys(this.lz)) if (!k.includes('|')) this.quita(k, .8); if (!o) return; const ing = o.id === 'ingenio'; this.lazo('viento', 'l_viento', { v: .3 }); this.lazo('grillos', 'l_grillos', { v: .2 }); if (ing) this.lazo('nave', 'l_nave', { v: .5 }); this.lazo('horda', 'l_horda', { v: 0 }); this.lazo('dron', 'l_dron', { v: .12 });
    const f = o.fuegos || []; if (f.length) { this.lazo('fuego', 'l_fuego', { v: .8, en: f.filter((_, i) => i % 2 === 0), ref: 1.1 }); if (f.length > 1) this.lazo('fuego2', 'l_fuego2', { v: .8, en: f.filter((_, i) => i % 2), ref: 1.1 }); } if (o.maquinas?.length) this.maq = o; if (o.enc) this.corriente(true);
  }
  // Al encender la caldera el ingenio despierta
  corriente(ya) { const o = this.sig; if (!o || !this.ctx) return; o.enc = true; const t = ya ? .5 : 5; this.lazo('fabrica', 'l_fabrica', { v: .34, sube: t }); if (o.maquinas) { this.lazo('maquina', 'l_maquina', { v: .9, en: o.maquinas, ref: 2.6, sube: t }); } if (o.zumbido) this.lazo('zumbido', 'l_zumbido', { v: .6, en: o.zumbido, ref: 1.3, sube: t }); }
  // Golpe en los oídos por una explosión cercana
  aturde(k) { this.tapado = Math.max(this.tapado, k); }
  // ---- por cuadro ----
  update(dt, e) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const a = this.ear, l = c.listener; Object.assign(a, e); const cp = Math.cos(a.pitch || 0), fx = -Math.sin(a.yaw) * cp, fy = Math.sin(a.pitch || 0), fz = -Math.cos(a.yaw) * cp; if (l.positionX) { l.positionX.value = a.x; l.positionY.value = a.y; l.positionZ.value = a.z; l.forwardX.value = fx; l.forwardY.value = fy; l.forwardZ.value = fz; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; } else { l.setPosition(a.x, a.y, a.z); l.setOrientation(fx, fy, fz, 0, 1, 0); }
    for (const v of this.voces) if (v.at && v.at.state && v.K) this.pone(v); this.tapado = Math.max(0, this.tapado - dt * .55); const f = 20000 * Math.pow(.028, clamp(this.tapado)) * Math.pow(.16, 1 - clamp(this.oido)); if (Math.abs(f - (this.lf || 0)) > 30) { this.lf = f; this.lp.frequency.setTargetAtTime(f, c.currentTime, .06); }
    const q = this.fuera ?? .4; this.nivel('viento', .12 + q * .38, 1.4); this.nivel('grillos', q > .7 ? .36 : q * .18, 1.4); this.nivel('nave', this.eco === 'nave' ? .55 : .16, 1.4); this.nivel('horda', (e.horda || 0) * (.3 + q * .3), 3); this.nivel('dron', .1 + (e.tension || 0) * .34, 4);
  }
}
