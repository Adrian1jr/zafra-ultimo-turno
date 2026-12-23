import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RULES, zombieHp, bruteHp, zombieSpeed } from './rules.js';
import { pushOut } from './nav.js';
import { SILL } from './layout.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = new THREE.Color();
// [nombre, padre, x, y, z] en pose de reposo, mirando a +z
const BONES = [['hips', -1, 0, .95, 0], ['spine', 0, 0, 1.06, 0], ['head', 1, 0, 1.5, .03], ['jaw', 2, 0, 1.57, .05], ['armL', 1, .22, 1.41, 0], ['foreL', 4, .245, 1.13, 0], ['armR', 1, -.22, 1.41, 0], ['foreR', 6, -.245, 1.13, 0], ['legL', 0, .1, .92, 0], ['shinL', 8, .11, .5, .01], ['legR', 0, -.1, .92, 0], ['shinR', 10, -.11, .5, .01]];
const I = Object.fromEntries(BONES.map((b, i) => [b[0], i]));
let sd = 3; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

function paint(g, colf, wf) {
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); C.set(typeof colf === 'string' ? colf : colf(x, y, z)); const k = .42 + rnd() * .2; C.multiplyScalar(k); C.toArray(c, i * 3); const w = typeof wf === 'number' ? [[wf, 1]] : wf(x, y, z); w.forEach(([b, v], j) => { si[i * 4 + j] = b; sw[i * 4 + j] = v; }); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.deleteAttribute('uv'); return g;
}
// Malla por anillos elípticos de abajo hacia arriba: [y, x, z, rx, rz]
function loft(rings, seg, ragged = 0) {
  const pos = [], idx = []; rings.forEach(([y, x, z, rx, rz], r) => { for (let s = 0; s < seg; s++) { const a = s / seg * Math.PI * 2, j = 1 + (rnd() - .5) * .07; pos.push(x + Math.cos(a) * rx * j, y - (r === 0 ? rnd() * ragged : 0), z + Math.sin(a) * rz * j); } });
  for (let r = 0; r < rings.length - 1; r++) for (let s = 0; s < seg; s++) { const a = r * seg + s, b = r * seg + (s + 1) % seg; idx.push(a, a + seg, b, b, a + seg, b + seg); }
  for (const [r, f] of [[0, 1], [rings.length - 1, 0]]) { const c = pos.length / 3; pos.push(rings[r][1], rings[r][0], rings[r][2]); for (let s = 0; s < seg; s++) { const a = r * seg + s, b = r * seg + (s + 1) % seg; f ? idx.push(c, a, b) : idx.push(c, b, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const mix = (y, at, w, up, low) => { const t = Math.max(0, Math.min(1, (y - at) / w + .5)); return [[up, t], [low, 1 - t]]; };
function body(v) {
  const { skin, shirt, pants, hat, sash, brute } = v, parts = [], blood = '#4a0d08', syrup = '#7a3606', f = brute ? 1.28 : 1;
  const stain = (base, sc) => (x, y, z) => { const n = Math.sin(x * 23 + sc) * Math.sin(y * 17 + sc * 2) * Math.sin(z * 21 + sc); return n > .34 ? blood : n < -.4 ? syrup : base; };
  parts.push(paint(loft([[.84, 0, 0, .165 * f, .12 * f], [.95, 0, 0, .17 * f, .125 * f], [1.02, 0, 0, .155 * f, .115 * f]], 12), stain(pants, 1), I.hips));
  parts.push(paint(loft([[.93, 0, 0, .185 * f, .14 * f], [1.05, 0, .005, .165 * f, .125 * (brute ? 1.6 : 1)], [1.18, 0, .01, .185 * f, .135 * (brute ? 1.55 : 1)], [1.31, 0, 0, .212 * f, .14 * f], [1.4, 0, -.015, .2 * f, .12 * f], [1.455, 0, -.015, .11 * f, .085]], 14, .09), stain(shirt, 4), (x, y) => mix(y, 1.02, .16, I.spine, I.hips)));
  if (sash) parts.push(paint(loft([[.965, 0, 0, .19 * f, .148 * f], [1.03, 0, 0, .182 * f, .146 * f]], 12), sash, (x, y) => mix(y, 1.02, .16, I.spine, I.hips)));
  if (brute) parts.push(paint(loft([[.72, 0, .16, .2, .03], [1.0, 0, .19, .2, .04], [1.34, 0, .16, .14, .04]], 10), '#5b3a1e', (x, y) => mix(y, 1.0, .2, I.spine, I.hips)));
  parts.push(paint(loft([[1.41, 0, -.01, .062 * f, .064 * f], [1.55, 0, .02, .055 * f, .06 * f]], 9), stain(skin, 2), I.head));
  // Cabeza: esfera con pómulos, cuencas hundidas y mandíbula aparte
  const h = new THREE.SphereGeometry(.115, 16, 14), a = h.attributes.position; for (let i = 0; i < a.count; i++) { let x = a.getX(i), y = a.getY(i), z = a.getZ(i); const eye = Math.exp(-((Math.abs(x) - .042) ** 2 + (y - .008) ** 2) / .0006); if (z > .03) z -= eye * .032; if (y < -.03) { x *= .8; if (z > 0) z *= .92; } if (z > .06 && y > .022 && y < .05) z += .012; const nose = Math.exp(-(x * x + (y + .022) ** 2) / .0003); if (z > .05) z += nose * .018; a.setXYZ(i, x * .92, y * 1.16 + 1.655, z * 1.06 + .045); } h.computeVertexNormals();
  parts.push(paint(h, (x, y, z) => { const e = Math.exp(-((Math.abs(x) - .04) ** 2 + (y - 1.664) ** 2) / .0009); return z > .09 && e > .3 ? '#1a0d08' : z > .07 && y < 1.6 ? '#2a0806' : stain(skin, 7)(x, y, z); }, I.head));
  parts.push(paint(loft([[1.525, 0, .075, .038, .035], [1.555, 0, .08, .06, .06], [1.575, 0, .075, .064, .064]], 10), (x, y) => y > 1.57 ? '#22060a' : skin, I.jaw));
  for (let i = -3; i <= 3; i++) for (const [y, b] of [[1.582, I.jaw], [1.606, I.head]]) { if (rnd() < .2) continue; const t = new THREE.ConeGeometry(.0075, .024, 4); if (b === I.head) t.rotateX(Math.PI); t.translate(i * .0135, y, .137 - Math.abs(i) * .007); parts.push(paint(t, '#cdbb86', b)); }
  if (hat) { const g = new THREE.CylinderGeometry(.3, .33, .02, 18), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i); q.setY(i, q.getY(i) + x * x * .55 - Math.abs(z) * .1 + (rnd() - .5) * .02); } g.computeVertexNormals(); g.rotateX(-.08); g.translate(0, 1.735, .035); parts.push(paint(g, (x, y, z) => rnd() > .5 ? hat : '#8f763c', I.head)); parts.push(paint(loft([[1.73, 0, .035, .125, .135], [1.8, 0, .035, .112, .122], [1.86, 0, .035, .08, .09]], 12), (x, y) => y < 1.77 ? '#5a1c12' : hat, I.head)); }
  else for (let i = 0; i < 26; i++) { const t = new THREE.ConeGeometry(.02, .09, 4), an = rnd() * 6.3, r = .045 + rnd() * .06; t.rotateZ(-Math.cos(an) * .9); t.rotateX(Math.sin(an) * .9 - .2); t.translate(Math.cos(an) * r, 1.775 - r * .45, .03 + Math.sin(an) * r); parts.push(paint(t, '#1c1712', I.head)); }
  if (v.scarf) parts.push(paint(loft([[1.43, 0, .01, .1 * f, .1 * f], [1.48, 0, .012, .088 * f, .09 * f]], 10, .05), v.scarf, I.head));
  for (const s of [1, -1]) {
    const L = s > 0, up = L ? I.armL : I.armR, lo = L ? I.foreL : I.foreR, th = L ? I.legL : I.legR, sh = L ? I.shinL : I.shinR, X = s * (brute ? .285 : .225), bare = v.bare && L, m = brute ? 1.4 : 1;
    parts.push(paint(loft([[.9, X * 1.09, .005, .028 * m, .024 * m], [1.0, X * 1.09, 0, .037 * m, .035 * m], [1.1, X * 1.08, 0, .042 * m, .04 * m], [1.15, X * 1.07, 0, .041 * m, .041 * m], [1.25, X * 1.03, 0, .048 * m, .048 * m], [1.36, X, 0, .057 * m, .058 * m], [1.43, X * .87, -.005, .048 * m, .055 * m]], 9), (x, y) => y > (bare ? 1.36 : 1.17) ? stain(shirt, 5)(x, y, x) : stain(skin, s * 3)(x, y, x), (x, y) => mix(y, 1.13, .1, up, lo)));
    if (!bare) parts.push(paint(loft([[1.14, X * 1.075, 0, .056 * m, .055 * m], [1.27, X * 1.03, 0, .058 * m, .058 * m], [1.42, X * .9, 0, .062 * m, .066 * m]], 9, .08), stain(shirt, 6), (x, y) => mix(y, 1.13, .1, up, lo)));
    const palm = new THREE.SphereGeometry(.042 * m, 8, 6); palm.scale(.62, 1.1, 1); palm.translate(X * 1.09, .86, .008); parts.push(paint(palm, stain(skin, 9), lo)); for (let i = 0; i < 4; i++) { const g = new THREE.ConeGeometry(.011 * m, .1 * m, 5); g.rotateX(Math.PI - .35 + rnd() * .3); g.translate(X * 1.09, .79, (i - 1.5) * .021 * m + .02); parts.push(paint(g, (x, y) => y < .77 ? '#1d140e' : skin, lo)); }
    const lx = s * .1 * (brute ? 1.25 : 1); parts.push(paint(loft([[.13, lx * 1.12, .005, .055 * m, .06 * m], [.3, lx * 1.12, -.005, .062 * m, .067 * m], [.46, lx * 1.1, .01, .064 * m, .066 * m], [.54, lx * 1.08, .01, .068 * m, .07 * m], [.75, lx * 1.02, 0, .08 * m, .088 * m], [.93, lx * .9, 0, .086 * m, .1 * m]], 10, .07), stain(pants, s + 2), (x, y) => mix(y, .5, .12, th, sh)));
    parts.push(paint(loft([[.05, lx * 1.12, .0, .04, .045], [.16, lx * 1.12, 0, .038, .042]], 8), skin, sh)); const b = new THREE.BoxGeometry(.095 * m, .085, .25, 2, 2, 4), q = b.attributes.position; for (let i = 0; i < q.count; i++) if (q.getZ(i) > .05) { q.setY(i, q.getY(i) * .72 - .012); q.setX(i, q.getX(i) * .86); } b.computeVertexNormals(); b.translate(lx * 1.12, .045, .045); parts.push(paint(b, '#2a1c12', sh));
  }
  const all = mergeGeometries(parts), eyes = mergeGeometries([1, -1].map(s => { const e = new THREE.SphereGeometry(.0165, 8, 6); e.translate(s * .037, 1.664, .118); return paint(e, '#ffffff', I.head); }));
  const g = mergeGeometries([all, eyes], true); g.boundingSphere = new THREE.Sphere(V(0, .9, 0), 1.6); return g;
}
const VARIANTS = [
  { skin: '#7d8a62', shirt: '#b9ac8a', pants: '#3f4a55', hat: '#c4a45a', scarf: '#9c2c1c' }, { skin: '#8c8a6a', shirt: '#6d4a34', pants: '#5b5340', bare: true, sash: '#a8321f' },
  { skin: '#6c7d66', shirt: '#3f6660', pants: '#6a6048', hat: '#a98c4c', bare: true }, { skin: '#958a68', shirt: '#8d8468', pants: '#2f3b42', scarf: '#2f6f69', sash: '#5b3a1e' },
  { skin: '#7f7a55', shirt: '#7a2f1e', pants: '#332c26', hat: '#d2b266', brute: true },
];
export class Horde {
  constructor(game) {
    this.g = game; this.list = []; this.pool = []; this.geos = VARIANTS.map(body); this.dir = { x: 0, z: 0 };
    this.mat = [new THREE.MeshLambertMaterial({ vertexColors: true }), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffa21a').multiplyScalar(2.2) })];
    for (let i = 0; i < 34; i++) this.pool.push(this.make(i % 4)); for (let i = 0; i < 4; i++) this.pool.push(this.make(4));
  }
  make(v) {
    const bones = BONES.map(([n, p, x, y, z]) => { const b = new THREE.Bone(), P = p < 0 ? [0, 0, 0] : BONES[p].slice(2); b.name = n; b.position.set(x - P[0], y - P[1], z - P[2]); b.userData.o = b.position.clone(); return b; });
    BONES.forEach(([, p], i) => p >= 0 && bones[p].add(bones[i])); const m = new THREE.SkinnedMesh(this.geos[v], this.mat); m.boundingSphere = this.geos[v].boundingSphere; m.add(bones[0]); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones)); m.castShadow = true; m.visible = false; this.g.scene.add(m);
    return { v, mesh: m, b: Object.fromEntries(bones.map(b => [b.name, b])), live: false, brute: v === 4, x: 0, y: 0, z: 0, yaw: 0 };
  }
  get alive() { let n = 0; for (const z of this.list) if (z.state !== 'dead') n++; return n; }
  spawn(win, round, brute = false) {
    const i = this.pool.findIndex(z => z.brute === brute); let z; if (i >= 0) z = this.pool.splice(i, 1)[0]; else { const k = this.list.findIndex(z => z.state === 'dead' && z.brute === brute); if (k < 0) return null; z = this.list.splice(k, 1)[0]; }
    const j = (Math.random() - .5) * 2.4; Object.assign(z, { hp: brute ? bruteHp(round) : zombieHp(round), speed: brute ? 2.5 : zombieSpeed(round), state: 'rise', t: 0, win, x: win.spawn.x + (win.axis === 'x' ? j : 0), z: win.spawn.z + (win.axis === 'z' ? j : 0), y: -1.8, ph: Math.random() * 6, atk: 0, tear: 0, groan: Math.random() * 5, hitT: 0, stuck: 0, lx: 0, lz: 0, headless: false, scale: brute ? 1.38 : .95 + Math.random() * .1, lean: .15 + Math.random() * .25, side: Math.random() < .5 ? -1 : 1, slow: 0 });
    z.yaw = Math.atan2(win.mid.x - z.x, win.mid.z - z.z); z.mesh.visible = true; z.mesh.scale.setScalar(z.scale); for (const k in z.b) { z.b[k].rotation.set(0, 0, 0); z.b[k].position.copy(z.b[k].userData.o); z.b[k].scale.setScalar(1); } this.list.push(z); if (brute) this.g.sound.play('roar', z); return z;
  }
  clear() { for (const z of this.list) { z.mesh.visible = false; this.pool.push(z); } this.list = []; }
  // Rayo contra cabeza (esfera) y cuerpo (dos cápsulas). Devuelve impactos por distancia.
  ray(o, d, max) {
    const hits = [], P = V(0, 0, 0), Q = V(0, 0, 0), test = (A, B, r) => { // distancia mínima entre rayo y segmento
      const ux = B.x - A.x, uy = B.y - A.y, uz = B.z - A.z, wx = o.x - A.x, wy = o.y - A.y, wz = o.z - A.z, b = d.x * ux + d.y * uy + d.z * uz, c = ux * ux + uy * uy + uz * uz, e = d.x * wx + d.y * wy + d.z * wz, f = ux * wx + uy * wy + uz * wz, D = c - b * b; let s = D > 1e-6 ? (f - b * e) / D : 0; s = Math.max(0, Math.min(1, s)); const t = b * s - e; if (t < 0 || t > max) return 0; const x = o.x + d.x * t - A.x - ux * s, y = o.y + d.y * t - A.y - uy * s, z = o.z + d.z * t - A.z - uz * s; return x * x + y * y + z * z < r * r ? t : 0; };
    for (const z of this.list) { if (z.state === 'dead') continue; const dx = z.x - o.x, dz = z.z - o.z; if (dx * d.x + dz * d.z < -1.5) continue; const s = z.scale; z.b.head.getWorldPosition(P); Q.set(0, .19, .02).applyQuaternion(z.b.head.getWorldQuaternion(new THREE.Quaternion())).multiplyScalar(s).add(P); let t = test(P.clone().lerp(Q, .55), Q, .15 * s); if (t) { hits.push({ z, t, head: true }); continue; } const H = z.b.hips.getWorldPosition(V(0, 0, 0)); t = test(H, P, (z.brute ? .33 : .25) * s) || test(V(z.x, z.y + .1, z.z), H, .19 * s); if (t) hits.push({ z, t, head: false }); }
    return hits.sort((a, b) => a.t - b.t);
  }
  damage(z, dmg, { head = false, kind = 'bullet', dx = 0, dz = 0 } = {}) {
    if (z.state === 'dead') return false; if (this.g.effect('insta') && !z.brute) dmg = 1e9; z.hp -= dmg; z.hitT = .16; z.slow = .12; if (z.hp > 0) return false;
    z.state = 'dead'; z.t = 0; z.fall = (dx * Math.sin(z.yaw) + dz * Math.cos(z.yaw)) > 0 ? 1 : -1; if (Math.random() < .3) z.fall *= -1; if (head || (kind === 'blast' && Math.random() < .5)) { z.headless = true; z.b.head.scale.setScalar(.001); } this.g.sound.play(head ? 'headshot' : 'die', z); this.g.onKill(z, head, kind); return true;
  }
  update(dt) {
    const G = this.g, p = G.player, L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const z = L[i]; z.t += dt; z.hitT = Math.max(0, z.hitT - dt); z.slow = Math.max(0, z.slow - dt); let sp = 0;
      if (z.state === 'dead') { if (z.t > 9 || (z.t > 4 && L.length > 26)) { z.mesh.visible = false; L.splice(i, 1); this.pool.push(z); continue; } this.pose(z, dt, 0); continue; }
      if ((z.groan -= dt) < 0) { z.groan = 3 + Math.random() * 6; if (Math.hypot(z.x - p.x, z.z - p.z) < 18) G.sound.play('groan', z); }
      const w = z.win, base = z.speed * (z.slow ? .45 : 1) * (G.stun > 0 ? 0 : 1);
      if (z.state === 'rise') { z.y = Math.min(0, -1.8 + z.t * 1.5); if (z.y >= 0) z.state = 'goto'; }
      else if (z.state === 'goto') { const dx = w.outside.x - z.x, dz = w.outside.z - z.z, d = Math.hypot(dx, dz); if (d < .35) { z.state = 'tear'; z.tear = .5; } else { sp = Math.max(1.6, base); z.x += dx / d * sp * dt; z.z += dz / d * sp * dt; this.turn(z, dx, dz, dt); } }
      else if (z.state === 'tear') {
        this.turn(z, w.mid.x - z.x, w.mid.z - z.z, dt); if (Math.hypot(p.x - w.mid.x, p.z - w.mid.z) < 1.35 && !p.down) this.swing(z, dt, 1.9);
        if (w.count > 0) { if ((z.tear -= dt * (z.brute ? 3 : 1)) < 0) { z.tear = 1.15 + Math.random() * .7; G.world.setPlank(w, false); G.sound.play('crack', w.mid); } }
        else if (!L.some(o => o !== z && o.state === 'climb' && o.win === w && o.t < .75)) { z.state = 'climb'; z.t = 0; z.sx = z.x; z.sz = z.z; } }
      else if (z.state === 'climb') { const k = Math.min(1, z.t / 1.15); z.x = z.sx + (w.inside.x - z.sx) * k; z.z = z.sz + (w.inside.z - z.sz) * k; z.y = Math.sin(k * Math.PI) * (SILL + .12); if (k >= 1) { z.y = 0; z.state = 'chase'; z.stuck = 0; } }
      else {
        const dx = p.x - z.x, dz = p.z - z.z, d = Math.hypot(dx, dz), see = d < 14 && G.nav.los(z.x, z.z, p.x, p.z), reach = z.brute ? 1.75 : 1.25;
        if (d < reach && see || z.atk > 0) { this.turn(z, dx, dz, dt); this.swing(z, dt, reach + .45); if (d > (z.brute ? 1.2 : .95) && z.speed > 2) { sp = base * .45; z.x += dx / d * sp * dt; z.z += dz / d * sp * dt; } }
        else { let q = this.dir; if (see) { q.x = dx / d; q.z = dz / d; } else if (!G.nav.dir(z.x, z.z, q)) { q.x = dx / d; q.z = dz / d; } sp = base; z.x += q.x * sp * dt; z.z += q.z * sp * dt; this.turn(z, q.x, q.z, dt); }
        for (const o of L) { if (o === z || o.state !== 'chase') continue; const ax = z.x - o.x, az = z.z - o.z, q = ax * ax + az * az, r = (z.brute || o.brute) ? .85 : .58; if (q < r * r && q > 1e-5) { const l = Math.sqrt(q), k = (r - l) / l * .5; z.x += ax * k; z.z += az * k; } }
        const gap = z.brute ? 1.15 : .88; if (d < gap && d > .01) { z.x -= dx / d * (gap - d); z.z -= dz / d * (gap - d); }
        pushOut(z, .3, G.world.colliders);
        if ((z.stuck += dt) > 3) { const mv = Math.hypot(z.x - z.lx, z.z - z.lz); if (mv < .3 && d > 3 && G.stun <= 0) { const n = G.pickWindow(); z.win = n; z.x = n.outside.x; z.z = n.outside.z; z.state = 'tear'; z.tear = 1; } z.stuck = 0; z.lx = z.x; z.lz = z.z; }
      }
      this.pose(z, dt, sp);
    }
  }
  turn(z, dx, dz, dt) { let a = Math.atan2(dx, dz) - z.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); z.yaw += a * Math.min(1, dt * 8); }
  swing(z, dt, reach) { const G = this.g, T = z.brute ? 1.15 : .85; if (z.atk <= 0) { z.atk = T; z.done = false; G.sound.play('attack', z); } z.atk -= dt; if (!z.done && z.atk < T * .5) { z.done = true; if (Math.hypot(G.player.x - z.x, G.player.z - z.z) < reach) G.hurt(z.brute ? 70 : 42, z); } }
  pose(z, dt, sp) {
    const m = z.mesh, b = z.b, t = this.g.time + z.ph; m.position.set(z.x, z.y, z.z);
    if (z.state === 'dead') { const k = Math.min(1, z.t / .55), e = k * k; m.rotation.set(-z.fall * e * -1.5, z.yaw, 0, 'YXZ'); m.position.y = z.y * (1 - k) + .13 * e - Math.max(0, z.t - 6.5) * .25; const f = Math.min(1, dt * 7); b.armL.rotation.x += (-2.5 * (z.fall < 0 ? 1 : .2) - b.armL.rotation.x) * f; b.armR.rotation.x += (-.5 - b.armR.rotation.x) * f; b.armL.rotation.z += (.5 - b.armL.rotation.z) * f; b.armR.rotation.z += (-.6 - b.armR.rotation.z) * f; b.spine.rotation.x += (.05 - b.spine.rotation.x) * f; b.legL.rotation.x += (-.25 - b.legL.rotation.x) * f; b.shinL.rotation.x += (.5 - b.shinL.rotation.x) * f; b.legR.rotation.x += (.05 - b.legR.rotation.x) * f; return; }
    m.rotation.set(0, z.yaw, 0, 'YXZ'); const run = Math.min(1, Math.max(0, (sp - 1.5) / 2.2)); z.w = (z.w || 0) + sp * dt * (z.brute ? 2.1 : 3.1 - run * .7); const s = Math.sin(z.w), c = Math.cos(z.w), mv = sp > .1 ? 1 : 0, A = (.42 + run * .45) * mv;
    b.legL.rotation.x = -s * A - run * .15; b.legR.rotation.x = s * A - run * .15; b.shinL.rotation.x = .12 + Math.max(0, c) * (.5 + run * .9) * mv; b.shinR.rotation.x = .12 + Math.max(0, -c) * (.35 + run * .9) * mv; b.hips.position.y = .95 + Math.abs(c) * .035 * mv - .03 - run * .03; b.hips.rotation.z = s * .07 * mv;
    b.spine.rotation.set(z.lean + run * .28 + (z.hitT ? -.35 : 0), s * .16 * mv, z.side * .09 + Math.sin(t * 1.3) * .05); b.head.rotation.set(-z.lean * .8 - run * .2, Math.sin(t * .9) * .2, z.side * .2 + Math.sin(t * 2.1) * .08); b.jaw.rotation.x = .18 + Math.max(0, Math.sin(t * 2.7)) * .3 + (z.atk > 0 ? .35 : 0);
    let L = -1.15 - run * .25 + Math.sin(t * 1.7) * .16 + s * .2, R = -.95 - run * .3 + Math.cos(t * 1.5) * .16 - s * .2; if (z.state === 'tear') { L = -1.75 + Math.sin(t * 8) * .5; R = -1.75 - Math.sin(t * 8) * .5; } if (z.atk > 0) { const k = 1 - z.atk / (z.brute ? 1.15 : .85), q = k < .45 ? k / .45 : 1 - (k - .45) / .55; const up = k < .45 ? -2.5 : -1.1; L = L + (up - L) * q; R = R + (up - R) * q; }
    b.armL.rotation.set(L, 0, .12); b.armR.rotation.set(R, 0, -.12); b.foreL.rotation.x = -.35 - Math.sin(t * 1.9) * .15; b.foreR.rotation.x = -.5 + Math.sin(t * 1.4) * .15; if (z.state === 'climb') { b.legL.rotation.x = -1.4; b.shinL.rotation.x = 1.5; b.spine.rotation.x = .8; b.armL.rotation.x = b.armR.rotation.x = -1.7; }
  }
}
