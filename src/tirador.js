// Un tirador que no es el dueño de la pantalla: jugador 2 local, compañeros LAN y cada jugador en el servidor.
// Todos disparan con el mismo Tiro (tiro.js). Tirador es la vista de la partida desde un jugador: su arma, su dinero, su cámara y sus sonidos.
import * as THREE from 'three';
import { Tiro } from './tiro.js';
import { stats } from './rules.js';

const nada = () => {};
export class Tirador {
  // base: la partida (Game o Match). o: cam, arms, fx, sound, hud, scene y, si hace falta, red, horde y Tiro
  constructor(base, player, { Tiro: Clase = Tiro, ...o }) {
    this.base = base;
    this.player = player;
    this.state = 'play';
    this.arrastra = true;
    this.recargando = false;
    this.horde = {
      get list() { return base.horde.list; },
      ray: (...a) => base.horde.ray(...a),
      herida: (...a) => base.horde.herida?.(...a),
      vuela: (...a) => base.horde.vuela?.(...a),
      resiente: (...a) => base.horde.resiente?.(...a),
      damage: (z, n, k) => base.horde.damage(z, n, { ...k, quien: player }),
    };
    Object.assign(this, o);
    this.tiro = new Clase(this);
  }
  get world() { return this.base.world; }
  get map() { return this.base.map; }
  get round() { return this.base.round; }
  get time() { return this.base.time; }
  get perks() { return this.player.perks; }
  get slots() { return this.player.slots; }
  get slot() { return this.player.slots[this.player.cur]; }
  get st() { return stats(this.slot); }
  get moving() { return this.player.moving; }
  get nadeN() { return this.player.nadeN; }
  set nadeN(n) { this.player.nadeN = n; }
  zonaDe(x, z, y) { return this.base.zonaDe(x, z, y); }
  effect(k) { return this.base.effect(k); }
  pay(n) { this.base.reward(this.player, n); }
  hurt(n, from) { this.base.hurtPlayer(this.player, n, from); }
  luego(t, f) { this.base.luego(t, f); }
  tiembla() {}
  cambia(i) {
    const p = this.player;
    if (p.down || i === p.cur || !p.slots[i] || this.arms.ot) return;
    p.cur = i;
    this.recargando = false;
    this.tiro.cool = .15;
    this.arms.pon(this.slot.id, this.slot.up);
  }
}

// Sus ruidos salen de donde está él. Los que en primera persona no tienen lugar reciben una distancia
export function vozDe(S, p, id) {
  const aqui = () => ({ x: p.x, y: p.y + 1.3, z: p.z });
  return {
    play: (n, at, o = {}) => S.play(n, at || aqui(), { ...(at ? {} : { alto: 0 }), de: n.startsWith('d_') || n.startsWith('lanza') ? 4 : 1.5, ...o }),
    lazo: (k, n, o) => S.lazo?.(k + id, n, { ...o, en: [aqui()], ref: 3 }),
    quita: (k, t) => S.quita?.(k + id, t),
    calla: (v, t) => S.calla?.(v, t),
    aturde: nada,
  };
}

// Repite un tiro ya decidido: las direcciones vienen anotadas, no del azar. tiro: [id, up, perdigones]
export class Eco extends Tiro {
  rumbo(sp, out) {
    const n = this.anotado?.shift();
    return n ? out.set(n[0], n[1], n[2]).normalize() : out.set(0, 0, -1).applyQuaternion(this.G.cam.quaternion);
  }
}

// Brazos sin modelo, con el mismo trato que Arsenal: lo que tarda cada acción, sin dibujarla
export class Brazos {
  constructor() { this.ads = this.spr = this.saca = 0; this.corta = false; this.lin = this.ot = null; }
  get lista() { return !this.lin && !this.ot && this.saca <= 0; }
  punta(cam, out) { return out.set(0, 0, -1); }
  boca(cam, out) { return out.set(.2, -.16, -.45).applyMatrix4(cam.matrixWorld); }
  dispara() {}
  pon() { this.saca = .35; this.lin = null; }
  suelta() { this.lin = this.ot = null; this.saca = .2; }
  // porBala: un cartucho por vuelta y se puede cortar. Si no, el cargador entra a los tres cuartos
  recarga({ seg, faltan, porBala }, alCargar, alFin) { this.corta = false; this.lin = { k: 'recarga', t: 0, seg, n: porBala ? faltan : 1, da: porBala ? 1 : faltan, alCargar, alFin }; }
  cuchillo(cb) { return this.otra(.44, .32, cb); }
  lanza(cb) { return this.otra(.78, .2, cb); }
  otra(dur, en, cb) { if (this.ot) return false; this.lin = null; this.ot = { t: 0, dur, en: dur * en, cb }; return true; }
  update(dt, apunta, corre) {
    this.saca -= dt;
    this.spr += ((corre && this.lista ? 1 : 0) - this.spr) * Math.min(1, dt * 7);
    this.ads += ((apunta && this.lista ? 1 : 0) - this.ads) * Math.min(1, dt * 11);
    const L = this.lin, o = this.ot;
    if (L) {
      L.t += dt;
      if (!L.ya && L.t >= L.seg * .75) { L.ya = true; L.alCargar(L.da); }
      if (L.t >= L.seg) {
        if (--L.n > 0 && !this.corta) { L.t -= L.seg; L.ya = false; } else { this.lin = null; L.alFin?.(); }
      }
    }
    if (o) {
      o.t += dt;
      if (!o.ya && o.t >= o.en) { o.ya = true; o.cb?.(); }
      if (o.t >= o.dur) this.ot = null;
    }
  }
}
export const camara = () => { const c = new THREE.PerspectiveCamera(74, 1, .1, 200); c.rotation.order = 'YXZ'; return c; };
