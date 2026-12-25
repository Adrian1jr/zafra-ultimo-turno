// Control de Xbox: el navegador lo lee directo (Gamepad API), sin instalar nada. En cada cuadro se revisan botones y palancas y se convierten en lo mismo que hacen el teclado y el ratón.
// Sirve cualquiera que el navegador reconozca con el acomodo estándar: Xbox One con Bluetooth, Series X y S, Elite 2 y también los de PlayStation.
import { rayBoxes } from './nav.js';
const $ = id => document.getElementById(id), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), giro = a => Math.atan2(Math.sin(a), Math.cos(a));
// Número de cada botón en el acomodo estándar, su nombre y lo que hace en la partida
const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, VISTA = 8, MENU = 9, L3 = 10, R3 = 11, ARRIBA = 12, ABAJO = 13, IZQ = 14, DER = 15;
const NOMBRE = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Vista', 'Menú ☰', 'Clic palanca izq.', 'Clic palanca der.', 'Cruceta arriba', 'Cruceta abajo', 'Cruceta izq.', 'Cruceta der.', 'Xbox', 'Compartir'];
const HACE = ['saltar', 'deslizarte (corriendo)', 'recargar. Si lo mantienes: comprar, abrir, reparar', 'cambiar arma', 'dinamita', 'dinamita', 'apuntar', 'disparar', '', 'pausa y ajustes', 'correr', 'cuchillo', 'linterna'];
const LISTA = [['Palanca izq.', 'moverte'], ['Clic palanca izq.', 'correr'], ['Palanca der.', 'mirar'], ['RT', 'disparar'], ['LT', 'apuntar'], ['A', 'saltar'], ['X', 'recargar'], ['Mantén X', 'comprar, abrir, reparar'], ['Y', 'cambiar arma'], ['B', 'deslizarte (corriendo)'], ['Clic palanca der.', 'cuchillo'], ['RB o LB', 'dinamita'], ['Cruceta arriba', 'linterna'], ['Menú ☰', 'pausa y ajustes']];
// Pantallas: dónde buscar los botones, cuál queda marcado al entrar (también lo presiona ☰) y cuál es «regresar» (B)
const PANT = { menu: ['s-menu', '#b-play'], pause: ['s-pause', '#b-resume', '#b-resume'], over: ['s-over', '#b-again'], dev: ['s-dev', '.va', '.va'] };
// Palanca con zona muerta redonda: no se mueve sola y conserva la dirección. m = qué tan empujada va, de 0 a 1
const QUIETA = { x: 0, y: 0, m: 0 }, palanca = (x = 0, y = 0, muerta = .15) => { const l = Math.hypot(x, y), m = clamp((l - muerta) / (.96 - muerta)); return m ? { x: x / l * m, y: y / l * m, m } : QUIETA; };
export class Mando {
  // o = lo que resuelve el resto del juego: pausa(), salta(), dice(texto, segundos), suena() y conecta()
  constructor(G, o) {
    Object.assign(this, { G, o, gp: null, activo: false, antes: [], sens: 1, invierte: false, conAyuda: true, conVibra: true, jugando: false, corre: false, mira: false, tX: null, toque: false, rapido: 0, iman: null, ult: null, pant: '', cambio: 0, entra: false, espera: false, rep: null, vT: 0, vK: 0, fuera: false, vela: false, wl: null, dev: null }); G.alTemblar = k => this.vibra(k);
    // Manda lo último que se usó: con teclado o ratón, los letreros regresan a sus teclas
    const otro = () => this.usa(false); addEventListener('pointerdown', otro, true); addEventListener('keydown', otro, true); addEventListener('mousemove', e => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 3 && (G.state !== 'play' || document.pointerLockElement)) otro(); });
    this.lista(LISTA); this.pinta();
  }
  // ---- conexión ----
  usa(si) { if (si === this.activo) return; this.activo = si; document.body.toggleAttribute('data-mando', si); this.G.hud.mando = si; }
  get nombre() { return (this.gp?.id || '').replace(/^[0-9a-f]{3,4}-[0-9a-f]{3,4}-/i, '').replace(/\s*\(.*/, '').replace(/ Extended Gamepad$/, '') || 'sin nombre'; }
  // El que se está usando. Si hay varios, gana el último al que le presionaste algo. Hay teclados que se anuncian como controles: esos no cuentan
  elige() {
    let L; try { L = [...(navigator.getGamepads?.() || [])].filter(g => g?.connected && (g.mapping === 'standard' || /xbox|controller|gamepad|045e/i.test(g.id))); } catch { return null; } if (L.length < 2) return L[0] || null;
    const bien = g => g.mapping === 'standard', usado = g => g.buttons.some(b => b.pressed), a = L.find(g => g.index === this.gp?.index), otro = L.find(g => g !== a && bien(g) && (usado(g) || !a || !bien(a))); return otro && !(a && bien(a) && usado(a)) ? otro : a || L[0];
  }
  llega(usado) {
    const bien = this.gp.mapping === 'standard', e = this.G.state; this.pinta(); if (bien) { this.o.conecta(); if (usado && document.hasFocus()) { this.usa(true); this.o.suena(); } }
    this.o.dice(!bien ? 'Este navegador no reconoce los botones de tu control. Abre el juego en Chrome.' : e === 'menu' ? 'Control conectado. Muévete con la cruceta y elige con A.' : e === 'pause' ? 'Control conectado. Presiona A para seguir.' : 'Control conectado', bien ? 2.6 : 8);
  }
  pierde() { if (this.activo && this.G.state === 'play') this.o.pausa(); this.suelta(); this.gp = null; this.antes = []; this.velar(false); this.usa(false); this.pinta(); this.o.dice('Se desconectó el control. Enciéndelo y presiona un botón, o sigue con teclado y ratón.', 5); }
  // ---- cada cuadro ----
  lee(t, dt) {
    const G = this.G, g = this.elige(); G.eje.x = G.eje.y = 0; G.eje.corre = false; if (!g) { if (this.gp) this.pierde(); return; }
    // El primer botón sólo presenta el control: el navegador no lo enseña hasta que presionas uno
    const nuevo = g.index !== this.gp?.index, v0 = this.antes, P = g.buttons.map((b, i) => i === LT || i === RT ? b.value > (v0[i] ? .2 : .35) : b.pressed), v = nuevo ? P : v0; this.gp = g; this.antes = P; if (nuevo) this.llega(P.some(Boolean)); if (g.mapping !== 'standard') return;
    const baja = i => P[i] && !v[i], sube = i => !P[i] && v[i], alguno = P.some((p, i) => p && !v[i]);
    // Sólo hace caso si el juego está al frente: así no responde mientras usas el control en otra ventana
    if (!document.hasFocus()) { if (alguno) { this.fuera = true; this.o.dice('Haz clic en el juego para usar tu control'); } return; } if (this.fuera) { this.fuera = false; this.o.dice(''); }
    let iz = palanca(g.axes[0], g.axes[1], .16), de = palanca(g.axes[2], g.axes[3], .13); const estaba = this.activo; if (alguno) this.o.suena(); if (alguno || iz.m > .3 || de.m > .3) this.usa(true); else if (!estaba) iz = de = QUIETA; // una palanca floja no estorba a quien juega con teclado
    const u = document.body.dataset.ui; if (u !== this.pant) { this.pant = u; this.cambio = t; this.entra = this.espera = true; } this.velar(this.activo && G.state === 'play');
    if (G.state === 'play') this.juega(P, baja, sube, iz, de, dt); else { if (this.jugando) this.suelta(); if (this.activo) this.menus(P, baja, iz, de, t, dt, estaba); }
  }
  suelta() { const m = this.G.mouse; m.gx = m.gy = 0; if (this.mira) m.r = false; Object.assign(this, { jugando: false, corre: false, mira: false, tX: null, toque: false, rapido: 0, iman: null, ult: null }); if (this.G.state === 'pause') this.calla(); }
  // ---- en la partida ----
  juega(P, baja, sube, iz, de, dt) {
    const G = this.G, m = G.mouse, k = G.keys, p = G.player, w = G.st, ads = G.arms.ads, usable = G.target?.act; this.jugando = true;
    // Correr dura mientras empujes hacia adelante y no apuntes, dispares ni te canses
    if (P[L3]) this.corre = true; if (iz.y > -.45 || P[LT] || P[RT] || p.tired || p.down) this.corre = false; G.eje.x = iz.x; G.eje.y = iz.y; G.eje.corre = this.corre;
    if (baja(RT)) { m.l = true; m.held = false; } if (sube(RT)) m.l = false; if (P[LT]) m.r = this.mira = true; else if (this.mira) m.r = this.mira = false; if (baja(LT) && this.conAyuda && !p.down) { const c = this.blanco(.2, .2, 26); this.iman = c && { z: c.z, t: .22 }; }
    // Mirar: fino al centro, rápido en la orilla y todavía más si la dejas hasta el tope. Al apuntar se vuelve más lento
    let f = w.scope && ads > .8 ? w.scope / 74 * .85 : 1 - ads * .45; const c = this.conAyuda && !p.down && (de.m || iz.m) ? this.blanco(.012, .012, 30) : null;
    // Ayuda para apuntar, como en consola: la mira se frena sobre un zombie y lo acompaña un poco si se mueve
    if (c) { f *= .55 + .45 * c.s; const g = this.ult?.z === c.z ? giro(c.r - this.ult.r) : 0; if (Math.abs(g) < .1) m.gx -= g * .4 * (1 - c.s); } this.ult = c;
    this.rapido = de.m > .97 ? Math.min(1, this.rapido + dt / .4) : 0; const e = de.m ** .6 * this.sens * f * dt; m.gx += de.x * e * (3.3 + 1.6 * this.rapido * (1 - ads)); m.gy += de.y * e * 2.1 * (this.invierte ? -1 : 1);
    // Al presionar LT la mira se acomoda sola en el pecho del zombie que ya tenías casi en la mira
    const i = this.iman; if (i) { i.t -= dt; if (i.t <= 0 || !P[LT] || i.z.state === 'muere' || de.m > .6) this.iman = null; else { const n = this.hacia(i.z), q = 1 - Math.exp(-dt * 20); m.gx -= n.ex * q; m.gy -= n.ey * q; } }
    if (baja(A)) k.Space = true; if (sube(A)) k.Space = false; if (baja(B)) G.key('KeyC'); if (baja(R3)) G.key('KeyV'); if (baja(Y)) G.key('KeyQ'); if (baja(LB) || baja(RB)) G.key('KeyG'); if (baja(ARRIBA)) G.key('KeyL');
    // X: un toque recarga. Si lo mantienes frente a algo, lo compra, lo abre o lo repara
    if (baja(X)) { this.tX = 0; this.toque = !!usable; if (!usable) G.key('KeyR'); } if (P[X] && this.tX !== null) { this.tX += dt; if (this.tX > .2 && usable) { k.KeyF = true; this.toque = false; } } if (sube(X)) { if (this.toque) G.key('KeyR'); this.tX = null; this.toque = k.KeyF = false; }
    if (baja(MENU)) this.o.pausa(); else if (baja(VISTA)) this.dev?.();
  }
  // Cuánto falta girar para apuntarle al pecho a un zombie
  hacia(z) { const p = this.G.player, C = this.G.tiro.retro, o = this.G.cam.position, e = z.c.b[3].matrixWorld.elements, x = e[12] - o.x, y = e[13] - o.y, q = e[14] - o.z, h = Math.hypot(x, q), r = Math.atan2(-x, -q); return { z, r, d: Math.hypot(h, y), ex: giro(r - p.yaw - C.y), ey: Math.atan2(y, h) - p.pitch - C.x, v: { x, y, z: q } }; }
  // El zombie más cercano a la mira, dentro de un cono y sin pared de por medio. s va de 0 al centro a 1 en la orilla
  blanco(cx, cy, lejos) {
    const G = this.G, L = []; for (const z of G.horde.list) { if (z.state === 'muere' || z.state === 'sale') continue; const c = this.hacia(z); if (c.d > lejos || c.d < .4) continue; c.s = Math.hypot(c.ex / (cx + .3 / c.d), c.ey / (cy + .55 / c.d)); if (c.s < 1) L.push(c); } L.sort((a, b) => a.s - b.s);
    for (const c of L.slice(0, 3)) if (rayBoxes(G.cam.position, { x: c.v.x / c.d, y: c.v.y / c.d, z: c.v.z / c.d }, c.d, G.world.colliders) > c.d - .3) return c; return null;
  }
  // ---- vibración: la misma sacudida de la cámara, en las manos. Una fuerte no se corta por una leve ----
  vibra(k) { const t = performance.now(); k = clamp(k); if (!this.gp || !this.activo || !this.conVibra || k < .02 || (t < this.vT && k < this.vK * .8)) return; const f = k ** .6, d = 90 + k * 320; this.vT = t + d; this.vK = k; this.motor(d, f, .2 + f * .8); }
  motor(duration, strongMagnitude, weakMagnitude) { try { this.gp.vibrationActuator?.playEffect?.('dual-rumble', { startDelay: 0, duration, strongMagnitude, weakMagnitude })?.catch?.(() => {}); } catch {} }
  calla() { if (!this.vT) return; this.vT = 0; try { this.gp?.vibrationActuator?.reset?.()?.catch?.(() => {}); } catch {} }
  // Con puro control la computadora cree que no hay nadie: se pide que la pantalla no se apague
  async velar(si) { if (si === this.vela) return; this.vela = si; try { if (!si) { const w = this.wl; this.wl = null; await w?.release(); return; } const w = await navigator.wakeLock?.request('screen'); if (this.vela && !this.wl) this.wl = w; else await w?.release(); } catch {} }
  // ---- menús: cruceta o palanca izquierda para moverte, A elige, B regresa ----
  menus(P, baja, iz, de, t, dt, estaba) {
    const u = this.pant; if (u === 'fin') { if (baja(A) || baja(B) || baja(X) || baja(MENU)) this.o.salta(); return; }
    const D = document.querySelector('dialog[open]'), q = PANT[u], S = D || (q && $(q[0])); if (!S) return; if (de.m) S.scrollTop += de.y * 1100 * dt;
    if (D) { const d = P[ABAJO] || iz.y > .5 ? 1 : P[ARRIBA] || iz.y < -.5 ? -1 : 0, n = P.findIndex((_, i) => baja(i)), prueba = D.id === 'ayuda'; if (d) S.scrollTop += d * 800 * dt; if (prueba && n >= 0) $('m-prueba').textContent = `Presionaste ${NOMBRE[n] || 'un botón'}${HACE[n] ? ': ' + HACE[n] : ''}`; if (baja(B) || baja(MENU) || (baja(A) && !prueba)) D.close(); return; }
    if (this.entra || !S.contains(document.activeElement)) { this.entra = false; this.enfoca(S, q[1]); }
    const lado = Math.abs(iz.x) > Math.abs(iz.y), dy = P[ABAJO] || (!lado && iz.y > .55) ? 1 : P[ARRIBA] || (!lado && iz.y < -.55) ? -1 : 0, dx = dy ? 0 : P[DER] || (lado && iz.x > .55) ? 1 : P[IZQ] || (lado && iz.x < -.55) ? -1 : 0, d = dx + dy * 2; if (!d) { this.rep = null; this.espera = false; }
    // Al cambiar de pantalla espera un momento, y la palanca tiene que regresar al centro: así lo que ya venías apretando no elige ni mueve nada
    if (!estaba) this.espera = true; if (!estaba || t - this.cambio < (u === 'over' ? 900 : 250)) return; const e = document.activeElement, campo = /^(INPUT|SELECT)$/.test(e.tagName);
    if (baja(A)) { if (campo) { const L = this.opciones(S); L[L.indexOf(e) + 1]?.focus(); } else e.click(); return; } if (baja(B) && q[2]) { S.querySelector(q[2])?.click(); return; } if (baja(MENU)) { S.querySelector(q[1])?.click(); return; } if (baja(VISTA) && this.dev) { this.dev(); return; }
    if (!d || this.espera) return; if (this.rep?.d === d) { if ((this.rep.t -= dt) > 0) return; this.rep.t = campo && dx ? .05 : .13; } else this.rep = { d, t: .4 }; if (campo && dx) this.ajusta(e, dx); else this.mueve(S, e, dx, dy);
  }
  opciones(S) { return [...S.querySelectorAll('button, input, select')].filter(e => !e.disabled && e.getClientRects().length); }
  enfoca(S, sel) { let e = S.querySelector(sel); if (!e || e.disabled) e = this.opciones(S)[0]; e?.focus({ preventScroll: !!e.closest('header') }); }
  // Pasa al botón más cercano en esa dirección; si no hay, arriba y abajo siguen el orden de la pantalla
  mueve(S, e, dx, dy) {
    const L = this.opciones(S), i = L.indexOf(e), r = e.getBoundingClientRect(); let b = null, bd = Infinity; for (const o of L) { if (o === e) continue; const q = o.getBoundingClientRect(), hueco = dy ? dy > 0 ? q.top - r.bottom : r.top - q.bottom : dx > 0 ? q.left - r.right : r.left - q.right, comun = dy ? Math.min(q.right, r.right) - Math.max(q.left, r.left) : Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top); if (hueco < -3 || comun <= 0) continue; const d = hueco * 4 + .1 * (dy ? Math.abs(q.left + q.right - r.left - r.right) : Math.abs(q.top + q.bottom - r.top - r.bottom)); if (d < bd) { bd = d; b = o; } }
    (b || (dy ? L[i + dy] : null))?.focus();
  }
  // Izquierda y derecha cambian barras y listas
  ajusta(e, s) {
    if (e.tagName === 'SELECT') { const n = clamp(e.selectedIndex + s, 0, e.options.length - 1); if (n === e.selectedIndex) return; e.selectedIndex = n; }
    else { const a = e.value, paso = +e.step || 1, n = e.type === 'range' ? Math.max(1, Math.round((e.max - e.min) / paso / 25)) : 1; e.value = String(clamp(+a + s * n * paso, +e.min, +e.max)); if (e.value === a) return; }
    for (const n of ['input', 'change']) e.dispatchEvent(new Event(n, { bubbles: true }));
  }
  // ---- letreros ----
  lista(l) { for (const c of document.querySelectorAll('[data-botones]')) for (const [t, que] of l) { const p = document.createElement('p'), k = document.createElement('kbd'); for (const s of t.split(/\b([ABXY])\b/)) if (/^[ABXY]$/.test(s)) { const b = document.createElement('kbd'); b.className = 'bt'; b.dataset.b = b.textContent = s; k.append(b); } else if (s) k.append(s); p.append(k, que); c.append(p); } }
  pinta() {
    const g = this.gp, bien = g?.mapping === 'standard'; document.body.toggleAttribute('data-pad', bien); $('m-prueba').textContent = bien ? 'Presiona los botones para probarlos. B cierra esta ventana.' : '';
    $('m-estado').textContent = !navigator.getGamepads ? 'Este navegador no puede leer controles. Abre el juego en Chrome.' : !g ? 'Todavía no veo ningún control. Si ya lo conectaste a tu computadora, presiona cualquiera de sus botones.' : bien ? `Listo, ya puedes jugar con tu control: ${this.nombre}.` : 'Veo tu control, pero este navegador no reconoce sus botones. Abre el juego en Chrome.';
    $('b-mando').textContent = bien ? 'Control listo' : 'Control de Xbox'; $('b-mando2').textContent = bien ? 'Control conectado: ver botones' : 'Control de Xbox: cómo conectarlo';
  }
  ayuda() { this.pinta(); $('ayuda').showModal(); }
  // Para el menú de desarrollo
  texto() { const g = this.gp, f = v => (v || 0).toFixed(2); if (!g) return 'Control: ninguno. Presiona uno de sus botones'; const n = g.buttons.map((b, i) => b.value > .05 ? (NOMBRE[i] || `botón ${i}`) + (i === LT || i === RT ? ' ' + f(b.value) : '') : '').filter(Boolean); return `Control: ${this.nombre}, ${g.buttons.length} botones, acomodo ${g.mapping === 'standard' ? 'estándar' : 'desconocido'}\nPalanca izq. ${f(g.axes[0])}, ${f(g.axes[1])}. Palanca der. ${f(g.axes[2])}, ${f(g.axes[3])}\nPresionados: ${n.join(', ') || 'ninguno'}`; }
  prueba() { if (!this.gp) return 'No hay control conectado. Presiona uno de sus botones'; if (!this.gp.vibrationActuator?.playEffect) return 'Este navegador no puede hacer vibrar tu control'; this.motor(700, 1, 1); return 'Vibrando'; }
}
