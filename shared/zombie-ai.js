import { pushOut, floorAt } from '../src/nav.js';
import { zombieSpeed, zombieHp, bruteHp } from '../src/rules.js';
// Segundos que dura salir de la tierra (clip rise de public/z/anims.json)
export const SALE = 1.9;
const PI = Math.PI, R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), giro = a => Math.atan2(Math.sin(a), Math.cos(a));
export const TIPOS = { villager: { p: 1.2, s: [1.724, -.036, 1.1, 0, .5], o: [[.034, 1.68, .05], [-.034, 1.68, .05]] }, zPxl: { p: 1, s: [1.724, .004, 1, 0, .6], o: [[.033, 1.68, .085], [-.033, 1.68, .085]] }, zSir: { p: 1, s: [1.699, -.004, 1.03, 0, .6], o: [[.033, 1.648, .08], [-.033, 1.648, .08]] }, zWoman: { p: .9, s: [1.609, -.04, .94, 0, .55], o: [[.031, 1.575, .04], [-.031, 1.575, .04]] }, zGrim: { p: .8, h: .96, s: [1.655, -.07, 1.05, .05, .65], o: [[-.022, 1.583, .015], [.04, 1.585, .015]] }, butcher: { p: 0, s: [2, -.104, 1.14, 0, 1], o: [[.035, 1.945, 0], [-.035, 1.945, 0]] } };
const CORRE = [['sprint0', 2.67], ['run1', 1.97], ['run3', 1.83]], TROTA = [['run0', 1.6], ['run2', 1.54], ['run3', 1.83], ['run1', 1.97]], ANDA = [['walk2', .967], ['walk3', .89]], ARRASTRA = [['walk0', .5], ['walk1', .53], ['walk4', .51]];

export function zombieType(r, brute) {
  let id = 'butcher'; if (!brute) { let s = 0; for (const k in TIPOS) s += TIPOS[k].p; s *= Math.random(); for (const k in TIPOS) if (TIPOS[k].p && (s -= TIPOS[k].p) <= 0) { id = k; break; } if (id === 'butcher') id = 'villager'; } const k = brute ? 1 : R(.95, 1.05), v = brute ? 1.15 : zombieSpeed(r) * R(.92, 1.08);
  return { id, k, v };
}
export function walkClip(brute, v) {
  const el = brute ? [['bwalk', .965]] : v > 3 ? CORRE : v > 1.8 ? TROTA : v > .8 ? ANDA : ARRASTRA; return el[Math.random() * el.length | 0];
}

// Todo lo que decide un zombie. El navegador le pone cuerpo (src/zombies.js) y el servidor sólo lleva el reloj de sus clips (server/horde.js).
export class ZombieAI {
  // Cómo nace, sin cuerpo todavía
  nace(w, r, brute) {
    const { id, k, v } = zombieType(r, brute), hp = brute ? bruteHp(r) : zombieHp(r);
    return { id, brute, scale: k, w, x: w.spawn.x, y: 0, z: w.spawn.z, yaw: 0, hp, hp0: hp, v, state: 'sale', t: 0, cd: R(.4), s: R(-1.6, 1.6), d: w.ramp ? -8.5 : -7.5, vy: 0, gm: R(1, 5), pas: R(1), que: 0, ru: R(100), ri: R(.7, 1.25), clip: walkClip(brute, v), sube: !brute && Math.random() < .45 };
  }
  empieza(z) {
    this.lugar(z);
    z.yaw = this.haciaVentana(z);
    if (z.sube) z.c.rig.play('rise', 0, R(1.1, 1.5));
    else { z.state = 'va'; this.anda(z); }
  }
  // Qué hace en este cuadro
  piensa(z, dt) {
    if (z.elec) { z.t -= dt; z.at = null; z.cd = Math.max(z.cd, .4); }
    else if (z.state === 'sale') { if (z.c.rig.done()) { z.state = 'va'; this.anda(z); } }
    else if (z.state === 'va') this.aVentana(z, dt);
    else if (z.state === 'rompe') this.rompe(z, dt);
    else if (z.state === 'trepa') this.trepa(z, dt);
    else if (z.state === 'caza') this.caza(z, dt);
  }
  // Lumbre que trae encima. que: segundos que le quedan. qd: daño cada cuarto de segundo
  quema(z, dt) {
    const vivo = z.state !== 'muere';
    z.que -= dt * (vivo ? 1 : .5);
    if (vivo && (z.qt = (z.qt || 0) - dt) <= 0) { z.qt = .25; this.damage(z, z.qd || 40, { kind: 'fuego', quien: z.quien }); }
  }
  // Devuelve true si cayó. o: kind, head, part, dx, dz, p y quien (el jugador que lo hizo)
  damage(z, dmg, o = {}) {
    if (z.state === 'muere' || this.G.red) return false; // en LAN sólo lastima el servidor
    z.hp -= dmg;
    if (o.quien) z.quien = o.quien;
    this.resiente?.(z, dmg, o);
    if (o.kind === 'blast' && !z.brute && !z.gatea && z.hp > 0 && z.state === 'caza' && dmg > 60 && Math.random() < .75) this.cojo(z);
    if (dmg > 90 && !z.brute) z.aturde = Math.max(z.aturde || 0, .28);
    if (z.hp > 0) return false;
    this.mata(z, o, dmg);
    return true;
  }
  // Sin piernas sigue a rastras
  cojo(z) { z.gatea = true; z.v = Math.min(z.v, 1.15); z.at = null; z.c.rig.over = null; z.c.rig.play('crawl', .3); }
  // Ya no hace nada; el cuerpo lo tira cada quien
  apaga(z) {
    z.fuera = ['va', 'rompe', 'sale', 'trepa'].includes(z.state) && z.y > .1;
    this.alive--;
    z.at = null; z.jala = 0; z.state = 'muere'; z.t = 0; z.vy = 0;
  }
  queueWindows() { const colas = this.colas ||= new Map(); colas.clear(); for (const z of this.list) if (z.state === 'va' || z.state === 'rompe') { let l = colas.get(z.w.id); if (!l) colas.set(z.w.id, l = []); l.push(z); } for (const l of colas.values()) l.sort((a, b) => b.d - a.d).forEach((z, i) => { z.turno = i; }); }
  haciaVentana(z) { const w = z.w; return w.axis === 'x' ? (w.n > 0 ? 0 : PI) : w.n > 0 ? PI / 2 : -PI / 2; }
  // posición según distancia a la ventana (d<0 afuera) y desplazamiento lateral
  lugar(z) { const w = z.w; if (w.axis === 'x') { z.x = w.at + z.s; z.z = w.c + w.n * z.d; } else { z.z = w.at + z.s; z.x = w.c + w.n * z.d; } z.y = w.ramp ? clamp((8.4 + z.d) / 7.45) * w.y : 0; }
  anda(z, k = 1) { const [n, s] = z.clip; z.c.rig.play(n, .28, z.v * k / s * (z.brute ? 1 : 1 / z.scale)); }
  // parado: cada quien con su ritmo y los brazos más o menos caídos
  reposa(z, f) { z.c.rig.play('idle0', f, z.ri, z.ru % 2.3); }
  // ---- afuera ----
  aVentana(z, dt) { const w = z.w, t = z.turno ?? 0, meta = t < 1 ? -.72 : t < 3 ? -.98 : -1.7 - Math.floor((t - 3) / 3) * .75, lat = t < 1 ? 0 : t < 3 ? (t === 1 ? .62 : -.62) : ((t % 3) - 1) * .85, dd = meta - z.d; if (dd > .04) { const k = Math.min(1, dd * 2.2 + .15); z.d += Math.min(dd, z.v * k * dt); z.s += (lat - z.s) * Math.min(1, dt * z.v * .5); this.lugar(z); z.yaw += giro(this.haciaVentana(z) + clamp((lat - z.s) * .4 * w.n * (w.axis === 'x' ? 1 : -1), -.5, .5) - z.yaw) * Math.min(1, dt * 6); this.anda(z, Math.max(.45, k)); } else { z.s += (lat - z.s) * Math.min(1, dt * 3); this.lugar(z); z.yaw += giro(this.haciaVentana(z) - z.yaw) * Math.min(1, dt * 8); if (t < 2) { z.state = 'rompe'; z.t = 0; z.ti = R(.2, .7); this.reposa(z, .25); } else this.reposa(z, .3); } }
  rompe(z, dt) {
    const G = this.G, w = z.w, rig = z.c.rig, p = G.closestPlayer(w.inside.x, w.inside.z, w.y); if ((z.turno ?? 0) > 1) { z.state = 'va'; return; } if (z.jala) { z.jt -= dt; if (z.jala === 1 && z.jt <= 0) { z.jala = 2; z.jt = .55; const pl = G.world.setPlank(w, false); if (pl) G.sound.play('tabla', pl.m); } else if (z.jala === 2 && z.jt <= 0) { z.jala = 0; z.ti = R(.25, 1) / Math.min(1.8, .8 + z.v * .25); this.reposa(z, .2); } return; }
    if (z.at) return; const near = Math.hypot(p.x - w.inside.x, p.z - w.inside.z) < 1.15 && Math.abs(p.y - w.y) < 1.2; if (near && z.cd <= 0 && z.turno === 0) { this.ataca(z, true); return; } if ((z.ti -= dt) > 0) return; if (w.count > 0) { z.jala = 1; const k = z.brute ? 1.8 : R(.95, 1.3); z.jt = .62 / k; rig.play(Math.random() < .5 ? 'tear0' : 'tear1', .15, k); if (z.brute && w.count > 1) G.world.setPlank(w, false); } else if (z.turno === 0 && !(w.ocupa > G.time)) { w.ocupa = G.time + 1; z.state = 'trepa'; z.t = 0; z.d0 = z.d; z.dur = 1.8 / clamp(.75 + z.v * .2, .8, 1.5); rig.play('climb', .12, 54 / 30 / z.dur); }
  }
  trepa(z, dt) { const w = z.w, k = clamp(z.t / z.dur), e = k * k * (3 - 2 * k); z.d = z.d0 + (.95 - z.d0) * e; z.s *= Math.exp(-dt * 6); if (w.axis === 'x') { z.x = w.at + z.s; z.z = w.c + w.n * z.d; } else { z.z = w.at + z.s; z.x = w.c + w.n * z.d; } z.y = w.y; if (k >= 1) { z.state = 'caza'; z.t = 0; this.anda(z); } }
  // ---- adentro ----
  caza(z, dt) {
    const G = this.G, p = G.closestPlayer(z.x, z.z, z.y), N = p.nav || G.nav, B = G.world.boxes, dx = p.x - z.x, dz = p.z - z.z, dy = p.y - z.y, d = Math.hypot(dx, dz), rig = z.c.rig, al = z.brute ? 1.95 : z.gatea ? 1.15 : 1.3; let vel = z.v, ax = 0, az = 0;
    if (G.stun > 0) { ax = -dx / (d || 1); az = -dz / (d || 1); vel *= .5; if (d > 7) vel = 0; }
    else { const lib = d < 7 && Math.abs(dy) < .5 && ((z.lt = (z.lt || 0) - dt) <= 0 ? (z.lt = .2 + R(.1), z.lv = N.los(z.x, z.z, p.x, p.z, z.y, .24)) : z.lv); if (lib) { ax = dx / (d || 1); az = dz / (d || 1); } else { if (!N.sigue(z, dt) && d > .1) { z.ax = dx / d; z.az = dz / d; } ax = z.ax || 0; az = z.az || 0; } }
    if (z.brute && G.stun <= 0) { z.cr = (z.cr ?? 5) - dt; if (z.cr <= 0 && d > 3.5 && d < 14 && z.lv) { z.cr = R(7, 10); z.emb = 2.4; G.sound.play('jefe', z); } if (z.emb > 0) { z.emb -= dt; vel = 5; } }
    if (z.aturde > 0) { z.aturde -= dt; vel *= .15; } if (z.que > 0) vel *= .8; const cerca = d < al && Math.abs(dy) < 1.5; if (cerca && !G.stun) { vel *= d < al * .62 ? 0 : .35; if (z.cd <= 0 && !z.at && !p.down) this.ataca(z); } if (z.at && z.at.fijo) vel = 0;
    // separación
    for (const o of this.list) { if (o === z || o.state !== 'caza') continue; const ex = z.x - o.x, ez = z.z - o.z, q = ex * ex + ez * ez, r = z.brute || o.brute ? .85 : .6; if (q < r * r && q > 1e-6 && Math.abs(o.y - z.y) < 1) { const l = Math.sqrt(q), k = (r - l) / l * 3; z.x += ex * k * dt; z.z += ez * k * dt; } }
    z.vx = (z.vx || 0) + (ax * vel - (z.vx || 0)) * Math.min(1, dt * 7); z.vz = (z.vz || 0) + (az * vel - (z.vz || 0)) * Math.min(1, dt * 7); z.x += z.vx * dt; z.z += z.vz * dt; pushOut(z, z.brute ? .42 : .3, B); const f = floorAt(z.x, z.z, z.y, B); if (z.y > f + .55 || z.vy < 0) { z.vy -= 13 * dt; z.y += z.vy * dt; if (z.y <= f) { z.y = f; if (z.vy < -5) { z.aturde = .5; G.sound.play('caeCuerpo', z); G.fx?.humo(z.x, f + .05, z.z, 3, { e: .2, s0: .2, s1: .8, a: .35 }); } z.vy = 0; } } else z.y += (f - z.y) * Math.min(1, dt * 12);
    const ry = cerca || vel < .1 ? Math.atan2(dx, dz) : Math.atan2(z.vx, z.vz); z.yaw += giro((G.stun > 0 ? Math.atan2(ax, az) : ry) - z.yaw) * Math.min(1, dt * 7); const sp = Math.hypot(z.vx, z.vz); if (z.gatea) rig.play('crawl', .3, clamp(sp / .53, .3, 2.6)); else if (z.brute) z.emb > 0 ? rig.play('brun', .3, 5 / 1.57 * .8) : sp > .25 ? rig.play('bwalk', .3, sp / .965) : this.reposa(z, .3); else if (sp > .22) this.anda(z, Math.max(.35, sp / z.v)); else if (!z.at || !z.at.fijo) this.reposa(z, .25);
    z.pas += sp * dt; if (z.pas > (z.v > 3 ? 1.15 : .72)) { z.pas = 0; if (d < 13) G.sound.play('pisada', z); } if (z.y < -5) this.damage(z, 1e9, {});
  }
  ataca(z, ventana) { const G = this.G, k = z.brute ? 1.15 : R(1.15, 1.45); if (z.brute) { z.c.rig.play('batk', .12, k); z.at = { t: .62 / k, f: 1.25 / k, fijo: true, dmg: 65, al: 2.35 }; } else if (z.gatea) { z.c.rig.upper('catk', .1, k); z.at = { t: .45 / k, f: .95 / k, dmg: 22, al: 1.35 }; } else { const n = Math.random() < .5 ? 'atk0' : 'atk1'; if (ventana || z.v < 2) { z.c.rig.play(n, .12, k); z.at = { t: .42 / k, f: 1 / k, fijo: true, dmg: 34, al: ventana ? 2 : 1.65 }; } else { z.c.rig.upper(n, .1, k); z.at = { t: .42 / k, f: 1 / k, dmg: 34, al: 1.65 }; } } z.at.v = ventana; z.cd = z.brute ? 2 : R(1.05, 1.35); G.sound.play(z.brute ? 'jefeAtaca' : 'ataque', z); }
  golpe(z, dt) { const a = z.at, G = this.G, p = G.closestPlayer(z.x, z.z, z.y); a.t -= dt; a.f -= dt; if (!a.ya && a.t <= 0) { a.ya = true; const dx = p.x - z.x, dz = p.z - z.z, d = Math.hypot(dx, dz), an = Math.abs(giro(Math.atan2(dx, dz) - z.yaw)); if (d < a.al && an < 1.1 && Math.abs(p.y - z.y) < 1.6 && !G.stun) { G.hurtPlayer(p, a.dmg, z); if (z.brute) G.empuja(p, dx / (d || 1) * 7, dz / (d || 1) * 7); } else G.sound.play('aire', z); } if (a.f <= 0) { z.at = null; if (z.state === 'rompe') this.reposa(z, .2); } }
}
