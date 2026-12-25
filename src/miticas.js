// Las armas míticas al disparar y lo que les pasa a los zombies que las reciben.
//   El Cocuyo: bola de luz que vuela y revienta; lo que toca se deshace en cocuyos.
//   La Centella: rayo que entra en uno, lo sacude y brinca al que tenga más cerca.
//   El Norte: ventarrón en abanico que se lleva todo por delante.
import * as THREE from 'three'; import { rayBoxes, floorAt, pushOut } from './nav.js'; import { Arcos } from './arcos.js'; import { ENERGIA } from './mecanismos.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), v1 = V(), v2 = V(), v4 = V(), UP = V(0, 1, 0), BLANCO = new THREE.Color(1, 1, 1), c1 = new THREE.Color();
const VUELO = 42, HUESOS = [0, 2, 3, 5, 8, 9, 12, 13, 15, 16, 19, 20]; // metros por segundo de la bola; huesos de donde salen chispas, luces y humo
// Formas de morir que se resuelven aquí y no en zombies.js
export const RARAS = new Set(['cocuyo', 'centella', 'norte']);
export class Miticas {
  constructor(T) { this.T = T; this.G = T.G; this.reset(); }
  reset() { Object.assign(this, { bolas: [], cadenas: [], presas: [], zum: false }); if (this.ar) this.ar.L.length = 0; this.G.sound.quita?.('mano', .1); }
  // Los rayos se dibujan junto con las partículas del mapa
  monta(fx) { this.ar = new Arcos(60, true); fx.sp.add(this.ar.m); }
  pecho(z, out) { return out.setFromMatrixPosition(z.c.b[3].matrixWorld); }
  // ¿Hay camino libre de un punto a otro? hol: lo que puede faltar para llegar, porque el cuerpo tiene bulto
  ve(a, b, hol = .3) { const l = v4.copy(b).sub(a).length(); return l < hol + .05 || rayBoxes(a, v4.divideScalar(l), l - hol, this.G.world.colliders) >= l - hol; }
  dispara(w, cana) {
    const { G, T } = this, A = G.arms, s = G.slot, S = G.sound, ads = A.ads, c = ENERGIA[s.id][s.up ? 1 : 0], D = T.dir(w.spread * (ads > .6 ? .04 : 1 + G.moving * .6 + (G.player.suelo ? 0 : .8)), V()), b = A.boca(G.cam, V()); if (s.id !== 'norte') G.fx.destello(b.x, b.y, b.z, s.id === 'centella' ? 1.4 : .7, c); this[s.id](w, { o: G.cam.position.clone(), D, b, c, k: cana ? 1.25 : 1, up: s.up });
    A.dispara(s.mag === 0, T.retro.tiro(s.id, ads, false, T.cool)); S.play('d_' + s.id, null, { tono: s.up ? .94 : 1 }); if (s.up) S.play('d_mejora', null, { v: .7 }); T.rec = Math.min(7, T.rec + w.kick * .7); G.tiembla(Math.min(.5, w.kick * .09)); G.cam.fov *= 1 + w.kick * .008; if (!s.mag && s.res) T.autoR = .45;
  }
  // ---- El Cocuyo ----
  cocuyo(w, { o, D, b, c, k, up }) { const p = o.addScaledVector(D, .2), off = b.sub(p); off.addScaledVector(D, -off.dot(D)); this.bolas.push({ p, d: D, off, x: 0, c, dmg: w.dmg * k, r: w.mito.radio * (up ? 1.25 : 1), s: R(50) }); }
  // En qué punto del tramo toca la bola a un zombie, visto como un cilindro
  roza(z, p, d, max) { const h = d.x * d.x + d.z * d.z, r = z.brute ? .46 : .36, t = clamp(h > 1e-4 ? ((z.x - p.x) * d.x + (z.z - p.z) * d.z) / h : 0, 0, max), x = p.x + d.x * t - z.x, y = p.y + d.y * t - z.y, e = p.z + d.z * t - z.z, l = x * x + e * e; return l > r * r || y < -.1 || y > (z.gatea ? .6 : z.brute ? 2.15 : 1.8) ? Infinity : Math.max(0, t - Math.sqrt((r * r - l) / Math.max(h, .05))); }
  vuelan(dt) {
    const G = this.G, fx = G.fx, l = VUELO * dt; for (let i = this.bolas.length - 1; i >= 0; i--) {
      const B = this.bolas[i], q = {}, m = rayBoxes(B.p, B.d, l + .1, G.world.colliders, q), pared = m < l + .1; let t = pared ? Math.max(0, m - .1) : l, z = null; for (const e of G.horde.list) { if (e.state === 'muere') continue; const a = this.roza(e, B.p, B.d, t); if (a < t) { t = a; z = e; } }
      B.p.addScaledVector(B.d, t); B.x += t; if (z || pared) { this.bolas.splice(i, 1); this.revienta(B, z ? null : V(q.ax === 0 ? q.s : 0, q.ax === 1 ? q.s : 0, q.ax === 2 ? q.s : 0), z); continue; } if (B.x > 80) { this.bolas.splice(i, 1); continue; }
      // Sale de la boca del arma y en unos metros se empareja con la mira
      const p = v1.copy(B.p).addScaledVector(B.off, Math.exp(-B.x / 2.4)), la = .85 + .15 * Math.sin(G.time * 70 + B.s); fx.brillo(p, .95 * la, B.c, .55); fx.brillo(p, .34, B.c, 1.7); fx.brillo(p, .15, c1.copy(B.c).lerp(BLANCO, .65), 4.5, 39); v2.copy(B.d).multiplyScalar(VUELO); fx.brillo(p, .11, B.c, 2.6, 36, v2, .3); fx.luz(2, p.x, p.y, p.z, 6, .1, B.c, 9);
      for (let n = dt * 130 + Math.random(); n > 1; n--) { const a = R(l); this.luciernaga(p.x - B.d.x * a + R(-.05, .05), p.y - B.d.y * a + R(-.05, .05), p.z - B.d.z * a + R(-.05, .05), B.c, { vx: B.d.x * 5 + R(-.7, .7), vy: B.d.y * 5 + R(-.5, .8), vz: B.d.z * 5 + R(-.7, .7), dr: 4, d: R(.3, .9) }); }
    }
  }
  luciernaga(x, y, z, c, o) { const k = R(3, 6.5); this.G.fx.lu.pon({ x, y, z, s0: R(.024, .05), s1: .008, c: 33, R: c.r * k + .25, G: c.g * k + .25, B: c.b * k + .1, e: .05, g: -.35, ...o }); }
  // z: el zombie al que le pegó de lleno, si le pegó a uno. n: hacia dónde ve la pared, si pegó en una
  revienta(B, n, z) {
    const { G, T } = this, p = B.p, P = G.player; if (n) p.addScaledVector(n, .05); G.fx.estalla(p, n, B.c, B.r / 2.3); G.sound.play('cocuyoPega', p, { alto: 0 }); const d = Math.hypot(P.x - p.x, P.y + 1 - p.y, P.z - p.z); G.tiembla(.6 * clamp(1.1 - d / 9));
    for (const t of [...G.horde.list]) { if (t.state === 'muere') continue; const q = V(t.x, t.y + (t.gatea ? .3 : 1.05), t.z), e = t === z ? 0 : Math.hypot(q.x - p.x, (q.y - p.y) * .7, q.z - p.z); if (e > B.r || (e && !this.ve(p, q))) continue; T.golpea(t, B.dmg * (1 - e / B.r * .5), { kind: 'cocuyo', dx: e ? q.x - p.x : B.d.x, dz: e ? q.z - p.z : B.d.z, c: B.c }); }
    for (const t of G.world.drums) if (t.on && Math.hypot(t.x - p.x, t.y + .4 - p.y, t.z - p.z) < 1.3) T.tambo(t); if (d < 1.9 && this.ve(p, v1.set(P.x, P.y + 1, P.z))) G.hurt(36 * (1 - d / 2.3), null);
  }
  // ---- La Centella ----
  centella(w, { o, D, b, c, k, up }) {
    const G = this.G, M = w.mito, q = {}, t = rayBoxes(o, D, M.largo, G.world.colliders, q), K = { c, up, dmg: w.dmg * k, n: M.brincos + (up ? 4 : 0), salto: M.salto, H: new Set(), t: 0, de: b }; let z = G.horde.ray(o, D, t)[0]?.z, m = .12;
    if (!z) for (const e of G.horde.list) { if (e.state === 'muere') continue; const l = this.pecho(e, v1).distanceTo(o), a = v2.copy(v1).sub(o).angleTo(D) - .22 / l; if (l < M.largo && a < m && this.ve(o, v1)) { m = a; z = e; } } // no hay que ser exacto: el rayo busca al más cercano a la mira
    this.cadenas.push(K); if (z) { this.toca(z, K); return; }
    // Le pegó a la pared: si hay alguien cerca, de ahí brinca
    const p = o.clone().addScaledVector(D, t); for (let i = 0; i < 3; i++) this.ar.pon(b, p, { w: i ? .05 : .13, d: .26 + i * .08, amp: .07 + i * .05, c, k: i ? .9 : 1.7, ramas: i ? 1 : 4 }); G.fx.luz(1, p.x - D.x * .3, p.y - D.y * .3, p.z - D.z * .3, 14, .3, c, 13); K.de = p.addScaledVector(D, -.12); K.salto *= .7; K.t = .07; if (t >= M.largo) return; const n = V(q.ax === 0 ? q.s : 0, q.ax === 1 ? q.s : 0, q.ax === 2 ? q.s : 0); this.chispas(p, c, 26, { dir: n, v: 7, d: .8 }); G.fx.mancha(p, n, R(.5, .8), 'hollin', .01); G.fx.humo(p.x, p.y, p.z, 4, { vx: n.x, vy: .6, vz: n.z, s0: .1, s1: .8, d: 1.4, a: .35, fino: 1 }); G.sound.play('centellaSalta', p, { alto: 0 }); for (let i = 0; i < 3; i++) this.ar.pon(p, p.clone().add(v1.set(R(-1, 1), R(-1, 1), R(-1, 1)).addScaledVector(n, -v1.dot(n) + .05).setLength(R(.4, 1.2))), { w: .03, d: R(.12, .35), amp: .25, c });
  }
  chispas(p, c, n, o) { this.G.fx.chispas(p.x, p.y, p.z, n, { R: c.r * 7 + 1.5, G: c.g * 7 + 1.5, B: c.b * 7 + 1.5, ...o }); }
  // El rayo entra en un zombie y de ahí sale para el siguiente
  toca(z, K) {
    const { G, ar } = this, p = this.pecho(z, V()), de = K.de, dx = p.x - de.x, dz = p.z - de.z; for (let i = 0; i < 2; i++) ar.pon(de, p, { w: i ? .05 : .12, d: i ? .42 : .3, amp: i ? .19 : .1, c: K.c, k: i ? .9 : 1.6, ramas: i ? 1 : 3 }); G.fx.luz(1 + (K.n & 1), p.x, p.y + .2, p.z, 13, .26, K.c, 12); this.chispas(p, K.c, 9, { v: 4.5, d: .5 }); G.sound.play('centellaSalta', z, { tono: R(.92, 1.12) });
    K.H.add(z); K.n--; K.de = p; K.t = .085; if (z.elec) return; const br = z.brute; if (br) this.T.golpea(z, Math.max(K.dmg, z.hp0 * (K.up ? .36 : .24)), { kind: 'centella', dx, dz, c: K.c }); if (z.state === 'muere') return; z.elec = 1; this.presas.push({ z, t: br ? .9 : R(.5, .8), a: 0, dmg: br ? 0 : Math.max(K.dmg, z.hp0 * 1.05), dx, dz, c: K.c });
  }
  brincan(dt) {
    const G = this.G; for (let i = this.cadenas.length - 1; i >= 0; i--) { const K = this.cadenas[i]; if ((K.t -= dt) > 0) continue; let b = null, m = K.salto; if (K.n > 0) for (const z of G.horde.list) { if (z.state === 'muere' || K.H.has(z)) continue; const d = this.pecho(z, v1).distanceTo(K.de); if (d < m && this.ve(K.de, v1)) { m = d; b = z; } } if (b) this.toca(b, K); else this.cadenas.splice(i, 1); }
    // Los que tienen el rayo adentro: se sacuden, les corren chispas por el cuerpo y luego caen
    for (let i = this.presas.length - 1; i >= 0; i--) { const P = this.presas[i], z = P.z, e = z.c.un.uEne.value; if (z.state === 'muere') { this.presas.splice(i, 1); z.elec = 0; continue; } e.copy(P.c).multiplyScalar(R(.3, 1.5)); if ((P.a -= dt) <= 0) { P.a = R(.04, .09); this.arco(z, P.c); } if ((P.t -= dt) > 0) continue; this.presas.splice(i, 1); z.elec = 0; e.setScalar(0); if (P.dmg) this.T.golpea(z, P.dmg, { kind: 'centella', dx: P.dx, dz: P.dz, c: P.c }); if (z.state !== 'muere') z.aturde = 1.3; }
  }
  arco(z, c, k = 1) { const b = z.c.b, h = () => b[HUESOS[R(HUESOS.length) | 0]].matrixWorld; this.ar.pon(V().setFromMatrixPosition(h()), V().setFromMatrixPosition(h()), { w: .02, d: .13, amp: .24, c, k }); }
  // ---- El Norte ----
  norte(w, { o, D, b, c, k, up }) {
    const { G, T } = this, M = w.mito, L = M.largo * (up ? 1.25 : 1), C = G.world.colliders, p = G.player, h = V(D.x, 0, D.z).normalize(); G.fx.viento(b, D, L, M.abre, c); p.vx -= h.x * 3.8; p.vz -= h.z * 3.8;
    // La racha va corriendo por el piso y levanta el polvo a su paso
    for (let i = -3; i < 4; i++) { const d = h.clone().applyAxisAngle(UP, (i + R(-.4, .4)) / 3.4 * M.abre), m = Math.min(L, rayBoxes(o, d, L, C)); for (let q = R(1, 1.8); q < m; q += R(.9, 1.6)) { const x = o.x + d.x * q, z = o.z + d.z * q; G.luego(q / 40, () => { if (!G.fx) return; const y = floorAt(x, z, p.y + .2, G.world.boxes); G.fx.humo(x, y + .12, z, 1, { vx: d.x * R(4, 8), vy: R(.3, 1), vz: d.z * R(4, 8), v: .6, e: .25, s0: .36, s1: R(1.2, 1.9), d: 1.3, a: .2 * (1 - q / L * .5), dr: 2.6, fino: 1, R: .85, G: .76, B: .62 }); }); } }
    for (const z of G.horde.list) {
      if (z.state === 'muere') continue; const l = this.pecho(z, v1).distanceTo(o); if (l > L || v2.copy(v1).sub(o).angleTo(D) > M.abre + Math.atan(.4 / l) || !this.ve(o, v1)) continue; const d = V(v1.x - o.x, 0, v1.z - o.z).normalize().lerp(h, .45).normalize(), f = 1 - l / L * .6, cerca = l < L * .82;
      G.luego(l / 45, () => { if (z.state === 'muere' || !G.horde) return; const O = { dx: d.x, dz: d.z, f }; if (z.brute) T.golpea(z, Math.max(w.dmg * k, z.hp0 * (up ? .3 : .2)), { kind: 'norte', ...O }); else if (cerca) T.golpea(z, Math.max(w.dmg * k, z.hp0 * 1.05), { kind: 'norte', ...O }); else T.golpea(z, z.hp0 * .3, { kind: 'aire', ...O }); if (z.state === 'muere') return; z.at = null; z.aturde = 1.2; z.vx = d.x * 9 * f; z.vz = d.z * 9 * f; }); // el Capataz y los que están lejos no salen volando, pero los echa para atrás
    }
  }
  // ---- cómo cae cada quien ----
  muere(z, o) {
    const G = this.G, c = z.c, l = Math.hypot(o.dx || 0, o.dz || 0) || 1, x = (o.dx || 0) / l, y = (o.dz || 0) / l, k = o.kind; z.mi = 1; z.col = o.c; if (k === 'centella') { c.un.uQue.value = .72; z.hum = 3; c.rig.play(z.gatea ? 'die2' : z.brute ? 'die3' : Math.random() < .5 ? 'die0' : 'die1', .14, R(.85, 1.1), z.gatea ? 1 : 0); return; }
    // Con los otros dos sale volando. La captura toca el piso a los .33 s: se frena para que caiga junto con el cuerpo
    const f = k === 'norte' ? (o.f ?? 1) * (z.brute ? .5 : 1) : 0, v = f ? 5 + 9 * f : R(1.6, 2.8), vy = f ? (2.4 + 2.8 * f) * R(.85, 1.2) : R(1.5, 2.2); z.av = { x: x * v, z: y * v, y: vy, w: f ? R(-1.8, 1.8) : 0, n: 0 }; z.fuera = false; z.yaw = Math.atan2(-x, -y); c.rig.play('blast', .06, 2 / vy); if (f) { G.horde.vuela(z, x, y, 1.7); return; }
    z.dis = { t: 0, d: R(.8, 1.05) }; z.fin = R(6, 8); c.mesh.material = c.mD; G.sound.play('cocuyoMuere', z);
  }
  // Por cuadro, lo que le sigue pasando al cuerpo
  vive(z, dt) { if (z.av) this.avienta(z, dt); if (z.dis && !z.nada) this.deshace(z, dt); if (z.hum > 0) this.humea(z, dt); }
  avienta(z, dt) {
    const G = this.G, a = z.av, B = G.world.boxes, v = Math.hypot(a.x, a.z), n = Math.max(1, Math.ceil(v * dt / .14)), h = dt / n; a.y -= 12 * dt; z.y += a.y * dt; z.yaw += a.w * dt;
    for (let i = 0; i < n; i++) { const x = z.x += a.x * h, y = z.z += a.z * h; pushOut(z, .3, B); const px = z.x - x, pz = z.z - y, l = Math.hypot(px, pz); if (l < 1e-4) continue; const nx = px / l, nz = pz / l, q = -(a.x * nx + a.z * nz); if (q <= 0) continue; a.x = (a.x + nx * q * 1.15) * .6; a.z = (a.z + nz * q * 1.15) * .6; a.w *= .4; if (q < 4 || a.pared) continue; a.pared = true; this.estrella(z, nx, nz, q); }
    const f = floorAt(z.x, z.z, z.y + .1, B); if (z.y > f) return; z.y = f; if (!a.piso) { a.piso = true; z.c.rig.cur.rate = 1.15; if (!z.dis) { G.sound.play('caeCuerpo', z); G.fx.humo(z.x, f + .08, z.z, 3, { e: .3, v: .9, s0: .2, s1: 1, d: 1.1, a: .3, R: .8, G: .72, B: .6, fino: 1 }); } } a.y = 0; const r = Math.exp(-dt * 4.5); a.x *= r; a.z *= r; a.w *= r; if (Math.hypot(a.x, a.z) < .15) z.av = null;
  }
  // Se estrella contra la pared: truena, mancha y levanta polvo
  estrella(z, nx, nz, q) { const G = this.G; G.sound.play('estrella', z, { v: clamp(q / 9, .45, 1.1) }); G.tiembla(clamp(q / 30) * clamp(1.2 - Math.hypot(z.x - G.player.x, z.z - G.player.z) / 14)); if (z.dis) return; const o = V(z.x, z.y + 1, z.z), d = V(-nx, 0, -nz), e = {}, t = rayBoxes(o, d, 1.2, G.world.colliders, e); if (t >= 1.2) return; o.addScaledVector(d, t); G.fx.humo(o.x, o.y, o.z, 4, { vx: nx, vz: nz, v: .7, e: .3, s0: .15, s1: .9, d: 1, a: .34, fino: 1 }); G.fx.sangre(o.x + nx * .1, o.y, o.z + nz * .1, null, 1.1); if (e.b && e.ax !== 1) G.fx.mancha(o, V(e.ax === 0 ? e.s : 0, 0, e.ax === 2 ? e.s : 0), R(.9, 1.4), Math.random() < .5 ? 'sangre1' : 'sangre2', .05); }
  // Se deshace en luces y sólo queda el sombrero
  deshace(z, dt) {
    const d = z.dis, c = z.c, k = clamp((d.t += dt) / d.d), col = z.col; c.un.uDis.value = .2 + .75 * k; c.un.uEne.value.copy(col).multiplyScalar(1.2 - .5 * k); if (k > .45 && !d.m) { d.m = true; if (c.pano) c.pano.visible = false; if (c.arma) c.arma.visible = false; for (const m of c.caps) m.visible = false; } if (k >= 1) { z.nada = true; return; }
    for (let n = dt * 150 * Math.sin(k * 2.6 + .5) + Math.random(); n > 1; n--) { v1.setFromMatrixPosition(c.b[HUESOS[R(HUESOS.length) | 0]].matrixWorld); this.luciernaga(v1.x + R(-.13, .13), v1.y + R(-.13, .13), v1.z + R(-.13, .13), col, { vx: R(-.7, .7), vy: R(.3, 1.6), vz: R(-.7, .7), dr: .9, d: R(1, 3) }); } if (Math.random() < dt * 9) { this.pecho(z, v1); this.G.fx.luz(2, v1.x, v1.y + .3, v1.z, 3.5, .2, col, 7); }
  }
  // Queda tatemado: echa humo y todavía truena una que otra chispa
  humea(z, dt) { z.hum -= dt; z.c.un.uEne.value.multiplyScalar(Math.exp(-dt * 5)); if (z.hum > 2.2 && Math.random() < dt * 14) this.arco(z, z.col, .7); if (Math.random() < dt * 5 * z.hum) { v1.setFromMatrixPosition(z.c.b[HUESOS[R(HUESOS.length) | 0]].matrixWorld); this.G.fx.humo(v1.x, v1.y + .1, v1.z, 1, { vy: .75, v: .12, s0: .08, s1: .7, d: 1.7, a: .24, R: .4, G: .4, B: .42, fino: 1 }); } }
  // ---- por cuadro ----
  update(dt) {
    const G = this.G, A = G.arms, S = G.sound; if (this.bolas.length) this.vuelan(dt); if (this.cadenas.length || this.presas.length) this.brincan(dt); this.ar?.update(dt);
    const on = G.state === 'play' && A.id === 'centella' && !A.mb && G.slot.mag > 0 && A.lin?.k !== 'recarga'; if (on !== this.zum) { this.zum = on; if (on) S.lazo('mano', 'l_zumbido', { v: .13, sube: .5, tono: 1.25, bus: S.fx }); else S.quita('mano', .25); } // zumba mientras trae carga
  }
}
