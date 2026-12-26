// Una partida sin pantalla para las pruebas: el mismo teclado, movimiento, Tiro y LanNet que el juego, con mapa y horda sin dibujar.
// solo() es un jugador. dos() conecta dos clientes a un Match con retraso.
import { Vector3, PerspectiveCamera } from 'three';
import { Game } from '../src/game.js';
import { Tiro } from '../src/tiro.js';
import { LanNet } from '../src/net.js';
import { Brazos } from '../src/tirador.js';
import { Match } from '../server/match.js';
import { World } from '../server/world.js';
import { Horde } from '../server/horde.js';
import { nada } from '../server/shooter.js';
import { MAPS } from '../src/maps/index.js';

export const dt = 1 / 60;
class Manos extends Brazos {
  constructor(G) { super(); this.G = G; }
  pon(id, up) { this.id = id; this.up = up; this.saca = .35; this.lin = null; this.puestas = (this.puestas || 0) + 1; }
  dispara() { this.tiros = (this.tiros || 0) + 1; }
  boca(cam, out) { return out.copy(cam.position); }
  cancelaOtra() { this.ot = null; }
  bebe(k, cb) { return this.otra(1.7, .95, cb); }
  muestra() { return null; }
  prepara() {}
}
class Cuerpos extends Horde {
  foto(z, f) { Object.assign(z, { state: f[2], x: f[3], y: f[4], z: f[5], yaw: f[6], fotos: (z.fotos || 0) + 1 }); }
  aparece(f) { const z = { netId: f[0], id: f[1], brute: f[1] === 'butcher', scale: f[7], hp: 1, hp0: 1, que: 0, c: { un: { uEne: { value: nada } }, b: nada } }; this.foto(z, f); this.list.push(z); this.alive++; return z; }
  herida() {}
  vuela() {}
  resiente(z) { z.golpes = (z.golpes || 0) + 1; }
  mata(z, o, dmg) { this.apaga(z); z.muerte = { ...o, dmg }; this.G.onKill(z, !!o.head, o.kind, o.quien); }
  quita(i) { this.list.splice(i, 1); }
  reposa() {}
}

export function partida(map = 'ingenio', red = null) {
  const G = Object.create(Game.prototype), W = new World(MAPS[map]), s = W.L.spawn;
  const oidos = [], letreros = [];
  Object.assign(G, {
    map: { id: map, L: W.L }, world: W, red, coop: false, state: 'play', time: 0, stun: 0, round: 0, phase: 'fight', effects: {}, cola: [], temblor: 0,
    keys: {}, mouse: { l: false, r: false, held: false, dx: 0, dy: 0, gx: 0, gy: 0 }, eje: { x: 0, y: 0, corre: false }, sens: 1, luzMano: true, open: new Set(W.L.start),
    cam: new PerspectiveCamera(74, 1, .1, 200), scene: nada, fx: nada, linterna2: nada, p2: null, toSpawn: 0, oidos, letreros,
    player: { x: s.x, y: s.y || 0, z: s.z, vx: 0, vz: 0, vy: 0, yaw: s.yaw, pitch: 0, hp: 100, hurtT: 9, stam: 1, down: 0, step: 0, tilt: 0, suelo: true, ey: 0, dip: 0, moving: 0, bar: null, corrio: -9, barN: 0, barQ: 0 },
    money: 500, earned: 0, kills: 0, heads: 0, perks: new Set(), nadeN: 2, cur: 0, recargando: false, plankPay: 0, repT: 0, usedF: false, moving: 0,
    sound: { play: (n, at) => { oidos.push([n, at]); }, calla() {}, corriente() {}, aturde() {}, lazo() {}, quita() {} },
    hud: { hit: (kill, head) => { G.marca = { kill, head }; }, toast: x => letreros.push(x), banner: x => letreros.push(x), round() {}, cleared() {}, white() {}, perks() {}, pop() {}, hurt() {} },
    limpiaArmas() {}, acaba() { this.state = 'over'; },
  });
  G.cam.rotation.order = 'YXZ';
  G.arms = new Manos(G);
  G.slots = [G.arma('pistolB')];
  G.arms.pon('pistolB', false);
  G.horde = new Cuerpos(G);
  G.tienda = { premios: [], reset() {}, premio(k) { const d = { k }; this.premios.push(d); return d; }, quitaPremio(i) { this.premios.splice(i, 1); }, repone(d) { W.drums.includes(d) && (d.on = true); }, brindis(k) { letreros.push(k); } };
  Object.assign(W.misterio, { mover(i) { this.en = i; }, gira(_, id) { this.estado = 'gira'; this.id = id; }, cierra() { this.estado = 'cierra'; } });
  W.setPlank = (w, on) => { w.count += on ? 1 : -1; return {}; };
  G.nav = null;
  G.tiro = new Tiro(G);
  G.tiro.mitos.ar = nada;
  G.tiro.mitos.pecho = (z, out) => out.set(z.x, z.y + 1.05, z.z);
  G.tiro.mitos.arco = () => {};
  G.tiro.cartuchos = () => ({ position: new Vector3(), rotation: new Vector3(), quaternion: G.cam.quaternion.clone() });
  G.mira = function () {
    const p = this.player, C = this.tiro.retro;
    this.cam.position.set(p.x, p.ey + (p.down ? .4 : p.bar ? .8 : 1.62) - p.dip, p.z);
    this.cam.rotation.set(p.pitch + C.x, p.yaw + C.y, 0);
    this.cam.updateMatrixWorld();
  };
  G.mira();
  // Lo mismo que Game.update, sin dibujar
  G.paso = function (d = dt) {
    this.red?.recibe(this, d);
    const l = this.cola; this.cola = [];
    for (const e of l) if ((e.t -= d) <= 0) e.f(); else this.cola.push(e);
    this.time += d;
    this.mueve(d);
    this.tiro.update(d);
    this.tiro.gatillo(this.mouse);
    if (!this.red) this.horde.list = this.horde.list.filter(z => z.state !== 'muere');
    this.target = this.red?.blanco;
    this.mira();
    this.arms.update(d, this.mouse.r && !this.player.down && !this.sprint, this.sprint);
    this.mouse.dx = this.mouse.dy = this.mouse.gx = this.mouse.gy = 0;
    this.red?.envia(this, d);
  };
  return G;
}

// ida y vuelta: cuadros que tarda un paquete en cada sentido. Puede ser una función, para simular una red inestable
export function dos({ map = 'ingenio', retraso = 0, n = 2 } = {}) {
  const tarda = typeof retraso === 'function' ? retraso : () => retraso;
  const M = new Match(map, Array.from({ length: n }, (_, i) => i + 1));
  M.phase = 'fight'; M.toSpawn = 1; M.spT = 1e9; M.round = 1; // sin zombies que no pida la prueba
  let cuadro = 0;
  const buzon = [], ultimo = {};
  const manda = (via, f) => { const at = Math.max(ultimo[via] || 0, cuadro + tarda()); ultimo[via] = at; buzon.push({ at, f }); };
  const clientes = Array.from({ length: n }, (_, i) => {
    const red = new LanNet(() => {});
    red.id = i + 1;
    red.running = true;
    red.send = m => { const d = JSON.parse(JSON.stringify(m)); manda('s' + i, () => d.t === 'input' ? M.input(i + 1, d.d) : M.pause(i + 1, d.orders)); };
    const G = partida(map, red);
    const s = M.players.get(i + 1);
    Object.assign(G.player, { x: s.x, z: s.z });
    red.companeros = () => {}; // los cuerpos de los demás necesitan WebGL
    return G;
  });
  const pasa = (veces = 1, antes) => {
    for (let k = 0; k < veces; k++) {
      cuadro++;
      for (let j = 0; j < buzon.length;) if (buzon[j].at <= cuadro) buzon.splice(j, 1)[0].f(); else j++;
      antes?.(k);
      for (const G of clientes) if (G.state === 'play' || G.red.detras) G.paso();
      M.tick(dt);
      if (cuadro % 2 === 0) { const s = JSON.stringify(M.snapshot()); clientes.forEach((G, i) => manda('c' + i, () => G.red.llega(JSON.parse(s)))); }
    }
  };
  pasa(30); // lo que tarda en sacar la pistola
  return { M, clientes, pasa };
}
// Un zombie quieto delante del jugador
export function enfrente(M, p, d = 4, hp = 1e6) {
  const z = M.horde.spawn(M.world.windows[0], 1);
  Object.assign(z, { state: 'caza', id: 'villager', scale: 1, v: 0, x: p.x - Math.sin(p.yaw) * d, y: p.y, z: p.z - Math.cos(p.yaw) * d, hp, hp0: hp });
  M.horde.piensa = () => {};
  return z;
}
// Azar repetible
export function semilla(n, f) {
  const de = Math.random; let s = n;
  Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  try { return f(); } finally { Math.random = de; }
}
