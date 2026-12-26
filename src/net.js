// Red local. La partida corre aquí igual que en un jugador (Game.update) y esta clase es su autoridad: G.red.
// Lo tuyo —moverte, mirar, disparar, recargar— pasa al momento y se manda como controles y órdenes. El servidor (server/match.js) hace lo mismo
// con el mismo código, y con sus fotos se corrige vida, dinero, munición y posición. Horda, turnos, compras y premios sólo vienen de allá.
import { Vector3 } from 'three';
import { WEAPONS, DROPS } from './rules.js';
import { ENERGIA } from './mecanismos.js';
import { t } from './i18n.js';
import { Companero } from './companero.js';
import { downPlayer } from '../shared/survivor.js';
import { PROTOCOL, MAX_ORDERS, SNAPSHOT_RATE, clamp, replay } from '../shared/protocol.js';

const cajaLista = () => ({ en: 0, sig: 0 });
export class LanNet {
  constructor(onEvent) {
    this.onEvent = onEvent;
    this.equipo = new Map();
    this.close();
  }

  // ---- conexión ----
  connect() {
    this.close();
    const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = this.ws = new WebSocket(scheme + '//' + location.host + '/lan', PROTOCOL);
    const timeout = setTimeout(() => {
      if (this.ws === ws && ws.readyState === WebSocket.CONNECTING) ws.close();
    }, 15000);
    ws.onopen = () => clearTimeout(timeout);
    ws.onclose = e => {
      clearTimeout(timeout);
      if (this.ws === ws) this.onEvent({ t: 'disconnect', code: e.code });
    };
    ws.onmessage = e => { if (this.ws === ws) this.llega(JSON.parse(e.data)); };
  }
  llega(msg) {
    if (msg.t === 'welcome') this.id = msg.id;
    if (msg.t === 'lobby') this.lobby = msg;
    if (msg.t === 'pause') this.pausas = msg;
    if (msg.t !== 'state') return this.onEvent(msg);
    if (!this.running) return;
    this.fotos.push(msg);
    // Con la pestaña escondida nadie las está viendo: se guarda la última y al volver todo se acomoda sin repetir lo que pasó
    if (this.fotos.length > SNAPSHOT_RATE / 2) {
      this.fotos = [msg];
      this.salto = true;
    }
  }
  get host() { return !!this.id && this.lobby?.host === this.id; }
  send(msg) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg)); }
  close() {
    this.ws?.close();
    this.ws = this.lobby = this.id = null;
    // Corren toda la conexión: un paquete viejo que llegue tarde a una partida reiniciada no puede tapar a los nuevos
    this.sequence = this.numero = 0;
    this.resetMatch();
  }
  resetMatch() {
    for (const q of this.equipo.values()) q.quita();
    this.equipo.clear();
    this.running = false;
    this.pausas = null; // cuántos están en pausa, según el servidor
    this.salto = true; // la primera foto se acomoda de golpe
    this.fotos = [];
    this.yo = this.blanco = null;
    this.caja = cajaLista();
    this.cajaN = this.ayuda = this.espera = 0;
    this.lapso = 1 / SNAPSHOT_RATE;
    this.desde = 0;
    this.ordenes = []; // sin confirmar
    this.porMandar = [];
    this.toques = {};
    this.pasos = [];
    this.horda = new Map();
    this.premios = new Map();
  }

  // ---- lo que la partida le pregunta a su autoridad ----
  // Algo que acabas de hacer. Aquí ya pasó; al servidor le llega numerado y en orden
  orden(...o) {
    const n = [++this.numero, ...o];
    this.ordenes.push(n);
    this.porMandar.push(n);
  }
  get otros() { return [...this.equipo.values()].filter(q => !q.p.down).map(q => q.p); }
  cercano(x, z, y = 0) {
    let b = this.G.player, m = Infinity;
    for (const p of [this.G.player, ...[...this.equipo.values()].map(q => q.p)]) {
      const d = Math.hypot(p.x - x, p.z - z, (p.y - y) * 3) + (p.down ? 1000 : 0);
      if (d < m) { m = d; b = p; }
    }
    return b;
  }

  pausa() { this.send({ t: 'pause', orders: this.porMandar.splice(0, MAX_ORDERS) }); }
  // Con todos en pausa el servidor no corre nada
  get detenida() { return !!this.pausas?.paused && this.pausas.paused === this.pausas.total; }
  // Estás en pausa y alguien más sigue jugando: detrás del menú la partida se sigue viendo
  get detras() { return this.running && this.G?.state === 'pause' && !this.detenida; }

  // ---- mandar: después de mover la partida ----
  envia(G, dt) {
    // En pausa no van controles, porque eso la quita
    if (G.state === 'pause') { if (this.porMandar.length) this.pausa(); return; }
    const k = G.keys, m = G.mouse, p = G.player, T = this.toques, nuevas = this.porMandar;
    // Lo que aprietes entre dos envíos también cuenta
    T.jump ||= !!k.Space;
    T.fire ||= m.l;
    T.interact ||= !!k.KeyF;
    this.espera += dt;
    if (this.espera < .015 && !nuevas.length) return;
    this.espera = 0;
    const d = {
      sequence: ++this.sequence,
      x: clamp((k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0) + G.eje.x, 1), y: clamp((k.KeyS ? 1 : 0) - (k.KeyW ? 1 : 0) + G.eje.y, 1),
      yaw: p.yaw, pitch: p.pitch, aim: m.r, ads: Math.round(G.arms.ads * 100) / 100, sprint: !!k.ShiftLeft || G.eje.corre, light: G.luzMano,
      ...T, orders: nuevas.splice(0, MAX_ORDERS),
    };
    this.toques = {};
    this.pasos.push({ n: d.sequence, x: p.x, y: p.y, z: p.z, suelo: p.suelo });
    if (this.pasos.length > 240) this.pasos.shift();
    this.send({ t: 'input', d });
  }

  // ---- recibir: antes de mover la partida ----
  recibe(G, dt) {
    this.G = G;
    this.desde += dt;
    if (this.fotos.length) {
      const fotos = this.fotos.splice(0), S = fotos.at(-1), yo = S.players.find(p => p.id === this.id);
      if (yo) {
        const salto = this.salto;
        this.salto = false;
        this.lapso += (Math.min(.1, this.desde) - this.lapso) * .15;
        this.desde = 0;
        this.companeros(G, S.players);
        if (!salto) for (const f of fotos) for (const e of f.events) if ((!e.id || e.id === this.id || e.a) && e.menos !== this.id) this.pasa(G, e);
        this.mundo(G, S, salto);
        this.zombies(G, S.zombies);
        this.jugador(G, S, yo, salto);
      }
    }
    for (const q of this.equipo.values()) q.update(dt);
    this.lampara(G);
  }
  // Un poco más de lo que hay entre fotos: si una se atrasa, nadie se congela
  get dura() { return Math.max(1 / SNAPSHOT_RATE, this.lapso) * 1.25; }

  jugador(G, S, s, salto) {
    const p = G.player;
    const caido = p.down;
    this.yo = s;
    this.ordenes = this.ordenes.filter(o => o[0] > s.hechas);
    Object.assign(G, { phase: S.phase, effects: { ...S.effects }, kills: s.kills, heads: s.heads, earned: s.earned });
    if (salto && S.round && S.round !== G.round) G.hud.round(S.round);
    G.round = S.round;
    if (s.money !== G.money) {
      const n = s.money - G.money;
      G.money = s.money;
      G.hud.pop(n);
      if (n >= 50) G.sound.play('moneda');
    }
    if (s.down && !p.down) {
      this.ordenes = [];
      downPlayer(G, p);
      G.hud.perks(G);
    } else if (!s.down && p.down) p.down = 0;
    if (G.perks.size !== s.perks.length || s.perks.some(k => !G.perks.has(k))) {
      G.perks = new Set(s.perks);
      G.hud.perks(G);
    }
    Object.assign(p, { hp: s.hp, revive: s.revive, reviving: s.reviving });
    p.stam += (s.stam - p.stam) * (salto ? 1 : .08);
    this.ayuda = s.helping;
    if (s.hit) G.hud.hit(true, false);
    this.inventario(G, s, caido);
    this.posicion(p, s, salto);
    // Con F el servidor compra, abre, repara o reanima. act sólo avisa que hay algo que hacer
    this.blanco = s.target && { ...s.target, text: t(s.target.text), act: s.target.off ? undefined : () => {} };
  }
  // Lo que confirmó el servidor más lo que todavía va en camino. Así la munición no brinca y las compras aparecen solas
  inventario(G, s, caido) {
    const inv = replay({ slots: s.slots.map(q => ({ ...q })), cur: s.cur, nadeN: s.nadeN }, this.ordenes);
    const antes = G.slot, tenia = G.slots;
    const igual = (a, b) => a && a.id === b.id && a.up === b.up;
    G.slots = inv.slots.map((q, i) => {
      const o = igual(tenia[i], q) ? tenia[i] : tenia.find(o => igual(o, q));
      return o ? Object.assign(o, q) : q;
    });
    G.cur = inv.cur;
    G.nadeN = inv.nadeN;
    const q = G.slot;
    if (q === antes) return;
    const nueva = !tenia.includes(q);
    G.recargando = false;
    G.tiro.cool = .3;
    G.arms.pon(q.id, q.up, nueva);
    if (!nueva) return;
    G.luego(4, () => G.limpiaArmas());
    if (WEAPONS[q.id].pista && !q.up && !caido) G.hud.toast(WEAPONS[q.id].pista, 5.5);
  }
  // Compara dónde estabas al mandar ese paso con dónde te puso el servidor. Lo chico se corrige sin que se note
  posicion(p, s, salto) {
    if (salto) {
      Object.assign(p, { x: s.x, y: s.y, z: s.z, ey: s.y });
      this.pasos = [];
      return;
    }
    // En pausa no mandas pasos que comparar: el servidor te lleva
    if (this.G.state === 'pause') {
      this.pasos = [];
      const x = s.x - p.x, z = s.z - p.z, k = Math.hypot(x, z) > 1.2 ? 1 : .25;
      p.x += x * k; p.z += z * k;
      if (s.suelo && p.suelo && Math.abs(s.y - p.y) > .6) p.y = p.ey = s.y;
      return;
    }
    while (this.pasos.length && this.pasos[0].n < s.ack) this.pasos.shift();
    const h = this.pasos[0];
    if (h?.n !== s.ack) return;
    const x = s.x - h.x, z = s.z - h.z, d = Math.hypot(x, z), y = s.suelo && h.suelo && Math.abs(s.y - h.y) > .6 ? s.y - h.y : 0;
    const k = d > 1.2 || y ? 1 : d > .12 ? .15 : .03;
    if (k === 1) p.ey += y;
    for (const q of [p, ...this.pasos]) { q.x += x * k; q.z += z * k; q.y += y; }
  }

  // ---- horda ----
  zombies(G, filas) {
    const H = G.horde, vistos = new Set();
    for (const f of filas) {
      vistos.add(f[0]);
      const z = this.horda.get(f[0]);
      if (z) H.foto(z, f, this.dura);
      else this.horda.set(f[0], H.aparece(f));
    }
    // Se fue sin que lo viéramos caer
    for (const [id, z] of this.horda) if (!vistos.has(id)) {
      this.horda.delete(id);
      H.quita(H.list.indexOf(z));
      H.alive--;
    }
  }
  muere(G, e) {
    const z = this.horda.get(e.z);
    if (!z) return;
    this.horda.delete(e.z);
    Object.assign(z, { x: e.x, y: e.y, z: e.q, yaw: e.yaw, hp: 0, red: null });
    const o = { kind: e.kind, head: e.head, part: e.part, dx: e.dx, dz: e.dz, f: e.f, p: e.p && new Vector3(...e.p), c: ENERGIA[e.kind]?.[e.up ? 1 : 0] };
    G.horde.resiente(z, e.dmg, o);
    G.horde.mata(z, o, e.dmg);
  }

  // ---- mapa ----
  mundo(G, S, salto) {
    const W = G.world, F = G.tienda;
    for (const k of S.doors) if (!W.doors[k].open) {
      W.openDoor(k);
      G.open.add(W.doors[k].a).add(W.doors[k].b);
    }
    W.windows.forEach((w, i) => {
      while (w.count !== S.planks[i] && W.setPlank(w, S.planks[i] > w.count, this.cercano(w.mid.x, w.mid.z, w.y))) {}
    });
    W.drums.forEach((d, i) => {
      if (!d.on && S.drums[i]) F.repone(d);
      else if (d.on && !S.drums[i]) salto ? W.revienta(d) : G.tiro.tambo(d, true);
    });
    W.traps.forEach((q, i) => {
      const [on, cd] = S.traps[i];
      if (on > 0) q.t = on;
      else if (q.t > 0) q.t = 1e-6; // el siguiente cuadro la apaga con todo y sus rayos
      else q.cd = cd;
    });
    if (S.power && !W.power) {
      W.setPower();
      G.luego(1.1, () => G.sound.corriente());
    }
    W.valves.forEach((v, i) => {
      if (v.on || !S.valves[i]) return;
      v.on = true;
      v.gir = 2.2;
      G.luego(1.4, () => G.fx.humo(v.x, 1.5, v.z, 14, { v: 1.2, vy: 1.2, s0: .12, s1: 1.2, d: 1.8, a: .4, fino: 1, k: 1.3 }));
    });
    W.guns.forEach((g, i) => { if (S.hung[i]) W.colgar(g); });
    this.misterio(G, S.box);
    this.trapiche(G, S.mill);
    this.sueltos(G, S.drops);
  }
  // La función completa la da src/misterio.js. Del servidor sólo sale qué arma toca, de quién es y cuándo se la llevaron
  misterio(G, b) {
    const M = G.world.misterio, mio = b.de === this.id;
    this.caja = b;
    if (b.n !== this.cajaN) {
      this.cajaN = b.n;
      if (b.e === 'gira') {
        if (M.en !== b.en) M.mover(b.en, false);
        M.gira(G, b.id || 'oso', mio ? null : { slots: [] });
        M.cobro = mio ? 1 : 0;
        return;
      }
    }
    if ((b.e === 'cierra' || b.e === 'lista') && M.estado === 'oferta') M.cierra();
    if (b.e !== 'oso' && M.estado === 'lista' && M.en !== b.en) M.mover(b.en, false);
  }
  trapiche(G, job) {
    const F = G.tienda, W = G.world, q = F.trap;
    if (!W.trapiche) return;
    if (!job) {
      if (q) { F.trap = null; W.trapSlot.clear(); }
      return;
    }
    if (q?.id === job.id && (q.t > 0 || job.t <= .5)) return;
    F.trap = { ...job };
    W.trapSlot.clear();
    const m = G.arms.muestra(job.id);
    if (m) W.trapSlot.add(m);
  }
  sueltos(G, filas) {
    const F = G.tienda, hay = new Set();
    for (const [id, k, x, y, z, seg] of filas) {
      hay.add(id);
      if (!Object.hasOwn(DROPS, k)) continue;
      if (!this.premios.has(id)) this.premios.set(id, F.premio(k, x, y, z));
      this.premios.get(id).t = seg;
    }
    for (const [id, d] of this.premios) if (!hay.has(id)) {
      this.premios.delete(id);
      F.quitaPremio(F.premios.indexOf(d));
    }
  }

  // ---- compañeros ----
  companeros(G, lista) {
    for (const s of lista) {
      if (s.id === this.id) continue;
      if (!this.equipo.has(s.id)) this.equipo.set(s.id, new Companero(G, s));
      this.equipo.get(s.id).foto(s, this.dura);
    }
    for (const [id, q] of this.equipo) if (!lista.some(s => s.id === id)) {
      q.quita();
      this.equipo.delete(id);
    }
  }
  // La segunda linterna del juego la usa el compañero más cercano que la traiga encendida
  lampara(G) {
    const L = G.linterna2, c = G.cam.position;
    const q = [...this.equipo.values()].filter(q => q.luz && !q.p.down).sort((a, b) => a.vista.cam.position.distanceTo(c) - b.vista.cam.position.distanceTo(c))[0];
    L.intensity = q ? 11 : 0;
    if (!q) return;
    const m = q.vista.cam.matrixWorld;
    L.position.set(.15, -.16, -.35).applyMatrix4(m);
    L.target.position.set(0, -.05, -8).applyMatrix4(m);
    L.target.updateMatrixWorld();
  }

  // ---- avisos: lo que pasó entre una foto y otra ----
  pasa(G, e) {
    const S = G.sound, H = G.hud, mio = e.id === this.id, q = this.equipo.get(e.id);
    if (e.s) {
      if (!e.o.mus) return S.play(e.s, e.p && { x: e.p[0], y: e.p[1], z: e.p[2] }, e.o);
      S.calla(G.musT, .4);
      G.musT = S.play(e.s, null, e.o);
      return;
    }
    if (e.h) {
      if (e.h === 'white') S.aturde(.6);
      return H[e.h](...e.v.map(v => t(v)));
    }
    const golpe = n => q?.voz.play('hueso', null, { v: Math.max(.4, Math.min(1, n / 34)) });
    if (e.a === 'tiembla') { if (mio || !e.id) G.tiembla(e.n); }
    else if (e.a === 'muere') this.muere(G, e);
    else if (e.a === 'tiro') q?.dispara(e);
    else if (e.a === 'tajo') q?.acuchilla();
    else if (e.a === 'lanza') q?.lanza(e);
    else if (e.a === 'hurt') mio ? G.duele(e.n, e.from && { x: e.from[0], z: e.from[1] }) : golpe(e.n);
    else if (e.a === 'boom') G.tiro.explota(...e.p, 3.4, 0, { k: .6, ajena: true });
    else if (e.a === 'down') {
      S.play('caeCuerpo', mio ? null : q?.p, { alto: 0 });
      if (!mio) return H.toast('P' + e.id + ' · ' + t('Tu compañero necesita ayuda'), 3);
      if (e.mezcal) S.play('campana', null, { v: 1.2, tono: .7 });
      H.toast(t(e.mezcal ? 'El mezcal te levanta. Perdiste tus tragos' : 'Caído · puedes arrastrarte y disparar'), e.mezcal ? 4 : 2);
    } else if (!mio) return;
    else if (e.a === 'empuja') G.empuja(G.player, e.x, e.z);
    else if (e.a === 'falta') {
      S.play('no');
      H.toast('Te faltan $' + e.n);
    } else if (e.a === 'bebe') this.bebe(G, e.k);
  }
  bebe(G, k) {
    const S = G.sound, p = G.player;
    S.play('compra');
    G.luego(.12, () => S.play('destapa'));
    G.recargando = false;
    G.arms.bebe(k, () => {
      S.play('trago');
      G.tienda.brindis(k, p);
    });
  }

  // Todos cayeron: el mismo final que en un jugador, con los resultados del servidor
  termina(G, msg) {
    const { kills, earned, heads } = msg.results.find(p => p.id === this.id) || {};
    this.running = false;
    this.fotos = [];
    Object.assign(G, { round: msg.round, kills, earned, heads });
    for (const z of this.horda.values()) {
      z.red = null;
      G.horde.reposa(z, .4);
    }
    for (const q of this.equipo.values()) q.tiro.reset();
    G.player.hp = 0;
    G.player.reviving = this.ayuda = 0;
    G.linterna2.intensity = 0;
    G.acaba();
  }
}
