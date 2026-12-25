// Retroceso y peso de las armas, con el reparto que usa Call of Duty. Cada tiro da dos golpes por separado:
//   a la cámara, que es a dónde miras: en ráfaga sube y se va de lado, y cuando sueltas el gatillo regresa sola;
//   al arma en las manos: brinca, se tuerce y se asienta con resortes. Al apuntar, la bala va a donde marca la mira, aunque no sea el centro de la pantalla.
// El arma además pesa: se queda atrás cuando giras, se ladea cuando caminas de lado, respira, y al subirla a la mira llega con vuelo.
// Aquí sólo hay cuentas, sin three.js. La tabla va en grados y milímetros; el código, en radianes y metros.
const RAD = Math.PI / 180, PASO = 1 / 240, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mez = (a, b, k) => a + (b - a) * k, R = (a, b) => a + Math.random() * (b - a);
// Perillas del menú de dev: 1 es lo normal. veloz y larga son de la barrida
export const AJUSTE = { camara: 1, arma: 1, mira: 1, veloz: 1, larga: 1 };
// CÁMARA   c: por tiro [sube°, lados°]. v: rapidez con que regresa. q: parte que se queda arriba si no la bajas tú.
//          s: dibujo de la ráfaga hacia los lados [sesgo (+ derecha), vaivén, tiros por vuelta]. b: tiros suaves al empezar: por eso convienen las ráfagas cortas
// ARMA     g: por tiro [sube°, lados°, giro°, atrás mm]. h: cuánto más brinca en la cadera. r: resorte [rapidez, freno]. m: peso en las manos. p: sobre qué gira, medido desde la muñeca [arriba, atrás] en metros
const LARGA = [.02, .24];
export const RETRO = {
  pistolB:     { c: [.95, .3], v: 8.5, q: .1, g: [1.3, .8, 2.4, 5], h: .5, r: [21, .5], m: .62, p: [0, 0] },
  revolver:    { c: [2.5, .6], v: 6.5, q: .1, g: [2.4, 1.2, 3.6, 8], h: .4, r: [16, .52], m: .8, p: [0, 0] },
  pistolHeavy: { c: [2.3, .75], v: 6.8, q: .1, g: [2.2, 1.3, 3.2, 8], h: .4, r: [17, .5], m: .82, p: [0, 0] },
  smgB:        { c: [.42, .26], v: 7.5, q: .12, s: [.15, .7, 9], b: 3, g: [.6, .44, 1.4, 6], h: 1.3, r: [25, .48], m: .75, p: LARGA },
  persuader:   { c: [.48, .28], v: 7, q: .12, s: [.25, .6, 10], b: 3, g: [.66, .46, 1.5, 7], h: 1.3, r: [23, .48], m: .95, p: LARGA },
  shotgunB:    { c: [3.1, .7], v: 5.5, q: .1, g: [1.3, .7, 2, 12], h: .8, r: [14, .55], m: 1, p: LARGA },
  sawnoff:     { c: [4, 1.1], v: 5.5, q: .12, g: [2, 1.1, 3, 14], h: .6, r: [14, .5], m: .85, p: [0, .08] },
  sniperC:     { c: [3, .5], v: 5, q: .06, g: [1.3, .5, 1.8, 14], h: 1, r: [14, .55], m: 1, p: LARGA },
  rifleA:      { c: [1.35, .4], v: 7, q: .1, g: [.75, .42, 1.5, 8], h: 1.2, r: [19, .5], m: 1.05, p: LARGA },
  rifleB:      { c: [.9, .3], v: 8, q: .1, g: [.6, .38, 1.2, 7], h: 1.3, r: [21, .5], m: .85, p: LARGA },
  ak74:        { c: [.64, .36], v: 6.2, q: .14, s: [.45, .75, 11], b: 2, g: [.72, .48, 1.8, 8], h: 1.3, r: [21, .46], m: 1, p: LARGA },
  carbine:     { c: [.46, .24], v: 7.4, q: .12, s: [-.15, .6, 13], b: 3, g: [.56, .38, 1.2, 6], h: 1.3, r: [24, .5], m: .85, p: LARGA },
  lmgC:        { c: [.5, .4], v: 5, q: .14, s: [.1, 1, 8], g: [.66, .56, 1.7, 7], h: 1.3, r: [19, .44], m: 1.45, p: LARGA },
  sniperBolt:  { c: [4, .7], v: 4.8, q: .06, g: [1.5, .6, 1.8, 16], h: 1, r: [12, .55], m: 1.2, p: LARGA },
  cal50:       { c: [4.4, 1], v: 4.8, q: .08, g: [1.9, .9, 2.2, 18], h: 1, r: [12, .5], m: 1.5, p: LARGA },
  flamer:      { c: [.05, .06], v: 6, q: 0, g: [.07, .1, .35, 1.2], h: .6, r: [24, .5], m: 1.3, p: LARGA },
  cocuyo:      { c: [1.1, .35], v: 7.5, q: .1, g: [2.2, .9, 2.6, 9], h: .5, r: [17, .5], m: .85, p: [0, 0] },
  centella:    { c: [2.6, .9], v: 5, q: .08, g: [1.4, .9, 2.4, 16], h: .9, r: [12, .5], m: 1.5, p: LARGA },
  norte:       { c: [4.6, 1], v: 4.6, q: .08, g: [1.4, .8, 2.2, 9], h: .6, r: [12, .52], m: 1.25, p: LARGA },
};
// Resorte con peso. Avanza en pasos cortos para sentirse igual a 30 que a 144 cuadros por segundo
class Resorte {
  constructor(w, z) { this.pon(w, z); this.quieto(); }
  pon(w, z) { if (z !== this.z) { const q = Math.sqrt(1 - z * z); this.tope = Math.exp(-z / q * Math.atan(q / z)); } this.w = w; this.z = z; }
  quieto() { this.x = this.v = this.meta = 0; }
  // Empujón que lo lleva hasta n y lo deja volver solo
  pega(n) { this.v += n * this.w / this.tope; }
  paso(h) { this.v += ((this.meta - this.x) * this.w * this.w - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; }
}
const avanza = (L, dt) => { for (let n = Math.ceil(dt / PASO), h = dt / n; n > 0; n--) for (const r of L) r.paso(h); };
// ---- a dónde miras ----
// x: grados hacia arriba, y: hacia la izquierda, giro: ladeo de la vista. Se suman a la dirección del jugador
export class Camara {
  constructor() { this.L = [this.gS = new Resorte(14.5, .72), this.gL = new Resorte(14.5, .72), this.gG = new Resorte(13, .5)]; this.reset(); }
  reset() { for (const r of this.L) r.quieto(); Object.assign(this, { K: RETRO.pistolB, sube: 0, lado: 0, mS: 0, mL: 0, n: 0, t: 9, aguanta: 0 }); }
  get x() { return this.sube + this.gS.x; }
  get y() { return this.lado + this.gL.x; }
  get giro() { return this.gG.x; }
  // Sacudida suelta, sin subir la mira: un golpe recibido o el cuchillo
  golpe(s, l = 0) { this.gS.v += s; this.gL.v += l; }
  // Un tiro. cad: segundos entre balas. Devuelve qué lugar ocupa en la ráfaga
  tiro(id, ads, auto, cad) {
    const K = this.K = RETRO[id], s = K.s; if (this.t > Math.max(.3, cad * 2.2)) this.n = 0; const n = this.n++, f = (n < (K.b || 0) ? .62 : 1) * mez(.75, 1, ads) * AJUSTE.camara, l = s ? s[0] + s[1] * Math.sin(n / s[2] * Math.PI * 2) + R(-.5, .5) : R(-.8, 1);
    this.mS += K.c[0] * RAD * f * R(.9, 1.1); this.mL -= K.c[1] * RAD * f * l; this.gG.pega(K.c[0] * RAD * f * R(.18, .32) * (Math.random() < .5 ? -1 : 1)); this.t = 0; this.aguanta = auto ? cad * 1.7 : 0; return n;
  }
  // Tu movimiento en contra primero se come el retroceso: si lo vas bajando, la mira no se hunde cuando dejas de tirar. d: lo que quieres girar; devuelve lo que falta girar
  frenaS(d) { const m = this.mS; if (d * m >= 0) return d; const c = Math.min(Math.abs(d), Math.abs(m)) * Math.sign(m); this.mS -= c; this.sube -= c; return d + c; }
  frenaL(d) { const m = this.mL; if (d * m >= 0) return d; const c = Math.min(Math.abs(d), Math.abs(m)) * Math.sign(m); this.mL -= c; this.lado -= c; return d + c; }
  update(dt, p) {
    // Mientras sigues tirando regresa despacio, y por eso se acumula. Al soltar vuelve casi toda; una parte (q) ya se quedó en tu puntería
    this.t += dt; const K = this.K, k = 1 - Math.exp(-dt * K.v * (this.t < this.aguanta ? .3 : 1)), s = this.mS * k, l = this.mL * k, e = 1 - Math.exp(-dt / .028); this.mS -= s; this.mL -= l; p.pitch = clamp(p.pitch + s * K.q, -1.5, 1.5); p.yaw += l * K.q; this.sube -= s * K.q; this.lado -= l * K.q; this.sube += (this.mS - this.sube) * e; this.lado += (this.mL - this.lado) * e; avanza(this.L, dt);
  }
}
// ---- el arma en las manos ----
// Lo que se suma a su postura: hs y hl giran sobre la muñeca o el hombro; es y el, sobre el ojo; g la ladea; x, y, z la recorren
export class Manos {
  constructor() {
    this.kS = new Resorte(20, .5); this.kL = new Resorte(20, .5); this.kG = new Resorte(20, .5); this.kZ = new Resorte(20, .5); // patada
    this.iS = new Resorte(14, .58); this.iL = new Resorte(14, .58); this.pL = new Resorte(9, .6); this.pF = new Resorte(8, .8); // peso al girar y al caminar
    this.aS = new Resorte(15, .45); this.aY = new Resorte(14, .5); this.arco = new Resorte(17, .5); this.ba = new Resorte(13, .7); // brincos, subida a la mira y barrida
    this.L = [this.kS, this.kL, this.kG, this.kZ, this.iS, this.iL, this.pL, this.pF, this.aS, this.aY, this.arco, this.ba]; Object.assign(this, { K: RETRO.pistolB, vx: 0, vy: 0, fase: 0, paso: 0, t: 0, a0: 0, suelo: true, cae: 0, vuelo: 0, hs: 0, hl: 0, es: 0, el: 0, g: 0, x: 0, y: 0, z: 0, bx: 0, by: 0 });
  }
  pon(id) { const K = this.K = RETRO[id] || RETRO.pistolB; for (const r of [this.kS, this.kL, this.kG, this.kZ]) { r.pon(...K.r); r.quieto(); } }
  // Un tiro. a: qué tanto apuntas (0 a 1). n: lugar de la bala en la ráfaga
  tiro(a, n = 0) { const K = this.K, g = K.g, h = 1 - a, f = AJUSTE.arma * (n < (K.b || 0) ? .65 : 1), e = RAD * f * (1 + h * K.h); this.kS.pega(g[0] * e * R(.85, 1.15)); this.kL.pega(g[1] * e * R(-1, 1)); this.kG.pega(g[2] * e * R(.5, 1) * (Math.random() < .5 ? -1 : 1)); this.kZ.pega(g[3] * .001 * f * (1 + h * .8)); }
  // s: gx, gy giro de la vista en radianes por segundo (+ derecha, + abajo). lado, fr: metros por segundo. vel: para los pasos. cansa: 0 a 1
  update(dt, s, a) {
    const h = 1 - a, j = mez(1, AJUSTE.mira, a), m = this.K.m, f = 1 - Math.exp(-dt / .03), t = this.t += dt; this.vx += (s.gx - this.vx) * f; this.vy += (s.gy - this.vy) * f; // el ratón llega a brincos: se empareja
    // Al girar se queda atrás, con un tope suave, y al frenar se pasa tantito antes de asentarse
    const tope = mez(.08, .023, a) * j, tau = mez(.024, .0135, a) * (.5 + .5 * m) * j, atras = (v, q) => q > 0 ? q * Math.tanh(v * tau / q) : 0, w = mez(11, 17, a) / Math.sqrt(m); this.iL.pon(w, .5); this.iS.pon(w, .5); this.iL.meta = atras(this.vx, tope); this.iS.meta = atras(this.vy, tope * .8); this.pL.meta = clamp(s.lado / 4.4, -1.3, 1.3); this.pF.meta = clamp(s.fr / 6.4, -1, 1);
    // Subir a la mira: el arma se ladea en el camino y llega pasándose un poco
    this.arco.meta = 4 * a * h; if (a > .88 && this.a0 <= .88) { this.aS.pega(.008 * j); this.aY.pega(.0025 * j); } else if (a < .3 && this.a0 >= .3) this.aY.pega(-.007); this.a0 = a;
    // Saltos y caídas: al subir pesa, al bajar flota y al tocar piso se hunde
    const c = mez(1, .4, a); if (this.suelo && !s.suelo && s.vy > 0) this.aY.pega(-.012 * c); else if (!this.suelo && s.suelo) { const q = clamp(-this.cae * .0042, .004, .04) * c; this.aY.pega(-q); this.aS.pega(-q * 1.4); } if (!s.suelo) this.cae = s.vy; this.suelo = s.suelo; this.vuelo += ((s.suelo ? 0 : clamp(-s.vy * .008, -.03, .035)) - this.vuelo) * Math.min(1, dt * 10);
    if (s.barre && !this.ba.meta) this.aY.pega(-.03 * c); this.ba.meta = s.barre ? 1 : 0; avanza(this.L, dt);
    this.fase += s.vel * dt * (s.corre ? 1.32 : 1.72); this.paso += (clamp(s.vel / 4.2, 0, s.corre ? 1.5 : 1) * (s.suelo ? 1 : .15) - this.paso) * Math.min(1, dt * 8);
    const q = Math.cos(this.fase) * this.paso, b = this.ba.x, r = .0025 * (1 + 1.9 * s.cansa) * j, v = b * clamp(s.roza || 0), arco = this.arco.x, L = this.iL.x, S = this.iS.x, P = this.pL.x * j; this.bx = q * .011; this.by = -Math.abs(Math.sin(this.fase)) * .013 * this.paso;
    this.hs = this.kS.x; this.hl = this.kL.x; this.g = this.kG.x + arco * .11 + L * mez(1.2, .8, a) - P * mez(.06, .085, a) + q * mez(.017, .013 * j, a) + b * mez(.42, .1, a);
    this.es = S + this.aS.x + r * (Math.sin(t * 1.25) + .4 * Math.sin(t * 2.9 + 1)) + Math.sin(this.fase * 2) * this.paso * .0038 * a * j + b * .02 * h + v * Math.sin(t * 47) * .0024; this.el = L + r * 1.15 * (Math.sin(t * .78 + .7) + .3 * Math.sin(t * 2.1)) + q * .0052 * a * j + P * .009 * a;
    this.x = this.bx * mez(1, .16, a) - L * mez(.3, .14, a) - P * mez(.01, .0055, a) - b * .022 * h; this.y = this.by * mez(1, .16, a) + S * mez(.2, .1, a) + this.aY.x + this.vuelo * c - Math.abs(this.pF.x) * .006 * h - arco * .012 + b * .03 * h + v * Math.sin(t * 61 + 1) * .0012; this.z = this.kZ.x + this.pF.x * .01 * h + arco * .014;
  }
}
