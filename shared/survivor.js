import * as X from '../src/rules.js';
import { pushOut, floorAt } from '../src/nav.js';
import { AJUSTE } from '../src/retroceso.js';
const { RULES } = X;
const RAD = .3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createP2State(spawn, arma) {
  return {
    x: spawn.x + 1.1,
    y: spawn.y || 0,
    z: spawn.z,
    vx: 0,
    vz: 0,
    vy: 0,
    yaw: spawn.yaw,
    pitch: 0,
    hp: RULES.playerHp,
    maxHp: RULES.playerHp,
    perks: new Set(),
    hurtT: 9,
    stam: 1,
    tired: false,
    down: 0,
    revive: 0,
    step: 0,
    tilt: 0,
    suelo: true,
    ey: spawn.y || 0,
    dip: 0,
    salto: false,
    bar: null,
    corrio: -9,
    barN: 0,
    barQ: 0,
    sprint: false,
    moving: 0,
    luzMano: true,
    slots: [arma('pistolB')],
    cur: 0,
    nadeN: 2,
    money: RULES.startMoney,
    earned: 0,
    kills: 0,
    heads: 0,
    held: false,
    plankPay: 0,
    repT: 0,
    hitT: 0,
    hitKill: false,
    hitHead: false,
  };
}

export function emptyP2Input() {
  return {
    x: 0, y: 0, gx: 0, gy: 0,
    fire: false, aim: false, jump: false, sprint: false,
    reload: false, swap: false, knife: false, nade: false,
    light: false, interact: false,
  };
}

export function downPlayer(G, p) {
  const owner = p === G.player ? G : p;
  p.saved = { slots: owner.slots, cur: owner.cur };
  owner.slots = [G.arma('pistolB')];
  owner.cur = 0;
  p.autoRevive = owner.perks.has('mezcal') ? 3.6 : 0;
  p.selfRescue = !!p.autoRevive;
  owner.perks.clear();
  Object.assign(p, { down: 1, hp: 0, revive: 0, bar: null, held: false, target: null });
  if (owner === G) {
    G.recargando = false;
    G.arms.cancelaOtra();
    G.arms.pon('pistolB', false, true);
  } else {
    p.maxHp = RULES.playerHp;
    p.brazos?.suelta();
  }
}

export function revive(G, fallen, helper, interact, dt) {
  const near = helper && Math.hypot(helper.x - fallen.x, helper.y - fallen.y, helper.z - fallen.z) < 2.2;
  const helping = fallen.down && near && !helper.down && interact;
  if (helper) helper.reviving = 0;
  if (!fallen.down) return;
  fallen.revive = helping ? fallen.revive + dt : 0;
  if (helping) helper.reviving = Math.min(1, fallen.revive * 5) * (.9 + .1 * Math.sin(fallen.revive * 13));
  if (fallen.autoRevive > 0) fallen.autoRevive = Math.max(0, fallen.autoRevive - dt);
  if (fallen.revive < 1.6 && !(fallen.autoRevive === 0 && fallen.selfRescue)) return;
  const owner = fallen === G.player ? G : fallen;
  Object.assign(owner, fallen.saved);
  Object.assign(fallen, { down: 0, hp: owner.maxHp, revive: 0, saved: null, selfRescue: false });
  if (helper) helper.reviving = 0;
  if (owner === G) {
    G.recargando = false;
    G.arms.pon(G.slot.id, G.slot.up, true);
  }
  G.sound.play('trago');
  G.hud.toast('¡Reanimado!', 2.2);
}

// Un solo movimiento para todos: un jugador, pantalla dividida, predicción del cliente LAN y servidor.
// inp: x, y, aim, fire, sprint, jump. ads: qué tan arriba va la mira, de 0 a 1.
// env: lo que cambia según quién lo llama:
//   time, boxes, w (arma), chile, maxHp, arrastra (se puede mover caído), ocupado (acuchillando), horda, otros,
//   suelo(p) → superficie, suena(nombre, opciones), calla(voz, t), sacude(k), polvo(b), cae(daño)
export function stepSurvivor(p, inp, dt, env) {
  const { boxes: B, w, chile } = env;
  let { x, y } = inp;
  const l = Math.hypot(x, y);
  p.sprint = !!(inp.sprint && y < 0 && l && !inp.aim && !inp.fire && p.stam > .02 && !p.tired && !env.ocupado && !p.down && !p.bar);
  if (p.sprint) p.corrio = env.time;
  p.moving = p.down ? (env.arrastra ? .24 * Math.min(1, l) : 0) : p.sprint ? 1 : Math.min(1, l); // con la palanca a medias caminas despacio
  if ((p.sprint || p.bar) && !chile) {
    p.stam -= dt / 5;
    if (p.stam <= .02) p.tired = true;
  } else p.stam = Math.min(1, p.stam + dt / 3);
  if (p.stam > .35) p.tired = false;

  const v = (p.sprint ? 6.4 : inp.aim && inp.ads > .3 ? 2.7 : 4.4) * w.weight * (chile ? 1.12 : 1) * p.moving;
  const f = 1 - Math.exp(-dt * (p.suelo ? 12 : 3));
  let tx = 0, tz = 0;
  if (l) {
    x /= l; y /= l;
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
    tx = (x * c + y * s) * v;
    tz = (-x * s + y * c) * v;
  }
  p.vx += (tx - p.vx) * f;
  p.vz += (tz - p.vz) * f;
  const b = p.bar, x0 = p.x, z0 = p.z;
  if (b) desliza(p, b, dt, x, y);

  if (!p.down || env.arrastra) {
    const n = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vz) * dt / .12));
    for (let i = 0; i < n; i++) {
      p.x += p.vx * dt / n;
      p.z += p.vz * dt / n;
      pushOut(p, RAD, B, true);
    }
    for (const z of env.horda || []) {
      if (z.state !== 'caza' || Math.abs(z.y - p.y) > 1.3) continue;
      const dx = p.x - z.x, dz = p.z - z.z, d = Math.hypot(dx, dz), r = z.brute ? .8 : z.gatea ? .4 : .56;
      if (d < r && d > 1e-3) {
        const q = (r - d) / d;
        p.x += dx * q * .6; p.z += dz * q * .6;
        z.x -= dx * q * .4; z.z -= dz * q * .4;
        pushOut(p, RAD, B, true);
      }
    }
    for (const q of env.otros || []) if (p !== q && Math.abs(p.y - q.y) < 1.3) {
      const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
      if (d < .65 && d > 1e-3) {
        const push = (.65 - d) * .5 / d;
        p.x += dx * push; p.z += dz * push;
        q.x -= dx * push; q.z -= dz * push;
        pushOut(p, RAD, B, true);
        pushOut(q, RAD, B, true);
      }
    }
  }

  const fl = floorAt(p.x, p.z, p.y, B);
  if (p.suelo) {
    if (inp.jump && !p.down && !p.salto) {
      p.vy = 4.6; p.suelo = false; p.salto = true;
      env.suena('p_' + env.suelo(p), { v: .8 });
    } else if (fl < p.y - .6) { p.suelo = false; p.vy = 0; } else p.y = fl;
  }
  if (!inp.jump) p.salto = false;
  if (!p.suelo) {
    p.vy -= 14 * dt;
    p.y += p.vy * dt;
    if (p.y <= fl) {
      p.y = fl; p.suelo = true; p.dip = Math.min(.24, -p.vy * .028);
      env.suena('salto', { v: clamp(-p.vy / 6, .3, 1.2) });
      if (p.vy < -9) env.cae((-p.vy - 9) * 7);
      p.vy = 0;
    }
  }
  if (b) roza(p, b, dt, x0, z0, env);
  else if (p.suelo && p.barQ > env.time) barre(p, env);

  p.ey = p.suelo ? p.ey + (p.y - p.ey) * Math.min(1, dt * 13) : p.y + (p.ey - p.y) * Math.exp(-dt * 13);
  p.dip *= Math.exp(-dt * 7);
  const sp = Math.hypot(p.vx, p.vz);
  if (p.moving && p.suelo && !p.bar) {
    p.step += sp * dt;
    if (p.step > (p.sprint ? 2.35 : 1.95)) {
      p.step = 0;
      env.suena('p_' + env.suelo(p), { v: p.sprint ? 1.15 : inp.ads > .5 ? .5 : .85 });
    }
  }
  p.hurtT += dt;
  if (!p.down && p.hurtT > RULES.regenDelay && p.hp < env.maxHp) p.hp = Math.min(env.maxHp, p.hp + RULES.regenRate * dt);
  p.tilt *= Math.exp(-dt * 7);
}

// ---------- barrida ----------
// Como en Call of Duty: si vienes corriendo, te lanzas al piso. Sales más rápido que corriendo y la fricción te frena; mientras puedes mirar, apuntar y disparar, y con un salto la cortas sin perder el impulso
export function barre(p, env) {
  const S = RULES.barrida, v = Math.hypot(p.vx, p.vz);
  if (p.bar || p.down || env.time - p.corrio > .2 || v < 3) return;
  if (!p.suelo || env.time < p.barN) { p.barQ = env.time + (p.suelo ? .35 : .7); return; } // en el aire o apenas levantándote: se guarda y sale en cuanto se pueda
  const t = env.suelo(p), tierra = t === 'tierra' || t === 'pasto';
  p.barQ = 0;
  p.bar = {
    t: 0, d: Math.max(.1, S.dura * AJUSTE.larga), x: p.vx / v, z: p.vz / v,
    v: Math.max(v, S.v * AJUSTE.veloz * env.w.weight * (env.chile ? 1.12 : 1)),
    lado: Math.random() < .5 ? 1 : -1, tope: 0, pol: 0, tierra, son: env.suena(tierra ? 'barridaTierra' : 'barridaPiso', {}),
  };
  env.sacude(.16);
}
// La dirección casi no cambia: con los lados la vas abriendo y hacia atrás frenas antes
function desliza(p, b, dt, x, y) {
  b.t += dt * (y > .3 ? 2 : 1);
  b.x += Math.cos(p.yaw) * x * dt * 1.1;
  b.z -= Math.sin(p.yaw) * x * dt * 1.1;
  const l = Math.hypot(b.x, b.z), v = b.v * (1 - .6 * Math.min(1, b.t / b.d) ** 1.7);
  b.x /= l; b.z /= l;
  p.vx = b.x * v; p.vz = b.z * v;
}
// Ya que se movió: levanta polvo, o termina por tiempo, contra algo, al saltar o si se acaba el piso
function roza(p, b, dt, x0, z0, env) {
  const v = Math.hypot(p.vx, p.vz);
  b.tope = Math.hypot(p.x - x0, p.z - z0) < v * dt * .35 ? b.tope + dt : 0;
  if (b.t >= b.d || b.tope > .05 || !p.suelo || p.down) {
    p.bar = null;
    p.barN = env.time + RULES.barrida.pausa;
    if (b.t < b.d * .8) env.calla(b.son, .06);
    return;
  }
  env.polvo(b, dt);
}
