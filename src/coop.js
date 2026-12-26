// Jugador 2 local (pantalla dividida): movimiento, disparos, cuerpo visible y reanimación.
import * as THREE from 'three';
import { RULES } from './rules.js';
import { stepSurvivor, barre, revive } from '../shared/survivor.js';
import { Tirador, Brazos } from './tirador.js';

const EYE = 1.62;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const v1 = V(), v2 = V();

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
  const upper = new THREE.Group();
  upper.position.y = .76;
  for (const part of [torso, head, hat, gun]) {
    part.position.y -= .76;
    upper.add(part);
  }
  g.add(legs, upper);
  g.userData.upper = upper;
  g.userData.legs = legs;
  g.userData.gun = gun;
  return g;
}

export function poseSurvivor(mesh, p) {
  const bend = p.reviving || 0;
  const { upper, legs, gun } = mesh.userData;
  mesh.position.set(p.x, p.y, p.z);
  mesh.rotation.set(0, p.yaw, p.down ? 1.25 : 0);
  legs.scale.y = 1 - .45 * bend;
  legs.position.y = .4 * legs.scale.y;
  upper.position.y = .76 * legs.scale.y;
  upper.rotation.x = -.75 * bend;
  gun.visible = bend < .35;
}

export { downPlayer, createP2State, emptyP2Input } from '../shared/survivor.js';

// El jugador 2 dispara, acuchilla y recarga con el mismo Tiro que el 1; sólo le falta el arma en primera persona
export function tiradorP2(G, p) {
  const S = G.sound, voz = (o = {}) => ({ ...o, v: (o.v ?? 1) * .8 });
  p.brazos = new Brazos();
  p.gatillo = { l: false, held: false };
  const T = new Tirador(G, p, {
    cam: G.cam2, arms: p.brazos, fx: G.fx, scene: G.scene,
    sound: {
      play: (n, at, o) => S.play(n, at, voz(o)), calla: (v, t) => S.calla(v, t), aturde: k => S.aturde(k),
      lazo: (k, n, o) => S.lazo(k + '2', n, voz(o)), quita: (k, t) => S.quita(k + '2', t),
    },
    hud: { hit(kill, head) { p.hitT = .28; p.hitKill = kill; p.hitHead = head; } },
  });
  T.tiro.mitos.monta(G.fx);
  return T;
}

export function updateP2(G, dt) {
  const p = G.p2, inp = G.p2Input;
  if (!p || !G.world) return;
  const V = p.tirador, T = V.tiro, A = p.brazos, C = T.retro, S = G.sound;
  p.hitT = Math.max(0, p.hitT - dt);
  if (inp.swap) V.cambia(1 - p.cur);
  const zo = 1 - A.ads * .45;
  p.yaw += C.frenaL(-inp.gx * zo);
  p.pitch = clamp(p.pitch + C.frenaS(-inp.gy * zo), -1.5, 1.5);
  const aqui = () => ({ x: p.x, y: p.y, z: p.z }), env = {
    time: G.time, boxes: G.world.boxes, w: V.st, chile: p.perks.has('chile'), maxHp: p.maxHp,
    arrastra: true, ocupado: T.mel > .2, horda: G.horde.list, otros: [G.player],
    suelo: q => G.superficie(q.x, q.z, q.y), suena: (n, o) => S.play(n, aqui(), { alto: 0, ...o, v: (o.v ?? 1) * .8 }),
    calla: (v, t) => S.calla(v, t), sacude() {}, polvo() {}, cae: n => G.hurtP2(n, null),
  };
  if (inp.slide) barre(p, env);
  stepSurvivor(p, { ...inp, ads: A.ads }, dt, env);
  A.update(dt, inp.aim && !p.down && !p.reviving && !p.sprint, p.sprint);

  const c = G.cam2, ojos = p.down ? .48 : p.bar ? RULES.barrida.ojos : EYE;
  p.ojos = (p.ojos ?? EYE) + (ojos - (p.ojos ?? EYE)) * Math.min(1, dt * (p.bar ? 14 : 8));
  c.position.set(p.x, p.ey + p.ojos - p.dip, p.z);
  c.rotation.set(clamp(p.pitch + C.x, -1.55, 1.55), p.yaw + C.y, p.tilt + C.giro + (p.down ? .32 : 0));
  c.fov += (G.fov * (1 - A.ads * .22) + (p.sprint ? 4 : 0) - c.fov) * Math.min(1, dt * 14);
  c.updateProjectionMatrix();
  c.updateMatrixWorld();

  if (inp.light) {
    p.luzMano = !p.luzMano;
    S.play('clic');
  }
  const L = G.linterna2;
  L.position.copy(v1.set(.15, -.16, -.12).applyMatrix4(c.matrixWorld));
  L.target.position.copy(v2.set(0, -.05, -8).applyMatrix4(c.matrixWorld));
  L.intensity = p.luzMano && !p.down ? 11 : 0;
  L.target.updateMatrixWorld();

  T.update(dt);
  p.gatillo.l = inp.fire;
  if (!inp.fire) p.gatillo.held = false;
  if (inp.reload && !p.reviving) T.recarga();
  if (!p.down && inp.knife) T.cuchillo();
  if (!p.down && inp.nade) T.lanza();
  T.gatillo(p.gatillo);
  inp.swap = inp.slide = inp.light = inp.reload = inp.knife = inp.nade = false;

  revive(G, G.player, p, inp.interact, dt);
  revive(G, p, G.player, G.keys.KeyF, dt);
  poseSurvivor(G.p1Mesh, G.player);
  poseSurvivor(G.p2Mesh, p);
}
