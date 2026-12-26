import { MAPS } from '../src/maps/index.js';
import { stats } from '../src/rules.js';
import { Nav, floorAt } from '../src/nav.js';
import { zoneAt, superficie } from '../src/level.js';
import { Shop } from '../shared/shop.js';
import { Rounds } from '../shared/rounds.js';
import { clamp, held, MAX_ORDERS } from '../shared/protocol.js';
import { createP2State, downPlayer, emptyP2Input, revive, stepSurvivor } from '../shared/survivor.js';
import { World } from './world.js';
import { Horde } from './horde.js';
import { Shooter, nada } from './shooter.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const round = n => Math.round(n * 1000) / 1000;
const arma = (id, up = false) => {
  const { mag, res } = stats({ id, up });
  return { id, up, mag, res };
};

class ServerShop extends Shop {
  premio(k, x, y, z) {
    const G = this.G;
    G.drops.push({ id: ++G.serial, k, x, z, y: floorAt(x, z, y + .3, G.world.boxes), t: 26 });
  }
  premios(dt) {
    const G = this.G;
    G.drops = G.drops.filter(d => {
      d.t -= dt;
      const p = G.equipo().find(p => this.cerca(d, p));
      if (p) this.toma(d.k, p);
      return !p && d.t > 0;
    });
  }
}

// La partida sin pantalla. Usa los mismos turnos, tienda, zombies, movimiento y tiro que src/game.js; aquí sólo está lo que decide el servidor.
export class Match extends Rounds {
  constructor(map, ids) {
    super();
    this.world = new World(MAPS[map]);
    this.map = { id: map, L: this.world.L };
    this.open = new Set(this.world.L.start);
    this.fx = nada;
    this.tienda = new ServerShop(this);
    this.horde = new Horde(this);
    this.players = new Map();
    this.events = [];
    this.drops = [];
    this.effects = {};
    this.cola = [];
    this.serial = this.round = this.time = this.stun = this.kills = this.heads = 0;
    this.phase = 'break';
    this.phaseT = 4;
    this.arma = arma;
    // Ruidos y letreros viajan como avisos. actor: quien está comprando o activando algo; lo que no tiene lugar en el mapa sólo le llega a él
    this.actor = null;
    this.sound = {
      play: (s, at, o = {}) => {
        // Lo que le pasa a un jugador suena donde está él. Su propio navegador ya lo tocó
        if (at?.slots) return this.ruido(at, s, o);
        const id = at ? undefined : this.actor ?? undefined;
        this.events.push({ s, id, p: at && [at.x, at.y || 0, at.z].map(round), o: at ? { alto: at.state ? 1.5 : .2, ...o } : o });
      },
      calla() {},
    };
    const letrero = (h, solo) => (...v) => this.events.push({ h, v, id: solo ? this.actor ?? undefined : undefined });
    this.hud = { toast: letrero('toast', true), banner: letrero('banner'), round: letrero('round'), cleared: letrero('cleared'), white: letrero('white') };
    for (const id of ids) {
      const p = createP2State(this.world.L.spawn, arma);
      p.x = this.world.L.spawn.x + [0, 1, -1, 0][id - 1];
      if (id === 4) p.z -= 1;
      Object.assign(p, { id, input: emptyP2Input(), pressed: {}, ordenes: [], ack: 0, last: 0, hit: 0, recibidas: 0, hechas: 0, nav: new Nav(this.world.L) });
      p.disparo = new Shooter(this, p);
      this.players.set(id, p);
    }
    this.world.quien = () => this.actor;
    this.navega();
  }

  ruido(p, s, o) { this.events.push({ s, p: [p.x, p.y, p.z].map(round), o: { alto: 0, de: 1.5, ...o }, menos: p.id }); }
  equipo() { return [...this.players.values()]; }
  zonaDe(x, z, y) { return zoneAt(this.map.L, x, z, y); }
  tiembla(k) { this.events.push({ a: 'tiembla', id: this.actor ?? undefined, n: k }); }
  luego(t, f) { this.cola.push({ at: this.time + t, f, actor: this.actor }); }
  como(actor, f) { const antes = this.actor; this.actor = actor; try { f(); } finally { this.actor = antes; } }
  effect(k) { return this.effects[k] > 0; }
  reward(p, n) {
    const amount = n * (this.effect('double') ? 2 : 1);
    p.money += amount;
    p.earned += amount;
  }
  // Cambió su inventario desde el servidor: lo compró, lo entregó o se lo mejoraron
  equipa(p) { p.recarga = null; p.tirador.tiro.cool = .3; }
  falta(p, cost) { this.events.push({ a: 'falta', id: p.id, n: cost - p.money }); }
  // El trago hace efecto al terminar de beberlo
  bebe(p, k, drink) {
    p.bebe = 1.7;
    p.recarga = null;
    this.events.push({ a: 'bebe', id: p.id, k });
    this.luego(1.6, () => { if (!p.down && this.players.get(p.id) === p) drink(); });
  }
  empuja(p, x, z) {
    p.vx += x;
    p.vz += z;
    this.events.push({ a: 'empuja', id: p.id, x: round(x), z: round(z) });
  }
  remove(id) {
    const p = this.players.get(id);
    if (this.tienda.trap?.owner === p) this.tienda.trap = null;
    if (this.world.misterio.owner === p) this.world.misterio.close();
    this.players.delete(id);
    this.nav = this.players.values().next().value?.nav;
  }
  navega() {
    for (const p of this.players.values()) p.nav.build(this.world.colliders);
    this.nav = this.players.values().next().value?.nav;
    this.flowAt = 0;
  }
  closestPlayer(x, z, y) {
    let best, score = Infinity;
    for (const p of this.players.values()) {
      const d = Math.hypot(p.x - x, p.z - z, (p.y - y) * 3) + (p.down ? 1000 : 0);
      if (d < score) { score = d; best = p; }
    }
    return best;
  }
  hurtPlayer(p, damage, from) {
    if (p.down) return;
    p.hp -= damage;
    p.hurtT = 0;
    this.events.push({ a: 'hurt', id: p.id, n: round(damage), from: from && [round(from.x), round(from.z)] });
    if (p.hp > 0) return;
    downPlayer(this, p);
    this.events.push({ a: 'down', id: p.id, mezcal: p.selfRescue });
    // El mezcal también espanta a la horda, como en un jugador
    if (p.selfRescue) this.stun = 6.5;
  }

  // Quién manda lo fija el socket. Nunca se aceptan posiciones, dinero, vida ni daño: sólo controles, hacia dónde mira y órdenes que se comprueban
  input(id, data) {
    const p = this.players.get(id);
    if (!p || !data || !Number.isSafeInteger(data.sequence) || data.sequence <= p.ack) return;
    p.last = this.time;
    p.ack = data.sequence;
    p.pausado = false;
    const input = p.input;
    for (const key of ['x', 'y']) input[key] = clamp(data[key], 1);
    if (Number.isFinite(data.yaw)) p.yaw = data.yaw;
    if (Number.isFinite(data.pitch)) p.pitch = clamp(data.pitch, 1.5);
    for (const key of ['aim', 'sprint']) input[key] = data[key] === true;
    input.ads = input.aim ? Math.max(0, clamp(data.ads, 1)) : 0;
    p.luzMano = data.light !== false;
    // Apretar y soltar entre dos cuadros del servidor también cuenta
    for (const key of held) {
      p.pressed[key] = data[key] === true;
      input[key] ||= p.pressed[key];
    }
    this.encarga(p, data.orders);
  }
  encarga(p, orders) {
    if (Array.isArray(orders)) for (const o of orders) {
      if (!Array.isArray(o) || !Number.isSafeInteger(o[0]) || o[0] <= p.recibidas || p.ordenes.length >= MAX_ORDERS) continue;
      p.recibidas = o[0];
      p.ordenes.push(o);
    }
  }
  suelta(p) {
    p.input = emptyP2Input();
    p.pressed = {};
  }
  // La pide el jugador. Dura hasta que vuelva a mandar controles; quedarse callado (cargando, sin red) no cuenta como pausa.
  // orders: lo que ya venía haciendo y termina solo, como una recarga a medias o la dinamita en la mano
  pause(id, orders) {
    const p = this.players.get(id);
    if (!p) return;
    this.encarga(p, orders);
    this.suelta(p);
    p.pausado = true;
  }
  get pausados() { return [...this.players.values()].filter(p => p.pausado).length; }

  piernas(p, players) {
    return {
      time: this.time, boxes: this.world.boxes, w: stats(p.slots[p.cur]), chile: p.perks.has('chile'), maxHp: p.maxHp,
      arrastra: true, ocupado: p.tirador.tiro.mel > .2, horda: this.horde.list, otros: players,
      suelo: q => superficie(this.map.L, q.x, q.z, q.y), suena: (n, o) => this.ruido(p, n, o), calla() {}, sacude() {}, polvo() {},
      cae: n => this.hurtPlayer(p, n, null),
    };
  }

  tick(dt) {
    this.time += dt;
    const players = this.equipo();
    if (!players.length) return;
    const toca = this.cola.filter(e => e.at <= this.time);
    this.cola = this.cola.filter(e => e.at > this.time);
    for (const e of toca) this.como(e.actor, e.f);
    for (const k in this.effects) this.effects[k] = Math.max(0, this.effects[k] - dt);
    this.stun = Math.max(0, this.stun - dt);
    for (const p of players) {
      if (this.time - p.last > .5) this.suelta(p);
      const env = this.piernas(p, players), input = p.input;
      p.disparo.arms.ads = input.ads || 0;
      stepSurvivor(p, input, dt, env);
      p.bebe = Math.max(0, (p.bebe || 0) - dt);
      p.disparo.ojo();
      p.tirador.tiro.update(dt);
      while (p.ordenes.length && !p.disparo.hace(p.ordenes[0])) p.hechas = p.ordenes.shift()[0];
    }
    this.atiende(players, dt);
    for (const p of players) {
      for (const k of held) p.input[k] = !!p.pressed[k];
    }
    if (this.time >= this.flowAt) {
      this.flowAt = this.time + .2;
      for (const p of players) p.nav.flow(p.x, p.z, p.y);
    }
    this.rounds(dt);
    this.horde.tick(dt);
    this.tienda.premios(dt);
    this.tienda.trampas(dt, players, false);
    this.tienda.tambos(players);
    this.world.tick(this, dt);
    this.over = players.every(p => p.down && !p.selfRescue);
  }

  // Lo que cada quien tiene enfrente: comprar, reparar o levantar a un compañero
  atiende(players, dt) {
    for (const p of players) {
      p.reviving = p.helping = 0;
      p.target = null;
      // Un solo ayudante por caído, sin multiplicar el avance por el número de teclas pulsadas.
      if (!p.down) {
        const near = players.filter(q => q.down && dist(p, q) < 2.2).sort((a, b) => dist(p, a) - dist(p, b))[0];
        if (near) {
          p.target = { text: 'Mantén para reanimar', revive: true };
          if (p.input.interact) p.helping = near.id;
        } else if (!p.bebe) {
          const target = p.target = this.tienda.busca(p);
          if (p.input.interact && target?.act && (target.hold || !p.usedF)) this.como(p.id, () => target.act(dt));
        }
      }
      if (!p.input.interact) p.repT = Math.max(0, p.repT - dt);
      p.usedF = p.input.interact;
    }
    for (const p of players) if (p.down) {
      const helper = players.find(q => q.helping === p.id), solo = !helper && p.selfRescue;
      this.como(p.id, () => revive(this, p, helper, !!helper, dt));
      if (solo && !p.down) {
        p.tirador.tiro.explota(p.x, p.y + .5, p.z, 3.4, 90, { k: .6, mio: false });
        this.events.push({ a: 'boom', p: [p.x, p.y + .5, p.z] });
      }
    }
  }

  snapshot() {
    const W = this.world, job = this.tienda.trap;
    const players = this.equipo().map(p => {
      const { id, ack, hechas, hp, down, reviving, money, kills, heads, earned, hit, target } = p;
      p.hit = 0;
      return {
        id, ack, hechas, money, kills, heads, earned, hit, perks: [...p.perks], nadeN: p.nadeN, slots: p.slots, cur: p.cur, light: p.luzMano,
        helping: this.players.get(p.helping)?.revive || 0, recarga: !!p.recarga && this.time - p.recarga.en < p.recarga.seg,
        x: round(p.x), y: round(p.y), z: round(p.z), yaw: round(p.yaw), pitch: round(p.pitch), ey: round(p.ey), vx: round(p.vx), vz: round(p.vz),
        stam: round(p.stam), suelo: p.suelo, moving: p.moving, bar: !!p.bar, hp, down, revive: p.revive, reviving,
        target: target && { text: target.text, cost: target.cost, off: target.off, revive: target.revive, gun: target.gun, hold: target.hold },
      };
    });
    return {
      t: 'state', round: this.round, time: this.time, phase: this.phase, effects: this.effects, players, alive: this.horde.alive,
      events: this.events.splice(0),
      zombies: this.horde.list.map(z => {
        const { name, t, rate, over: o } = z.c.rig;
        return [z.netId, z.id, z.state, round(z.x), round(z.y), round(z.z), round(z.yaw), round(z.scale), name, round(t), round(rate),
          o ? [o.n, o.name, round(o.t), round(o.rate)] : 0, (z.gatea ? 1 : 0) | (z.que > 0 ? 2 : 0)];
      }),
      drops: this.drops.map(d => [d.id, d.k, round(d.x), round(d.y), round(d.z), round(d.t)]),
      drums: W.drums.map(d => d.on), traps: W.traps.map(t => [round(t.t), round(t.cd)]), planks: W.windows.map(w => w.count),
      doors: Object.keys(W.doors).filter(k => W.doors[k].open), power: W.power, valves: W.valves.map(v => v.on), hung: W.guns.map(g => !!g.col),
      box: W.misterio.snapshot(), mill: job && { id: job.id, t: job.t, d: job.d },
    };
  }
}
