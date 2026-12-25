// Jugador 2 local (pantalla dividida): movimiento, disparos, cuerpo visible y reanimación.
import * as THREE from 'three';
import * as X from './rules.js';
import { pushOut, floorAt, rayBoxes } from './nav.js';

const { RULES } = X;
const EYE = 1.62;
const RAD = .3;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const v1 = V(), v2 = V(), v3 = V();

export function createSurvivorMesh(color = '#b8822e') {
  const g = new THREE.Group();
  const coat = new THREE.MeshStandardMaterial({ color, roughness: .78, metalness: .08 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1b2426', roughness: .85 });
  const skin = new THREE.MeshStandardMaterial({ color: '#9c785c', roughness: .82 });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(.21, .24, .68, 12), coat);
  torso.position.y = 1.1;
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(.19, .16, .76, 10), dark);
  legs.position.y = .4;
  const head = new THREE.Mesh(new THREE.SphereGeometry(.16, 12, 10), skin);
  head.position.y = 1.58;
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(.17, .23, .08, 12), dark);
  hat.position.y = 1.71;
  const gun = new THREE.Mesh(new THREE.BoxGeometry(.07, .1, .38), dark);
  gun.position.set(.24, 1.24, -.26);
  g.add(torso, legs, head, hat, gun);
  g.userData.gun = gun;
  return g;
}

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
    cool: 0,
    mel: 0,
    reloadT: 0,
    held: false,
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

export function updateP2(G, dt) {
  const p = G.p2;
  const inp = G.p2Input;
  if (!p || !G.world) return;
  const B = G.world.boxes;
  const C = G.world.colliders;
  const slot = p.slots[p.cur];
  const w = X.stats(slot);

  p.cool = Math.max(0, p.cool - dt);
  p.mel = Math.max(0, p.mel - dt);
  p.hitT = Math.max(0, p.hitT - dt);
  if (p.reloadT > 0) {
    p.reloadT -= dt;
    if (p.reloadT <= 0) {
      const need = Math.min(w.mag - slot.mag, slot.res);
      slot.mag += need;
      slot.res -= need;
    }
  }

  // Camera look
  if (!p.down) {
    p.yaw -= inp.gx;
    p.pitch = clamp(p.pitch - inp.gy, -1.5, 1.5);
  }

  // Movement
  let x = inp.x, y = inp.y;
  const l = Math.hypot(x, y);
  p.sprint = !!(inp.sprint && y < -.2 && l > .2 && !inp.aim && !inp.fire && p.stam > .02 && !p.tired && !p.down);
  p.moving = p.down ? 0 : p.sprint ? 1 : Math.min(1, l);
  if (p.sprint) {
    p.stam -= dt / 5;
    if (p.stam <= .02) p.tired = true;
  } else {
    p.stam = Math.min(1, p.stam + dt / 3);
  }
  if (p.stam > .35) p.tired = false;

  const speed = (p.sprint ? 6.2 : inp.aim ? 2.7 : 4.4) * w.weight * p.moving;
  const f = 1 - Math.exp(-dt * (p.suelo ? 12 : 3));
  let tx = 0, tz = 0;
  if (l > .01 && !p.down) {
    const nx = x / l, ny = y / l;
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
    tx = (nx * c + ny * s) * speed;
    tz = (-nx * s + ny * c) * speed;
  }
  p.vx += (tx - p.vx) * f;
  p.vz += (tz - p.vz) * f;

  if (!p.down) {
    const steps = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vz) * dt / .12));
    for (let i = 0; i < steps; i++) {
      p.x += p.vx * dt / steps;
      p.z += p.vz * dt / steps;
      pushOut(p, RAD, B, true);
    }
    // Keep P1 and P2 from overlapping each other
    const q = G.player;
    if (Math.abs(p.y - q.y) < 1.3) {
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

  // Gravity & jump
  const fl = floorAt(p.x, p.z, p.y, B);
  if (p.suelo) {
    if (inp.jump && !p.down && !p.salto) {
      p.vy = 4.6; p.suelo = false; p.salto = true;
      G.sound.play('p_' + G.superficie(p.x, p.z, p.y), { x: p.x, y: p.y, z: p.z }, { v: .65, alto: 0 });
    } else if (fl < p.y - .6) {
      p.suelo = false; p.vy = 0;
    } else p.y = fl;
  }
  if (!inp.jump) p.salto = false;
  if (!p.suelo) {
    p.vy -= 14 * dt;
    p.y += p.vy * dt;
    if (p.y <= fl) {
      p.y = fl; p.suelo = true; p.dip = Math.min(.22, -p.vy * .025); p.vy = 0;
    }
  }

  p.ey = p.suelo ? p.ey + (p.y - p.ey) * Math.min(1, dt * 13) : p.y + (p.ey - p.y) * Math.exp(-dt * 13);
  p.dip *= Math.exp(-dt * 7);
  p.hurtT += dt;
  p.tilt *= Math.exp(-dt * 7);
  if (!p.down && p.hurtT > RULES.regenDelay && p.hp < p.maxHp) {
    p.hp = Math.min(p.maxHp, p.hp + RULES.regenRate * dt);
  }

  // Update P2 camera
  const c2 = G.cam2;
  const eyeH = p.down ? .48 : EYE;
  c2.position.set(p.x, p.ey + eyeH - p.dip, p.z);
  c2.rotation.set(clamp(p.pitch, -1.5, 1.5), p.yaw, p.tilt + (p.down ? .32 : 0));
  const targetFov = G.fov * (1 - (inp.aim && !p.down ? .22 : 0));
  c2.fov += (targetFov - c2.fov) * Math.min(1, dt * 14);
  c2.updateProjectionMatrix();
  c2.updateMatrixWorld();

  // Flashlight toggle
  if (inp.light) {
    p.luzMano = !p.luzMano;
    G.sound.play('clic');
    inp.light = false;
  }
  if (G.linterna2) {
    G.linterna2.position.copy(v1.set(.15, -.16, -.12).applyMatrix4(c2.matrixWorld));
    G.linterna2.target.position.copy(v2.set(0, -.05, -8).applyMatrix4(c2.matrixWorld));
    G.linterna2.intensity = p.luzMano && !p.down ? 11 : 0;
    G.linterna2.target.updateMatrixWorld();
  }

  // Update visible meshes
  if (G.p2Mesh) {
    G.p2Mesh.position.set(p.x, p.y, p.z);
    G.p2Mesh.rotation.set(0, p.yaw, p.down ? 1.25 : 0);
  }
  if (G.p1Mesh) {
    const q = G.player;
    G.p1Mesh.position.set(q.x, q.y, q.z);
    G.p1Mesh.rotation.set(0, q.yaw, q.down ? 1.25 : 0);
  }

  // Actions when alive
  if (!p.down) {
    if (inp.swap && p.slots.length > 1) {
      p.cur = 1 - p.cur;
      p.reloadT = 0;
      p.cool = .15;
    }
    inp.swap = false;

    if (inp.reload && p.reloadT <= 0 && slot.mag < w.mag && slot.res > 0) {
      p.reloadT = slot.mag === 0 ? w.vacio : w.reload;
    }
    inp.reload = false;

    if (inp.fire) {
      if (p.cool <= 0 && p.reloadT <= 0 && (w.auto || !p.held)) {
        p.held = true;
        fireP2(G, p, slot, w, c2, C);
      }
    } else {
      p.held = false;
    }

    if (inp.knife && p.mel <= 0) {
      p.mel = .7;
      knifeP2(G, p);
    }
    inp.knife = false;

    if (inp.nade && p.nadeN > 0) {
      p.nadeN--;
      const dir = v3.set(0, 0, -1).applyQuaternion(c2.quaternion).normalize();
      const m = G.tiro.cartuchos();
      m.position.copy(c2.position).addScaledVector(dir, .45);
      G.scene.add(m);
      const n = { m, v: dir.clone().multiplyScalar(12.5).add(V(p.vx * .5, 2.6, p.vz * .5)), t: 1.9, w: 9, x: m.position.x, y: m.position.y, z: m.position.z, state: 'v' };
      G.tiro.nades.push(n);
      G.sound.play('mecha', n, { alto: 0, v: .5 });
    }
    inp.nade = false;

    // Revive downed P1
    const q = G.player;
    if (q.down && Math.hypot(p.x - q.x, p.z - q.z) < 2.2 && inp.interact) {
      q.revive = (q.revive || 0) + dt;
      if (q.revive >= 1.6) {
        q.down = 0; q.hp = G.maxHp; q.revive = 0;
        G.arms.mb = 0;
        G.sound.play('trago');
        G.hud.toast('¡Reanimado!', 2.2);
      }
    } else if (q.down) {
      q.revive = Math.max(0, (q.revive || 0) - dt * .6);
    }
  }

  // P1 can revive downed P2
  if (p.down && !G.player.down && Math.hypot(G.player.x - p.x, G.player.z - p.z) < 2.2 && G.keys.KeyF) {
    p.revive = (p.revive || 0) + dt;
    if (p.revive >= 1.6) {
      p.down = 0; p.hp = p.maxHp; p.revive = 0;
      G.sound.play('trago');
      G.hud.toast('¡Reanimado!', 2.2);
    }
  } else if (p.down) {
    p.revive = Math.max(0, (p.revive || 0) - dt * .6);
  }
}

function fireP2(G, p, slot, w, cam, C) {
  if (slot.mag <= 0) {
    G.sound.play('seco', { x: p.x, y: p.y + 1.4, z: p.z }, { alto: 0, v: .6 });
    p.cool = .3;
    if (slot.res > 0 && p.reloadT <= 0) p.reloadT = w.vacio;
    return;
  }
  slot.mag--;
  p.cool = 60 / w.rpm;
  const o = cam.position;
  const sp = w.spread * (G.p2Input.aim ? (w.pellets > 1 ? .75 : .06) : 1 + p.moving * .5);
  const boca = v1.set(.2, -.16, -.45).applyMatrix4(cam.matrixWorld);
  for (let i = 0; i < w.pellets; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * sp;
    const d = v2.set(Math.cos(a) * r, Math.sin(a) * r, -1).normalize().applyQuaternion(cam.quaternion);
    const wall = rayBoxes(o, d, 90, C);
    const hits = G.horde.ray(o, d, wall);
    let n = 0, fin = wall;
    for (const h of hits) {
      if (n >= w.pen) break;
      const dmg = w.dmg * (h.head ? w.head : 1) * (w.pellets > 1 ? clamp(1.12 - h.t / 20, .22, 1) : 1) * .82 ** n;
      const pt = V().copy(o).addScaledVector(d, h.t);
      const kill = G.horde.damage(h.z, dmg, { head: h.head, part: h.part, dx: d.x, dz: d.z, p: pt });
      const pay = kill ? (h.z.brute ? 500 : h.head ? RULES.points.head : RULES.points.body) : RULES.points.hit;
      p.money += pay; p.earned += pay;
      if (kill) { p.kills++; if (h.head) p.heads++; }
      p.hitT = .28; p.hitKill = kill; p.hitHead = h.head;
      G.fx.sangre(pt.x, pt.y, pt.z, d, h.head ? 1.2 : .85);
      n++; fin = h.t;
    }
    G.fx.trazo(boca, v3.copy(o).addScaledVector(d, Math.min(fin, 55)));
  }
  G.sound.play('d_' + slot.id, { x: p.x, y: p.y + 1.4, z: p.z }, { alto: 0, v: .8 });
  G.fx.destello(boca.x, boca.y, boca.z, w.pellets > 1 ? 1.2 : .9);
  if (slot.mag === 0 && slot.res > 0) p.reloadT = w.vacio;
}

function knifeP2(G, p) {
  const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
  G.sound.play('aire', { x: p.x, y: p.y + 1.3, z: p.z }, { alto: 0, v: .9 });
  let best = null, bd = 2.1;
  for (const z of G.horde.list) {
    if (z.state === 'muere') continue;
    const dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz);
    if (d < bd && Math.abs(z.y - p.y) < 1.3 && (fx * dx + fz * dz) / (d || 1) > .5) {
      bd = d; best = z;
    }
  }
  if (!best) return;
  const pt = V(best.x - fx * .2, best.y + 1.3, best.z - fz * .2);
  G.sound.play('cuchillo', pt, { alto: 0 });
  G.fx.sangre(pt.x, pt.y, pt.z, v1.set(fx, 0, fz), 1.2);
  const kill = G.horde.damage(best, RULES.meleeDmg * (1 + G.round * .04), { kind: 'melee', dx: fx, dz: fz, p: pt, part: 'torso' });
  p.money += RULES.points.melee; p.earned += RULES.points.melee;
  if (kill) p.kills++;
  p.hitT = .28; p.hitKill = kill; p.hitHead = false;
}
