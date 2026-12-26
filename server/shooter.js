import { Vector3, Object3D, Color } from 'three';
import { Tirador, Eco, camara } from '../src/tirador.js';
import { Miticas } from '../src/miticas.js';
import { RULES } from '../src/rules.js';
import { barre } from '../shared/survivor.js';

// Se deja llamar, leer y escribir sin hacer nada: aquí no hay pantalla ni bocinas
export const nada = new Proxy(function () {}, {
  get: (_, k) => k === Symbol.toPrimitive ? () => 0 : nada, apply: () => nada, set: () => true,
});
const num = n => typeof n === 'number' && Number.isFinite(n);
const PARTES = ['cabeza', 'torso', 'brazoL', 'brazoR', 'piernaL', 'piernaR'];
const v1 = new Vector3(), v2 = new Vector3();

// Mismas reglas que en el navegador, sin esqueleto: el pecho va a su altura
class MiticasSinCuerpo extends Miticas {
  pecho(z, out) { return out.set(z.x, z.y + (z.gatea ? .3 : 1.05), z.z); }
  arco() {}
}
class TiroServidor extends Eco {
  constructor(G) {
    super(G);
    this.mitos = new MiticasSinCuerpo(this);
    this.mitos.ar = nada;
    this.retro.update = () => {}; // la mira la mueve cada quien en su pantalla
  }
  cartuchos() { return new Object3D(); }
  rumbo(sp, out) { this.visto = this.anotado?.[0]; return super.rumbo(sp, out); }
}

// Un jugador en el servidor. Su navegador dispara, recarga y acuchilla al momento y manda lo que hizo; aquí se comprueba y se cobra
export class Shooter {
  constructor(game, p) {
    this.game = game;
    this.p = p;
    this.arms = {
      ads: 0, spr: 0, lista: true, ot: null,
      punta: (cam, out) => out.set(0, 0, -1), boca: (cam, out) => out.copy(cam.position),
      dispara() {}, pon() {}, recarga() {}, cuchillo: () => true, lanza: () => true,
    };
    this.view = new Tirador(game, p, {
      Tiro: TiroServidor, cam: camara(), arms: this.arms, fx: nada, sound: nada, scene: nada,
      hud: { hit(kill) { if (kill) p.hit = 2; }, white() {}, toast() {} },
    });
    this.tiro = this.view.tiro;
    this.view.horde.ray = (o, d, max) => this.toca(o, d, max);
    p.tirador = this.view;
    p.brazos = { suelta: () => { p.recarga = null; } };
  }

  ojo() {
    const { p, view: { cam } } = this;
    cam.position.set(p.x, p.ey + (p.down ? .4 : p.bar ? RULES.barrida.ojos : 1.62), p.z);
    cam.rotation.set(p.pitch, p.yaw, 0);
    cam.updateMatrixWorld();
    return cam.position;
  }

  // Los blancos los propone quien disparó, porque él vio los cuerpos. Sólo cuentan si de verdad estaban en la línea de tiro y sin pared de por medio
  toca(o, d, max) {
    const visto = this.tiro.visto;
    if (!visto || this.view.st.mito) return this.game.horde.ray(o, d, max);
    const hits = [], unos = new Set();
    for (const h of visto.slice(3, 12)) {
      if (!Array.isArray(h) || !num(h[2]) || !PARTES.includes(h[1]) || unos.has(h[0])) continue;
      const z = this.game.horde.list.find(z => z.netId === h[0]);
      if (!z || z.state === 'muere') continue;
      v1.set(z.x - o.x, z.y + (z.gatea ? .35 : .95) - o.y, z.z - o.z);
      const t = v1.dot(d);
      v2.copy(v1).addScaledVector(d, -t);
      v2.y = Math.max(0, Math.abs(v2.y) - (z.gatea ? .4 : 1.1) * z.scale);
      if (t < -1 || v2.length() > 1.1 || Math.abs(t - h[2]) > 1.8 || h[2] > max + .8) continue;
      unos.add(h[0]);
      hits.push({ z, t: Math.max(.05, h[2]), head: h[1] === 'cabeza', part: h[1], bone: 0 });
    }
    return hits.sort((a, b) => a.t - b.t);
  }

  recta(d) { return Array.isArray(d) && d.length >= 3 && num(d[0]) && num(d[1]) && num(d[2]) && Math.abs(Math.hypot(d[0], d[1], d[2]) - 1) < .02; }

  // Devuelve true si todavía no toca: se queda en la fila hasta que el arma esté lista
  hace([, k, a, b]) {
    const { p, game, tiro: T, view: V } = this, s = V.slot, w = V.st;
    if (p.reviving || p.bebe) return;
    if (k === 'tiro') {
      // La cadencia se guarda con un poco de holgura: la red junta y separa los paquetes, pero a la larga nadie dispara más rápido que su arma
      if (a !== s.id || s.mag <= 0 || !Array.isArray(b) || !b.length || b.length > w.pellets || !b.every(d => this.recta(d))) return;
      if (T.cool > .03 || T.mel > .25) return true;
      this.ojo();
      const mira = v1.set(0, 0, -1).applyQuaternion(V.cam.quaternion);
      if (b.some(d => mira.x * d[0] + mira.y * d[1] + mira.z * d[2] < .78)) return;
      const antes = Math.max(-.12, T.cool);
      p.recarga = null;
      T.anotado = b;
      T.dispara();
      T.cool += antes;
      T.anotado = T.visto = null;
      T.autoR = 0;
      game.events.push({ a: 'tiro', id: p.id, gun: a, up: s.up, d: b.map(d => d.slice(0, 3)) });
    } else if (k === 'recarga') {
      if (s.mag >= w.mag || s.res <= 0) return;
      const seg = (s.mag ? w.reload : w.vacio) / (p.perks.has('cafe') ? 2 : 1);
      p.recarga = { en: game.time, seg: w.porBala ? seg * Math.min(w.mag - s.mag, s.res) : seg };
    } else if (k === 'carga') {
      // El cargador entra antes de que acabe la animación; con el tambor y pocos cartuchos, bastante antes
      if (!p.recarga || !Number.isInteger(a) || a < 1) return;
      if (game.time - p.recarga.en < Math.min(w.reload, w.vacio) / (p.perks.has('cafe') ? 2 : 1) * .15) return true;
      const n = Math.min(a, w.mag - s.mag, s.res);
      s.mag += n;
      s.res -= n;
      if (!w.porBala || s.mag >= w.mag || !s.res) p.recarga = null;
    } else if (p.down) return;
    else if (k === 'arma') {
      p.recarga = null;
      V.cambia(a);
    } else if (k === 'tajo') {
      if (T.mel > .03) return true;
      p.recarga = null;
      T.mel = .7;
      const antes = p.money;
      T.tajo();
      game.events.push({ a: 'tajo', id: p.id, dio: p.money !== antes });
    } else if (k === 'barre') barre(p, game.piernas(p, game.equipo()));
    else if (k === 'mecha') {
      if (p.nadeN <= 0) return;
      p.nadeN--;
      p.recarga = null;
      p.mecha = true;
    } else if (k === 'lanza') {
      if (!p.mecha || !this.recta(a)) return;
      p.mecha = false;
      this.ojo();
      T.anotado = [a];
      const n = T.suelta();
      T.anotado = T.visto = null;
      game.events.push({ a: 'lanza', id: p.id, o: [n.x, n.y, n.z], v: [n.v.x, n.v.y, n.v.z] });
    }
  }
}
export const sinCuerpo = () => ({ un: { uEne: { value: new Color() } } });
