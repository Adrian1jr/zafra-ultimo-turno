import * as X from '../src/rules.js';
const { RULES, WEAPONS, PERKS, DROPS, WALL_PRICE } = X, R = (a, b) => a + Math.random() * (b - a);

export class Shop {
  constructor(G) {
    this.G = G;
    this.trap = null;
  }
  // Da un arma: llena un hueco o cambia la que traes en la mano
  da(id, up = false, guest = null) {
    const G = this.G, owner = guest || G;
    if (owner.slots.length < RULES.maxSlots) owner.cur = owner.slots.length;
    owner.slots[owner.cur] = G.arma(id, up);
    if (guest) { G.equipa(guest); return; }
    G.recargando = false;
    G.tiro.cool = .3;
    G.arms.pon(id, up, true);
    G.luego(4, () => G.limpiaArmas());
    if (WEAPONS[id].pista && !up) G.hud.toast(WEAPONS[id].pista, 5.5); }
  // Reparar como en World at War: la tabla sube, entra de golpe y suena la caja registradora. Cada una paga 10, con tope por turno
  clava(w, dt, guest) {
    const G = this.G, yo = guest || G; if ((yo.repT -= dt) > 0) return; const S = G.sound, q = G.world.setPlank(w, true, guest || G.player); if (!q) return; yo.repT = .85; S.play('tablaFlota', q.m, { alto: 0 }); const tope = X.plankCap(G.round), paga = yo.plankPay < tope; if (paga) { yo.plankPay += RULES.points.plank; G.luego(.2, () => S.play('compra')); }
    q.al = () => { S.play('tablaGolpe', q.m, { alto: 0 }); G.tiembla(.12); if (!paga) return; G.reward(yo, RULES.points.plank); if (yo.plankPay >= tope) G.luego(.9, () => G.hud.toast('Ya no pagan más tablas en este turno')); };
  }
  // Lo que el jugador tiene al alcance; entre dos objetos cercanos gana el que mira más de frente
  busca(guest = null) {
    const G = this.G, p = guest || G.player, W = G.world, S = G.sound, L = W.L, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), c = [], add = (x, z, r, o, y = 0) => { if (Math.abs(p.y - y) > 1.35) return; const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), m = (dx * fx + dz * fz) / (d || 1); if (d < r && m > .3) c.push({ d: d * (1.4 - m), x, y, z, ...o }); };
    const pay = cost => {
      if (!guest) return G.paga(cost);
      if (guest.money < cost) { G.falta(guest, cost); return false; }
      guest.money -= cost;
      return true;
    };
    const closest = () => c.sort((a, b) => (a.off ? 1 : 0) - (b.off ? 1 : 0) || a.d - b.d)[0];
    for (const k in W.doors) { const d = W.doors[k]; if (d.open) continue; const n = L.zones[G.open.has(d.a) ? d.b : d.a].name, e = d.kind === 'debris'; add(d.pos.x, d.pos.z, 2.3, { text: e ? `Quitar el escombro: ${n}` : `Abrir paso a ${n}`, cost: d.cost, act: () => { if (!pay(d.cost)) return; W.openDoor(k); G.open.add(d.a).add(d.b); G.navega(); S.play(e ? 'derrumbe' : 'portonLento', { x: d.pos.x, y: 1, z: d.pos.z }); G.tiembla(.3); } }); }
    const pt = (guest || G).plankPay < X.plankCap(G.round) ? `: +$${RULES.points.plank * (G.effect('double') ? 2 : 1)} cada una` : ''; for (const w of W.windows) if (w.count < 6) add(w.mid.x, w.mid.z, 1.9, { text: 'Mantén para clavar tablas' + pt, hold: true, act: dt => this.clava(w, dt, guest) }, w.y);
    if (W.lever && !W.power) add(W.lever.x, W.lever.z, 2.2, { text: 'Encender la caldera', act: () => { W.setPower(); S.play('switch', { x: W.lever.x, y: 1.6, z: W.lever.z }); G.tiembla(.5); G.luego(.5, () => S.play('breaker', { x: W.lever.x, y: 1.6, z: W.lever.z })); G.luego(1.1, () => { S.corriente?.(); S.play('chispazo', { x: W.lever.x, y: 2.2, z: W.lever.z }); }); G.hud.banner('Hay corriente en el ingenio', '#f0a52c'); if (W.valves.length) G.luego(3.2, () => G.hud.toast(`Abre las ${W.valves.length} válvulas de vapor para mover el Trapiche`, 5)); } });
    for (const v of W.valves) if (!v.on) add(v.x, v.z, 1.9, !W.power ? { text: 'Válvula de vapor. Primero enciende la caldera', off: true } : { text: 'Abrir la válvula de vapor', act: () => { v.on = true; v.gir = 2.2; S.play('valvula', { x: v.x, y: 1.2, z: v.z }); G.luego(1.4, () => { S.play('vapor', { x: v.x, y: 1.4, z: v.z }); G.fx?.humo(v.x, 1.5, v.z, 14, { v: 1.2, vy: 1.2, s0: .12, s1: 1.2, d: 1.8, a: .4, fino: 1, k: 1.3 }); }); const n = W.vapor; G.luego(1.6, () => W.listo ? (S.play('mejora'), G.hud.banner('El Trapiche tiene presión', '#f0a52c')) : G.hud.toast(`Válvula ${n} de ${W.valves.length}`, 2.5)); } });
    const owner = guest || G;
    for (const k in W.perks) {
      const q = W.perks[k], d = PERKS[k];
      if (owner.perks.has(k)) continue;
      if (!q.on && !d.free) {
        add(q.x, q.z, 2.1, { text: `${d.name} necesita corriente. Enciende la caldera`, off: true });
        continue;
      }
      const drink = () => {
        owner.perks.add(k);
        if (guest && k === 'piloncillo') guest.maxHp = RULES.perkHp;
        if (k === 'piloncillo') p.hp = owner.maxHp;
        S.play('trago', guest || undefined);
        if (guest) return;
        G.hud.perks(G);
        this.brindis(k, p);
      };
      add(q.x, q.z, 2.1, {
        text: `${d.name}: ${d.desc.toLowerCase()}`, cost: d.cost,
        act: () => {
          if (guest) {
            if (!guest.bebe && pay(d.cost)) G.bebe(guest, k, drink);
            return;
          }
          if (G.money < d.cost) { pay(d.cost); return; }
          if (!G.arms.lista || !G.arms.bebe(k, drink)) return;
          pay(d.cost);
          G.recargando = false;
          S.play('compra');
          G.luego(.12, () => S.play('destapa'));
        }
      });
    }
    for (const g of W.guns) { const own = (guest || G).slots.find(s => s.id === g.id), pr = WALL_PRICE[g.id], a = own ? own.up ? 4500 : Math.ceil(pr / 20) * 10 : pr; if (own && own.res >= X.stats(own).res) continue; add(g.x, g.z, 1.9, { gun: g.id, text: own ? `Munición de ${X.stats(own).name}` : `Comprar ${WEAPONS[g.id].name}`, cost: a, act: () => { if (!pay(a)) return; W.colgar?.(g); if (own) { own.res = X.stats(own).res; S.play('m_rifle_mag+'); } else this.da(g.id, false, guest); S.play('compra'); } }, g.y); }
    for (const t of W.traps) add(t.x, t.z, 1.8, !W.power ? { text: 'La trampa necesita corriente', off: true } : t.t > 0 ? { text: 'Trampa encendida', off: true } : t.cd > 0 ? { text: `La trampa se enfría: ${Math.ceil(t.cd)} s`, off: true } : { text: 'Encender la trampa eléctrica', cost: RULES.trapCost, act: () => { if (!pay(RULES.trapCost)) return; t.t = RULES.trapTime; S.play('breaker', { x: t.x, y: 1.4, z: t.z }); S.play('chispazo', t.d.pos); t.son = 0; } });
    const M = W.misterio, om = M.opcion(G, guest, pay); if (om) add(M.g.position.x, M.g.position.z, 2.3, om, M.g.position.y);
    if (W.trapiche) {
      const q = L.trapiche, slot = owner.slots[owner.cur], job = this.trap;
      if (job) {
        if (job.t <= 0 && job.owner === guest) add(q.x, q.z, 3, {
          text: `Recoger ${WEAPONS[job.id].up}`,
          act: () => {
            this.da(job.id, true, guest);
            this.trap = null;
            W.trapSlot?.clear();
            S.play('mejora');
          }
        });
      } else add(q.x, q.z, 3, !W.power ? { text: 'El Trapiche necesita corriente. Enciende la caldera', off: true }
        : !W.listo ? { text: `Al Trapiche le falta vapor: ${W.vapor} de ${W.valves.length} válvulas`, off: true }
        : slot.up ? { text: 'Esta arma ya pasó por el Trapiche', off: true }
        : owner.slots.length < 2 ? { text: 'Trae otra arma para no quedarte con las manos vacías', off: true }
        : {
          text: `Pasar ${X.stats(slot).name} por el Trapiche`, cost: RULES.trapicheCost,
          act: () => {
            if (!pay(RULES.trapicheCost)) return;
            owner.slots.splice(owner.cur, 1);
            owner.cur = 0;
            if (guest) G.equipa(guest);
            else { G.recargando = false; G.arms.pon(G.slot.id, G.slot.up); }
            this.trap = { id: slot.id, owner: guest, t: 4.6, d: 4.6 };
            W.trapSlot?.clear();
            const m = G.arms?.muestra(slot.id);
            if (m) W.trapSlot.add(m);
            S.play('molienda', { x: q.x, y: 1.2, z: q.z });
          }
        });
    }
    return closest();
  }
  // Al terminar de beber: el letrero y el vaso que se rompe
  brindis(k, p) {
    const G = this.G, d = PERKS[k];
    G.hud.banner(d.name, d.color);
    G.luego(.45, () => G.sound.play('vidrio', { x: p.x, y: p.y, z: p.z }));
  }
  // Trampas eléctricas encendidas. ve: aquí también se ven y se oyen
  trampas(dt, jugadores, ve) {
    const G = this.G, fx = ve && G.fx;
    for (const t of G.world.traps) {
      if (!(t.t > 0)) continue;
      const P = t.d.pos, en = (o, a, l) => t.eje ? Math.abs(o.x - P.x) < a && Math.abs(o.z - P.z) < l : Math.abs(o.z - P.z) < a && Math.abs(o.x - P.x) < l;
      if (ve && (t.son = (t.son || 0) - dt) <= 0) { t.son = R(.5, 1.1); G.sound.play('chispazo', { x: P.x, y: 1.4, z: P.z }); }
      if ((t.pega = (t.pega || 0) - dt) > 0) continue;
      t.pega = .2;
      for (const z of [...G.horde.list]) if (z.state !== 'muere' && z.state !== 'va' && en(z, .7, 1.4)) {
        if (fx) fx.chispas(z.x, z.y + 1.1, z.z, 8, { v: 3, d: .4, R: 5, G: 6, B: 9 });
        if (z.brute) G.horde.damage(z, z.hp0 * .03, { kind: 'rayo' });
        else { z.sacude = (z.sacude || 0) + 1; z.aturde = .4; if (z.sacude > 2) G.horde.damage(z, 1e9, { kind: 'rayo' }); }
      }
      for (const p of jugadores) if (en(p, .55, 1.3) && Math.abs(p.y) < 1) {
        G.hurtPlayer(p, 24, null);
        if (!G.red) G.empuja(p, p.vx * -1.6, p.vz * -1.6);
        if (fx) fx.luz(2, p.x, p.y + 1.2, p.z, 8, .15, '#a8ccff', 9);
      }
    }
  }
  // El tambo explosivo vuelve a los tres turnos
  tambos(jugadores) {
    const G = this.G;
    if (G.phase === 'break') for (const t of G.world.drums) if (!t.on && G.round >= (t.vuelve || 0) && jugadores.every(p => Math.hypot(t.x - p.x, t.z - p.z) > 3)) this.repone(t);
  }
  repone(t) { t.on = true; t.hp = 60; if (t.g) t.g.visible = true; this.G.world.choques(); }
  // ---- premios ----
  cerca(d, p) { return !p.down && Math.hypot(d.x - p.x, d.z - p.z) < 1.1 && Math.abs(d.y - p.y) < 1.4; }
  // Lo que hace un premio al recogerlo. quien: el jugador que lo tocó
  toma(k, quien = this.G) {
    const G = this.G, d = DROPS[k];
    G.sound.play('bono');
    G.hud.banner(d.name, d.color);
    if (d.time) G.effects[k] = d.time;
    if (k === 'ammo') for (const q of G.equipo()) {
      for (const s of (q.saved || q.player?.saved || q).slots) { const w = X.stats(s); s.res = w.res; s.mag = w.mag; }
      q.nadeN = 4;
    }
    if (k === 'boom') {
      G.sound.play('explosion', null, { v: .9 }); G.sound.aturde?.(.6); G.hud.white(); G.tiembla(1.2);
      for (const z of G.horde.list.filter(z => z.state !== 'muere')) {
        z.que = Math.max(z.que, 2.5); z.qd = .001;
        if (z.brute) G.horde.damage(z, z.hp * .5, { kind: 'boom', quien }); else G.luego(R(0, .7), () => G.horde.damage(z, 1e9, { kind: 'boom', quien }));
      }
      G.reward(quien, 400);
    }
    if (k === 'repair') {
      let n = 0; for (const w of G.world.windows) while (G.world.setPlank(w, true, w.mid)) n++;
      for (let i = 0; i < Math.min(5, n); i++) G.luego(.45 + i * .12, () => G.sound.play(i ? 'clava' : 'tablaGolpe'));
      G.reward(quien, 200);
    }
  }
}
