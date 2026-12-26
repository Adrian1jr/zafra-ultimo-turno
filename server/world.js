import { box, colliders, doorBox, doorPos, windows } from '../src/level.js';
import { Boxes } from '../src/nav.js';
import { RULES, WEAPONS, MITICAS, misterioPick, osoSale } from '../src/rules.js';

// La caja sin dibujarla: mismos pasos y tiempos que src/misterio.js. Cada navegador hace la función completa a partir de snapshot()
const GIRA = 4.81, OFERTA = 12, CIERRA = 1.5, OSO = 8.5;
class MysteryBox {
  constructor(sites) {
    this.sites = sites;
    this.g = { position: sites[0] };
    this.n = this.en = this.sig = this.uses = this.moves = this.misses = 0;
    this.pasa('lista');
  }
  pasa(e) {
    this.estado = e;
    this.t = 0;
    if (e === 'lista') this.owner = this.id = null;
  }
  close() { if (this.estado === 'gira' || this.estado === 'oferta') this.pasa('cierra'); }

  opcion(G, player, pay) {
    if (this.estado === 'lista') return {
      text: 'Abrir la caja misteriosa: arma al azar', cost: RULES.misterioCost,
      act: () => {
        if (!pay(RULES.misterioCost)) return;
        G.sound.play('compra');
        this.uses++;
        this.n++;
        this.owner = player;
        const oso = this.sites.length > 1 && osoSale(this.uses, this.moves);
        this.id = oso ? null : misterioPick(player.slots.map(s => s.id), Math.random(), this.misses);
        if (oso) this.sig = (this.en + 1 + Math.floor(Math.random() * (this.sites.length - 1))) % this.sites.length;
        else this.misses = MITICAS.includes(this.id) ? 0 : this.misses + 1;
        this.pasa('gira');
      },
    };
    if (this.estado !== 'oferta' || this.owner !== player) return null;
    return {
      text: 'Tomar ' + WEAPONS[this.id].name,
      act: () => { G.tienda.da(this.id, false, player); this.close(); },
    };
  }

  tick(dt) {
    this.t += dt;
    if (this.estado === 'gira' && this.t >= GIRA) {
      if (this.id) return this.pasa('oferta');
      this.owner.money += RULES.misterioCost;
      this.pasa('oso');
    } else if (this.estado === 'oferta' && this.t > OFERTA) this.pasa('cierra');
    else if (this.estado === 'cierra' && this.t > CIERRA) this.pasa('lista');
    else if (this.estado === 'oso' && this.t > OSO) {
      this.en = this.sig;
      this.g.position = this.sites[this.en];
      this.moves++;
      this.uses = 0;
      this.pasa('lista');
    }
  }
  snapshot() { return { n: this.n, en: this.en, sig: this.sig, e: this.estado, t: this.t, id: this.id, de: this.owner?.id }; }
}

// Misma geometría de colisión que World, sin mallas, texturas ni WebGL.
export class World {
  constructor(L) {
    this.L = L;
    this.base = colliders(L);
    this.windows = windows(L).map(w => ({ ...w, count: 6 }));
    this.doors = Object.fromEntries(L.doors.map(d => [d.id, { ...d, pos: doorPos(d), box: doorBox(L, d) }]));
    this.guns = L.guns.map(g => ({ ...g }));
    this.vuela = [];
    this.power = L.power === 'none';
    this.lever = L.switch;
    this.perks = Object.fromEntries(L.perks.map(p => [p.id, { ...p, on: this.power }]));
    this.valves = L.valves.map(v => ({ ...v, on: false }));
    this.traps = L.traps.map(t => ({ ...t, d: this.doors[t.door], eje: this.doors[t.door].axis === 'z', t: 0, cd: 0 }));
    this.trapiche = L.trapiche;
    this.drums = L.drums.map(d => ({ ...d, y: d.y || 0, on: true, hp: 60,
      box: box(d.x, d.z, .56, .56, .88, d.y || 0, { drum: 1 }) }));
    for (const d of this.drums) d.box.drum = d;
    this.misterio = new MysteryBox(L.misterio);
    this.rebuild();
  }

  get vapor() { return this.valves.filter(v => v.on).length; }
  get listo() { return this.power && this.vapor === this.valves.length; }
  setPower() { this.power = true; for (const p of Object.values(this.perks)) p.on = true; }
  openDoor(key) { this.doors[key].open = true; this.rebuild(); }
  rebuild() {
    this.colliders = [...this.base, ...Object.values(this.doors).filter(d => !d.open).map(d => d.box),
      ...this.drums.filter(d => d.on).map(d => d.box)];
    this.boxes = new Boxes(this.colliders);
  }
  setPlank(w, add) {
    if (add ? w.count >= 6 : w.count <= 0) return null;
    w.count += add ? 1 : -1;
    const plank = { m: w.mid, t: 0, al: null, de: this.quien?.() };
    if (add) this.vuela.push(plank);
    return plank;
  }

  colgar(g) { g.col = true; }
  revienta(d) { d.on = false; this.rebuild(); }
  choques() { this.rebuild(); }

  tick(G, dt) {
    this.misterio.tick(dt);
    // La tabla entra a los .46 s, cuando cae el golpe
    for (const p of this.vuela) if ((p.t += dt) >= .46 && p.al) G.como(p.de, p.al);
    this.vuela = this.vuela.filter(p => p.t < .46);
    const mill = G.tienda.trap;
    if (mill?.t > 0) mill.t -= dt;
    for (const t of this.traps) {
      if (t.t > 0) { if ((t.t -= dt) <= 0) t.cd = 45; } else t.cd = Math.max(0, t.cd - dt);
    }
  }
}
