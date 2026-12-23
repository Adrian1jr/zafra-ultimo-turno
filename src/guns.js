import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { WEAPONS } from './rules.js';
import { glowTexture } from './textures.js';
// Empuñadura de cada modelo en cm (el cañón apunta a -x) y dónde va la mano izquierda
const GRIP = { M9: [5, -5], M1917: [7, -5], DesertEagle: [5, -6], MiniUzi: [6, -12], M1014: [20, -12], KAR98K: [22, -4], M14: [27, -13], AK47: [22, -9], M4A1: [13, -13], SCARL: [14, -14], AN94: [16, -8], GROZA: [-4, -11], G36: [10, -9], M249: [14, -13], AWP: [20, -5], M82B: [17, -13] };
export class Guns {
  async load(onp) { const g = await new GLTFLoader().loadAsync('./models/weapons.glb', e => onp?.(e.total ? e.loaded / e.total : .5)); this.src = {}; for (const n of [...g.scene.children]) { const m = n.isMesh ? n : n.getObjectByProperty('isMesh', true); m.geometry.computeBoundingBox(); const mt = m.material; mt.metalness = Math.min(mt.metalness, .35); mt.roughness = Math.max(.45, mt.roughness * .8); this.src[n.name] = { geo: m.geometry, mat: mt, box: m.geometry.boundingBox }; }
    this.chalk = new THREE.MeshBasicMaterial({ color: '#cfc5a4' }); this.gold = {}; }
  upMat(id) { return this.gold[id] ||= (() => { const m = this.src[id].mat.clone(); m.emissive = new THREE.Color('#ff8a12'); m.emissiveMap = m.map; m.emissiveIntensity = 1.6; m.color = new THREE.Color('#ffc46b'); m.metalness = .6; m.roughness = .3; return m; })(); }
  // Modelo centrado, de perfil, para paredes, tómbola y trapiche
  show(id, wall, up) { const s = this.src[id], g = new THREE.Group(), m = new THREE.Mesh(s.geo, up ? this.upMat(id) : s.mat), c = s.box.getCenter(new THREE.Vector3()); m.position.set(-c.x, -c.y, -c.z); g.add(m); g.scale.setScalar(.01); if (wall) { const o = new THREE.Mesh(s.geo, this.chalk); o.position.set(-c.x, -c.y, -c.z - 4); o.scale.set(1, 1, .02); const b = o.clone(); o.position.x -= .7; o.position.y += .7; b.position.x += .7; b.position.y -= .7; g.add(o, b); } return g; }
}
const skinM = new THREE.MeshStandardMaterial({ color: '#9b6a48', roughness: .8 }), sleeve = new THREE.MeshStandardMaterial({ color: '#7c3423', roughness: .95 }), wrap = new THREE.MeshStandardMaterial({ color: '#d3c6a0', roughness: 1 });
function arm(left) { // brazo con camisa arremangada y venda; la mano queda en el origen
  const g = new THREE.Group(), add = (geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); g.add(q); return q; }; const palm = add(new THREE.SphereGeometry(.043, 14, 10), skinM, 0, 0, 0); palm.scale.set(.85, 1, 1.15);
  for (let i = 0; i < 4; i++) { const f = add(new THREE.CapsuleGeometry(.0125, .036, 4, 8), skinM, (left ? 1 : -1) * .03, .012, -.034 + i * .023); f.rotation.z = (left ? -1 : 1) * .7; } const th = add(new THREE.CapsuleGeometry(.014, .036, 4, 8), skinM, (left ? -1 : 1) * .028, .034, -.012); th.rotation.x = -.9;
  const fore = new THREE.Group(); const c = (r0, r1, l, m, d) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, l, 14), m); q.position.y = -d - l / 2; fore.add(q); }; c(.034, .038, .07, wrap, .03); c(.037, .05, .16, skinM, .09); c(.062, .066, .05, sleeve, .22); c(.06, .09, .7, sleeve, .25); g.add(fore); fore.rotation.set(left ? -.85 : -1.0, 0, left ? -.6 : .3); g.scale.setScalar(left ? .8 : .74); return g;
}
export class ViewModel {
  constructor(guns) {
    this.guns = guns; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(52, 1, .01, 10); this.scene.add(new THREE.HemisphereLight('#c4dde0', '#6a4a2a', 1.7)); const k = new THREE.DirectionalLight('#ffd9a0', 2.2); k.position.set(-1, 2, 1.2); this.scene.add(k); const r = new THREE.DirectionalLight('#86c9d0', 1.4); r.position.set(2, .6, -1); this.scene.add(r);
    this.flashL = new THREE.PointLight('#ffb050', 0, 3); this.scene.add(this.flashL); this.root = new THREE.Group(); this.scene.add(this.root); this.gun = new THREE.Group(); this.root.add(this.gun); this.R = arm(false); this.L = arm(true); this.root.add(this.R, this.L);
    this.flash = new THREE.Group(); const t = glowTexture(); for (const [s, c] of [[.26, '#d9701c'], [.1, '#ffe0a0']]) { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: c, blending: THREE.AdditiveBlending, depthWrite: false })); q.scale.setScalar(s); this.flash.add(q); } this.flash.visible = false; this.root.add(this.flash);
    this.knife = new THREE.Group(); const kn = new THREE.Mesh(guns.src.Knife_01.geo, guns.src.Knife_01.mat); kn.scale.setScalar(.011); kn.rotation.y = -Math.PI / 2; this.knife.add(kn, arm(false)); this.knife.visible = false; this.scene.add(this.knife);
    this.ads = 0; this.kick = 0; this.kv = 0; this.swap = 1; this.rel = 0; this.mel = 0; this.bob = 0; this.sx = 0; this.sy = 0; this.ft = 0;
  }
  set(slot) {
    this.slot = slot; this.swap = 0; this.gun.clear(); const s = this.guns.src[slot.id], m = new THREE.Mesh(s.geo, slot.up ? this.guns.upMat(slot.id) : s.mat); m.scale.setScalar(.01); m.rotation.y = -Math.PI / 2; this.gun.add(m); const w = WEAPONS[slot.id], [gx, gy] = GRIP[slot.id], pist = w.cls === 'pistol' || slot.id === 'MiniUzi'; this.pist = pist;
    this.R.position.set(.004, gy * .01 - (pist ? .018 : .004), gx * .01 + .006); const lx = pist ? gx - 1 : Math.max(s.box.min.x * .52, -27); this.L.position.set(pist ? -.022 : -.012, pist ? gy * .01 - .028 : slot.id === 'GROZA' ? -.03 : -.045, lx * .01); if (slot.id === 'GROZA') this.L.position.z = -.24; this.flash.position.set(0, .012, s.box.min.x * .01 - .03);
    this.hip = pist ? [.13, -.11, -.44] : [.16, -.165, -.47]; this.aim = [0, -(s.box.max.y * .01) - (pist ? .012 : .014), pist ? -.36 : -.33];
  }
  fire(k) { this.kv += k * .9; this.ft = .045; this.flash.rotation.z = Math.random() * 6; this.flash.children.forEach(s => s.material.rotation = Math.random() * 6); }
  update(dt, s) { // s: ads, moving, sprint, relK (0..1), reloading, lookX/Y, dead
    this.ads += ((s.ads ? 1 : 0) - this.ads) * Math.min(1, dt * 13); this.swap = Math.min(1, this.swap + dt * 3.6); this.kv += (-this.kick * 190 - this.kv * 19) * dt; this.kick += this.kv * dt; this.bob += dt * (s.sprint ? 12 : 8.5) * s.moving; this.sx += (Math.max(-.05, Math.min(.05, -s.lx * .0016)) - this.sx) * Math.min(1, dt * 9); this.sy += (Math.max(-.05, Math.min(.05, s.ly * .0016)) - this.sy) * Math.min(1, dt * 9);
    const a = this.ads, h = this.hip, m = this.aim, b = (1 - a * .88) * s.moving * (s.sprint ? 1.7 : 1), q = 1 - this.swap, R = s.reloading ? Math.sin(Math.min(1, s.relK) * Math.PI) : 0, r = R ** .55, sp = s.sprint ? 1 : 0; this.sp = (this.sp || 0) + (sp - (this.sp || 0)) * Math.min(1, dt * 8); this.mel = Math.max(0, this.mel - dt); const ml = this.mel > 0 ? 1 : 0;
    const k = this.kick, t = this.t = (this.t || 0) + dt; this.root.position.set(h[0] + (m[0] - h[0]) * a + Math.sin(this.bob) * .012 * b + this.sx, h[1] + (m[1] - h[1]) * a - Math.abs(Math.cos(this.bob)) * .011 * b + Math.sin(t * 1.6) * .0022 * (1 - a) + this.sy - q * q * .3 - r * .1 - ml * .3 - (s.dead ? .4 : 0), h[2] + (m[2] - h[2]) * a + k * .7); this.root.rotation.set(k * (this.pist ? 2 : 1.05) + r * .42 - q * .7 - this.sp * .22, .035 * (1 - a) + r * .3 + this.sp * .55 + this.sx, -r * .5 + this.sp * .15);
    this.L.position.y += 0; this.L.visible = true; this.ft -= dt; this.flash.visible = this.ft > 0; this.flashL.intensity = this.ft > 0 ? 3 : 0; this.flashL.position.copy(this.root.position); this.flashL.position.z -= .4; this.knife.visible = this.mel > 0; if (this.mel > 0) { const e = 1 - this.mel / .42, w = Math.sin(Math.min(1, e * 1.5) * Math.PI); this.knife.position.set(.3 - e * .55, -.2 + w * .1, -.3 - w * .26); this.knife.rotation.set(.15, .75 * w, -.8 + e * 1.4); }
  }
}
