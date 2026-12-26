// Otro jugador de la partida LAN, visto desde aquí. El servidor dice dónde está y qué hizo; sus balas, dinamita y míticas
// salen del mismo Tiro que las tuyas, repitiendo las direcciones que él disparó. No lastima a nadie: eso ya lo decidió el servidor.
import * as THREE from 'three';
import { Tirador, Eco, Brazos, camara, vozDe } from './tirador.js';
import { createSurvivorMesh, poseSurvivor } from './coop.js';

const COLORES = ['#5b7168', '#b8822e', '#823f39', '#536881'];
const giro = a => Math.atan2(Math.sin(a), Math.cos(a));
const V = a => new THREE.Vector3(...a);

export class Companero {
  constructor(G, s) {
    this.G = G;
    this.id = s.id;
    this.p = { id: s.id, x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch: s.pitch, vx: 0, vz: 0, step: 0, suelo: true, perks: new Set(), slots: [], cur: 0, nadeN: 0 };
    this.mesh = createSurvivorMesh(COLORES[s.id - 1]);
    G.scene.add(this.mesh);
    this.voz = vozDe(G.sound, this.p, 'j' + s.id);
    this.brazos = new Brazos();
    this.vista = new Tirador(G, this.p, {
      cam: camara(), arms: this.brazos, fx: G.fx, scene: G.scene, sound: this.voz, red: { orden() {} }, hud: { hit() {} },
    });
    this.tiro = this.vista.tiro;
    this.tiro.mitos.monta(G.fx);
    this.gesto = 0;
  }

  // Lo nuevo del servidor. dur: lo que tarda en llegar ahí
  foto(s, dur) {
    const p = this.p;
    const lejos = Math.hypot(s.x - p.x, s.z - p.z) > 3;
    if (lejos) Object.assign(p, { x: s.x, y: s.y, z: s.z });
    this.va = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, dx: s.x - p.x, dy: s.y - p.y, dz: s.z - p.z, dw: giro(s.yaw - p.yaw), dp: s.pitch - p.pitch, t: 0, d: dur };
    if (s.recarga && !this.recarga) this.gesto = 0;
    Object.assign(p, { vx: s.vx, vz: s.vz, down: s.down, hp: s.hp, reviving: s.reviving, moving: s.moving, suelo: s.suelo, bar: s.bar, perks: new Set(s.perks) });
    p.slots = s.slots.map(q => ({ ...q }));
    p.cur = s.cur;
    this.luz = s.light;
    this.recarga = s.recarga;
  }

  camara() {
    const p = this.p, c = this.vista.cam;
    c.position.set(p.x, p.y + (p.down ? .4 : p.bar ? .8 : 1.62), p.z);
    c.rotation.set(p.pitch, p.yaw, 0);
    c.updateMatrixWorld();
  }

  update(dt) {
    const p = this.p, a = this.va, u = this.mesh.userData;
    if (a) {
      a.t = Math.min(1, a.t + dt / a.d);
      for (const [k, d] of [['x', 'dx'], ['y', 'dy'], ['z', 'dz'], ['yaw', 'dw'], ['pitch', 'dp']]) p[k] = a[k] + a[d] * a.t;
    }
    this.camara();
    this.brazos.update(dt, false, false);
    this.tiro.autoR = 0; // las recargas las manda él
    this.tiro.update(dt);
    p.step += Math.hypot(p.vx, p.vz) * dt;
    poseSurvivor(this.mesh, p);
    this.gesto = Math.max(0, this.gesto - dt);
    u.gun.rotation.x = this.recarga ? .8 : this.gesto > 0 ? -1.1 * Math.sin(this.gesto * 7) : p.pitch;
    if (p.bar && !p.down) { u.upper.position.y -= .42; u.legs.scale.y = .5; u.legs.position.y = .2; }
    else if (!p.down && p.suelo) u.upper.position.y += .03 * p.moving * Math.sin(p.step * 3);
  }

  dispara(e) {
    const p = this.p, T = this.tiro;
    p.slots = [{ id: e.gun, up: e.up, mag: 2, res: 0 }]; // el inventario de verdad llega con la siguiente foto
    p.cur = 0;
    this.camara();
    T.anotado = e.d.slice();
    T.descarga();
    T.anotado = null;
  }
  acuchilla() {
    this.voz.play('aire', null, { v: 1.1 });
    this.gesto = .44;
    this.camara();
    this.tiro.tajo();
  }
  lanza(e) {
    this.gesto = .44;
    this.tiro.avienta(V(e.o), V(e.v), true);
  }
  quita() {
    this.tiro.reset();
    this.mesh.removeFromParent();
    this.mesh.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  }
}
