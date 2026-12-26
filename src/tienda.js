import { Shop } from '../shared/shop.js';
// Todo lo que se compra, se repara o se activa con F, las máquinas (caja misteriosa, Trapiche, trampas) y los premios que sueltan los zombies.
import * as THREE from 'three'; import * as X from './rules.js'; import { prop, suelta } from './mapa.js'; import { vivo } from './luz.js'; import { halo, prisma } from './taller.js'; import { floorAt } from './nav.js';
const { RULES, DROPS } = X, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), PI = Math.PI;
export class Tienda extends Shop {
  constructor(G) { super(G); this.premios = []; this.reset(); }
  static async carga() { Tienda.mach = await prop('machete'); }
  reset() { for (const d of this.premios) this.G.scene.remove(d.g); this.premios = []; this.trap = null; this.G.plankPay = this.G.repT = 0; this.avisado = {}; }
  // ---- máquinas en movimiento ----
  maquinas(dt) {
    const G = this.G, W = G.world, S = G.sound; W.misterio.paso(dt, G); if (!this.avisado.caja && G.money >= RULES.misterioCost) { this.avisado.caja = true; G.hud.toast(`Ya te alcanza para la caja misteriosa (${W.misterio.zona}). Sigue el rayo de luz`, 5); }
    if (W.trapiche) { const q = this.trap; W.trapGlow.material.opacity = q ? .8 : W.listo ? .24 + Math.sin(G.time * 2) * .07 : 0; if (q && q.t > 0) { W.rollers.forEach(r => { r.rotation.y += r.userData.s * dt * 4.4; }); W.palo.rotation.y += dt * 1.1; const k = 1 - q.t / q.d; W.trapSlot.position.z = .8 - Math.sin(Math.min(1, k * 1.05) * PI) * .85; W.trapSlot.visible = k < .35 || k > .72; const P = W.trapiche.position; if (Math.random() < dt * 14) G.fx.chispas(P.x + R(-.5, .5), 1.05, P.z, 3, { v: 2.4, d: .5 }); if (Math.random() < dt * 10) G.fx.humo(P.x + R(-.6, .6), 1.3, P.z, 1, { vy: 1, s0: .15, s1: 1, d: 1.6, a: .34, fino: 1 }); if (Math.random() < dt * 9) G.fx.luz(2, P.x, 1.2, P.z + .7, 5, .16, '#ff8a3a', 8); if ((q.t -= dt) <= 0) { W.trapSlot.visible = true; W.trapSlot.position.z = .85; S.play('mejora', { x: P.x, y: 1.2, z: P.z }); } } }
    const J = G.equipo().map(q => q.player || q); this.trampas(dt, J, true); if (!G.red) this.tambos(J);
  }
  // ---- premios ----
  figura(k) {
    const M = this.oro ||= vivo(new THREE.MeshStandardMaterial({ color: '#c98f34', metalness: .3, roughness: .32 }), { clave: 'premio', luz: '1.1', emi: 'float frE = pow(max(0., 1. - abs(dot(normalize(vViewPosition), normal))), 2.); totalEmissiveRadiance += vec3(1., .5, .1) * (.05 + frE * .95) * (.82 + .18 * sin(uT * 5.));' }), g = new THREE.Group(), m = (geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, M); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); g.add(q); return q; }, C = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n);
    if (k === 'ammo') { m(prisma(.38, .19, .2), 0, -.06); m(prisma(.4, .03, .22), 0, .045); m(prisma(.4, .025, .22), 0, -.14); for (let i = 0; i < 4; i++) { m(C(.024, .024, .13), -.12 + i * .08, .12); m(C(.004, .024, .06), -.12 + i * .08, .215); } }
    else if (k === 'insta') { const w = suelta(Tienda.mach), b = new THREE.Box3().setFromObject(w), s = b.getSize(V()), c = b.getCenter(V()), L = Math.max(s.x, s.y, s.z); w.position.sub(c); const h = new THREE.Group(); h.add(w); h.scale.setScalar(.62 / L); h.rotation.z = s.y === L ? .7 : 0; h.traverse(o => { if (o.isMesh) o.material = M; }); g.add(h); }
    else if (k === 'double') for (const [x, z] of [[-.08, .02], [.09, -.03]]) { m(C(.155, .155, .026, 28), x, x * .4, z, PI / 2); m(new THREE.TorusGeometry(.15, .017, 8, 32), x, x * .4, z); m(prisma(.022, .19, .05), x, x * .4, z); for (const s of [-1, 1]) m(new THREE.TorusGeometry(.036, .012, 6, 14, PI * 1.35), x, x * .4 + s * .034, z + .02, 0, 0, s > 0 ? .35 : PI + .35); }
    else if (k === 'boom') { for (const [x, z] of [[-.05, -.03], [.05, -.03], [0, .055]]) m(C(.047, .047, .36), x, 0, z); m(C(.105, .105, .04, 20), 0, .08); m(C(.105, .105, .04, 20), 0, -.08); m(C(.008, .008, .12, 6), 0, .24, .05, .3); }
    else { for (const [r, y] of [[.35, -.05], [-.4, .02], [.05, .1]]) { m(prisma(.5, .085, .028), 0, y, r * .06, 0, 0, r); for (const s of [-1, 1]) m(C(.012, .012, .05, 8), s * .19 * Math.cos(r), y + s * .19 * Math.sin(r), .03, PI / 2); } } return g;
  }
  premio(k, x, y, z) { const G = this.G, d = DROPS[k], g = new THREE.Group(), h = halo(d.color, 1.5), h2 = halo('#ffc46a', .8), f = this.figura(k); h.material.opacity = .5; h2.material.opacity = .4; g.add(f, h, h2); y = floorAt(x, z, y + .3, G.world.boxes); g.position.set(x, y + .95, z); G.scene.add(g); const q = { k, g, f, y, t: 26, a: 0, c: new THREE.Color(d.color) }; this.premios.push(q); G.sound.play('bono', { x, y: y + 1, z }); return q; }
  premiosUp(dt) {
    const G = this.G; for (let i = this.premios.length - 1; i >= 0; i--) { const d = this.premios[i], P = d.g.position; d.t -= dt; d.a += dt; d.f.rotation.y += dt * 1.9; P.y = d.y + .95 + Math.sin(d.a * 2.4) * .07; const s = Math.min(1, d.a * 3); d.g.scale.setScalar(s); d.g.visible = d.t > 7 || Math.sin(d.t * d.t * .5 + d.t * 9) > -.2; if (Math.random() < dt * 13) G.fx.lu.pon({ x: P.x + R(-.25, .25), y: P.y + R(-.3, .2), z: P.z + R(-.25, .25), vy: R(.2, .7), s0: .035, s1: .008, d: R(.6, 1.2), c: 33, R: d.c.r * 4, G: d.c.g * 4, B: d.c.b * 4, e: .1 });
      if (G.red) continue; const q = G.equipo().find(q => this.cerca({ x: P.x, y: d.y, z: P.z }, q.player || q)); if (q || d.t <= 0) { this.quitaPremio(i); if (q) this.toma(d.k, q); } }
  }
  quitaPremio(i) { this.G.scene.remove(this.premios[i].g); this.premios.splice(i, 1); }
}
