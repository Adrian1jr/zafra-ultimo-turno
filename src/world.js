import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as L from './layout.js';
import { PERKS, WALL_PRICE, WEAPONS } from './rules.js';
import { makeTextures, sign, glowTexture, rnd } from './textures.js';
const PI = Math.PI, col = new THREE.Color();

// Junta toda la geometría estática por material para gastar pocas llamadas de dibujo
class Builder {
  constructor() { this.lists = {}; }
  add(mat, g, x, y, z, o = {}) {
    const n = g.attributes.position.count, c = new Float32Array(n * 3); col.set(o.tint ?? '#ffffff'); for (let i = 0; i < n; i++) col.toArray(c, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), new THREE.Vector3(1, 1, 1)));
    (this.lists[mat] ||= []).push(g); return this;
  }
  box(mat, x, y0, z, w, h, d, o = {}) {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, s = o.uv ?? 2.5; const dim = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], ox = o.fit ? 0 : rnd();
    if (!o.fit) for (let i = 0; i < 24; i++) { const [a, b] = dim[i >> 2]; uv.setXY(i, uv.getX(i) * a / s + ox, uv.getY(i) * b / (o.uvh ?? s)); }
    if (o.world) for (let i = 0; i < 24; i++) { const f = i >> 2, p = g.attributes.position, X = p.getX(i) + x, Y = p.getY(i) + y0 + h / 2, Z = p.getZ(i) + z; if (f !== 2 && f !== 3) uv.setXY(i, (f < 2 ? Z : X) / s + .13 * f, Y / (o.uvh ?? s)); }
    return this.add(mat, g, x, y0 + h / 2, z, o);
  }
  cyl(mat, x, y, z, r, h, o = {}) { return this.add(mat, new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.seg ?? 16, 1, o.open), x, y, z, o); }
  ball(mat, x, y, z, r, o = {}) { const g = new THREE.SphereGeometry(r, o.seg ?? 16, 12); if (o.s) g.scale(...o.s); return this.add(mat, g, x, y, z, o); }
  ring(mat, x, y, z, r, t, o = {}) { return this.add(mat, new THREE.TorusGeometry(r, t, 8, 24), x, y, z, o); }
  flush(parent, mats, cast = true) { for (const k in this.lists) { const m = new THREE.Mesh(mergeGeometries(this.lists[k]), mats[k]); m.castShadow = cast; m.receiveShadow = true; parent.add(m); } this.lists = {}; }
}

export class World {
  constructor(scene, guns) { this.scene = scene; this.guns = guns; this.colliders = L.staticColliders(); this.doors = {}; this.windows = []; this.perks = {}; this.lamps = []; this.power = false; this.t = 0; this.build(); }
  build() {
    const tx = makeTextures(), M = this.mats = {};
    for (const k in tx) M[k] = new THREE.MeshLambertMaterial({ map: tx[k], bumpMap: tx[k], bumpScale: tx[k].userData.bump * 1.4, vertexColors: true });
    M.dark = new THREE.MeshStandardMaterial({ color: '#33383a', roughness: .55, metalness: .5, vertexColors: true });
    M.fire = new THREE.MeshBasicMaterial({ color: '#ff7a1c', vertexColors: true }); M.syrup = new THREE.MeshStandardMaterial({ color: '#3a1604', roughness: .12, metalness: .1, vertexColors: true });
    this.glow = glowTexture(); const B = new Builder(); this.B = B;
    this.sky(); this.shell(B); for (const p of L.PROPS) this.prop(B, p); B.flush(this.scene, M);
    this.doorsAndWindows(); this.cane(); this.lights(); this.machines(); this.wallGuns();
  }
  sky() {
    const s = this.scene; s.fog = new THREE.FogExp2('#13262b', .021); s.background = new THREE.Color('#13262b');
    const dome = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p;float h(vec3 q){return fract(sin(dot(q,vec3(12.98,78.23,37.71)))*43758.5);}
      void main(){vec3 d=normalize(p);float y=max(d.y,0.);vec3 c=mix(vec3(.028,.062,.07),vec3(.004,.012,.022),pow(y,.45));vec3 m=normalize(vec3(-.52,.62,.45));float k=dot(d,m);
      c+=vec3(.75,.8,.62)*smoothstep(.9986,.9991,k)+vec3(.12,.17,.15)*pow(max(k,0.),60.)+vec3(.03,.05,.05)*pow(max(k,0.),8.);
      vec3 q=floor(d*190.);c+=step(.9975,h(q))*y*vec3(.5,.6,.6)*h(q+3.);gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }` })); dome.renderOrder = -1; dome.frustumCulled = false; s.add(dome); this.dome = dome;
  }
  shell(B) {
    B.box('dirt', 0, -.3, -3, 150, .28, 130, { uv: 5 });
    for (const k in L.ZONES) { const z = L.ZONES[k], w = z.x1 - z.x0, d = z.z1 - z.z0; B.box(z.open ? 'dirt' : k === 'bodega' ? 'wood' : 'concrete', (z.x0 + z.x1) / 2, -.2, (z.z0 + z.z1) / 2, w, .2, d, { uv: z.open ? 5 : 3.2, tint: k === 'patio' ? '#c9bfa6' : '#a9a9a0' }); }
    for (const p of L.wallPieces()) { const inner = p.x0 > -27 && p.x1 < 25 && p.z0 > -19 && p.z1 < 13; B.box(inner ? 'plaster' : 'brick', (p.x0 + p.x1) / 2, p.y0, (p.z0 + p.z1) / 2, p.x1 - p.x0, p.y1 - p.y0, p.z1 - p.z0, { world: true, uv: inner ? 5 : 3, uvh: inner ? 5 : 3 }); }
    // Marcos
    const fr = (o, w, y0, y1) => { for (const s of [-1, 1]) { const a = o.at + s * (w / 2 + .04); o.axis === 'x' ? B.box('wood', a, y0, o.c, .16, y1 - y0, .54, { tint: '#7d6a50' }) : B.box('wood', o.c, y0, a, .54, y1 - y0, .16, { tint: '#7d6a50' }); } o.axis === 'x' ? B.box('wood', o.at, y1, o.c, w + .3, .16, .56, { tint: '#7d6a50' }) : B.box('wood', o.c, y1, o.at, .56, .16, w + .3, { tint: '#7d6a50' }); };
    for (const d of L.DOORS) fr(d, L.DOOR_W, 0, L.DOOR_H); for (const w of L.WINDOWS) { fr(w, L.WIN_W, L.SILL, L.WIN_H); w.axis === 'x' ? B.box('concrete', w.at, L.SILL - .1, w.c, 2, .1, .6) : B.box('concrete', w.c, L.SILL - .1, w.at, .6, .1, 2); }
    // Techos de lámina: el patio y la molienda tienen huecos por donde entra la luna
    for (const k in L.ZONES) { const z = L.ZONES[k]; if (z.open) continue; const w = z.x1 - z.x0, d = z.z1 - z.z0, n = Math.round(w / 2);
      for (let i = 0; i < n; i++) { const x = z.x0 + (i + .5) * w / n; for (let j = 0; j < 4; j++) { const hole = (k === 'molienda' && [3, 8].includes(i) && j) || (k === 'patio' && i === 4 && j > 0) || (k === 'patio' && i === 1 && j === 2) || (k === 'bodega' && i === 6 && j === 1); if (hole) continue; B.box('sheet', x, L.WALL_H + rnd() * .04, z.z0 + (j + .5) * d / 4, w / n + .04, .06, d / 4 + .05, { uv: 2 }); } }
      for (let i = 1; i < d / 3.4; i++) { const zz = z.z0 + i * 3.4; B.box('dark', (z.x0 + z.x1) / 2, 4.55, zz, w, .22, .16); B.box('dark', (z.x0 + z.x1) / 2, 4.1, zz, w, .07, .08); for (let x = z.x0 + 1; x < z.x1; x += 2) B.box('dark', x, 4.08, zz, .05, .56, .05, { rz: (x | 0) % 4 ? .6 : -.6 }); } }
    B.cyl('brick', 21, 9, -23, 1.5, 18, { r2: 1.05, seg: 14 }); B.ring('dark', 21, 17.8, -23, 1.1, .16, { rx: PI / 2 });
  }
  prop(B, p) {
    const { x, z, w, d, h } = p;
    switch (p.k) {
      case 'pillar': B.box('concrete', x, 0, z, w, h, d, { tint: '#b3aa92' }); B.box('metal', x, 0, z, w + .1, .5, d + .1); break;
      case 'crates': B.box('wood', x, 0, z, w * .95, h * .54, d * .95, { uv: 1.4 }); for (const s of [-1, 1]) B.box('wood', x + s * w * .44, 0, z, .12, h * .56, d, { tint: '#6b5438' }); B.box('wood', x - .1, h * .54, z + .06, w * .68, h * .46, d * .68, { uv: 1.2, ry: .16, tint: '#c4a97e' }); break;
      case 'sacks': { const nx = Math.round(w / .85), ny = Math.round(h / .34), nz = Math.max(1, Math.round(d / .7)); for (let j = 0; j < ny; j++) for (let i = 0; i < nx - (j === ny - 1 ? 1 : 0); i++) for (let k = 0; k < nz; k++) { const g = new THREE.SphereGeometry(.5, 12, 8), a = g.attributes.position; for (let q = 0; q < a.count; q++) { const f = v => Math.sign(v) * Math.pow(Math.abs(v) * 2, .5) / 2; a.setXYZ(q, f(a.getX(q)) * w / nx * 1.04, f(a.getY(q)) * h / ny * 1.12, f(a.getZ(q)) * d / nz * 1.04); } g.computeVertexNormals(); B.add('sack', g, x - w / 2 + (i + .5 + (j === ny - 1 ? .5 : 0)) * w / nx, (j + .5) * h / ny, z - d / 2 + (k + .5) * d / nz, { ry: (rnd() - .5) * .14, tint: rnd() > .5 ? '#d8ccb0' : '#b9a988' }); } break; }
      case 'barrels': { const n = Math.max(1, Math.round(w / 1.05)); for (let i = 0; i < n; i++) this.barrel(B, x - w / 2 + (i + .5) * w / n, .5, z); if (h > 1.5) for (let i = 0; i < n - 1; i++) this.barrel(B, x - w / 2 + (i + 1) * w / n, 1.38, z, true); break; }
      case 'coal': for (let i = 0; i < 46; i++) { const a = rnd() * 6.3, r = Math.sqrt(rnd()), g = new THREE.DodecahedronGeometry(.2 + rnd() * .22); g.setIndex([...Array(g.attributes.position.count).keys()]); B.add('dark', g, x + Math.cos(a) * r * w * .45, (1 - r) * h * .9 + .08, z + Math.sin(a) * r * d * .45, { ry: rnd() * 6, rx: rnd() * 6, tint: '#5a5a5a' }); } break;
      case 'cane': for (let i = 0; i < 54; i++) { const y = Math.floor(i / 11); B.cyl('stalk', x + (rnd() - .5) * .3, .16 + y * .27, z - d / 2 + .16 + (i % 11) * d / 11.5, .075, w * (.92 + rnd() * .14), { rz: PI / 2, ry: (rnd() - .5) * .07, seg: 7, tint: ['#ffffff', '#b8c79a', '#d9b98a'][i % 3] }); } for (const s of [-1, 1]) B.box('dark', x + s * w * .3, 0, z, .07, h, d); break;
      case 'well': B.cyl('brick', x, h / 2, z, w / 2, h, { seg: 18 }); B.cyl('syrup', x, h + .005, z, w / 2 - .2, .02); for (const s of [-1, 1]) B.box('wood', x + s * .8, h, z, .14, 1.5, .14); B.cyl('wood', x, 2.3, z, .1, 1.9, { rz: PI / 2 }); B.box('sheet', x, 2.55, z - .4, 2.3, .05, 1.1, { rx: .6 }); B.box('sheet', x, 2.55, z + .4, 2.3, .05, 1.1, { rx: -.6 }); break;
      case 'cart': B.box('wood', x, .72, z, w, .14, d); for (const s of [-1, 1]) { B.box('wood', x, .86, z + s * d * .48, w, .5, .07); for (const e of [-1, 1]) { B.ring('wood', x + e * 1.05, .56, z + s * (d / 2 + .02), .5, .06, { tint: '#8a7350' }); B.cyl('dark', x + e * 1.05, .56, z + s * (d / 2 + .02), .11, .2, { rx: PI / 2 }); for (let k = 0; k < 4; k++) B.box('wood', x + e * 1.05, .06, z + s * (d / 2 + .02), .05, 1, .05, { rz: k * PI / 4 }); } }
        for (let i = 0; i < 40; i++) B.cyl('stalk', x + (rnd() - .5) * .3, .95 + Math.floor(i / 9) * .2, z - .72 + (i % 9) * .18, .065, w * .98, { rz: PI / 2, ry: (rnd() - .5) * .1, seg: 6, tint: ['#ffffff', '#b8c79a', '#d9b98a'][i % 3] }); break;
      case 'mill': B.box('concrete', x, 0, z, w, .5, d); for (const s of [-1, 1]) { B.box('metal', x + s * 2.6, .5, z, .5, 2.7, d * .86); B.box('dark', x + s * 2.6, 3.1, z, .7, .16, d * .92); }
        for (const [yy, zz] of [[1.2, -1.05], [1.2, 1.05], [2.4, 0]]) { B.cyl('metal', x, yy, z + zz, .78, 4.8, { rz: PI / 2, seg: 22 }); for (let i = -9; i <= 9; i++) B.ring('dark', x + i * .24, yy, z + zz, .78, .035, { ry: PI / 2 }); B.cyl('dark', x, yy, z + zz, .2, 6.2, { rz: PI / 2 }); }
        for (const [yy, zz, r] of [[1.4, .5, 1.05], [2.35, -.9, .62]]) { B.cyl('metal', x + 3.5, yy, z + zz, r, .22, { rz: PI / 2, seg: 24, tint: '#b87a4a' }); for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2; B.box('metal', x + 3.5, yy + Math.cos(a) * r - .08, z + zz + Math.sin(a) * r, .22, .16, .16, { rx: a, tint: '#b87a4a' }); } B.cyl('dark', x + 3.65, yy, z + zz, .18, .3, { rz: PI / 2 }); }
        B.box('metal', x - 3.7, .5, z, 1.4, 1.5, 2.6); B.box('dark', x - 3.7, 2, z, 1.6, .1, 2.8); B.box('syrup', x, .5, z + 1.9, 4.6, .08, .4); break;
      case 'boiler': B.box('brick', x, 0, z, w * .96, .9, d * .9); B.cyl('metal', x, 2.05, z, 1.45, w * .94, { rz: PI / 2, seg: 24 }); for (let i = -2; i <= 2; i++) B.ring('dark', x + i * 1.05, 2.05, z, 1.47, .05, { ry: PI / 2 }); B.cyl('dark', x + w * .47, 2.05, z, 1.2, .16, { rz: PI / 2, seg: 24 });
        B.box('fire', x + 1, .3, z + d * .452, 1.1, .5, .02); for (let i = 0; i < 6; i++) B.box('dark', x + .5 + i * .2, .25, z + d * .47, .05, .6, .05); B.cyl('metal', x - 1, 4.3, z, .34, 1.8); B.cyl('metal', x + 1.2, 3.9, z, .14, 1.2); B.cyl('metal', x + 4, 4.4, z, .14, 5.6, { rz: PI / 2 }); B.ring('dark', x + w * .5, 2.05, z, .28, .04, { ry: PI / 2, tint: '#d04a2a' }); break;
      case 'still': B.cyl('brick', x, .35, z, 1.15, .7); B.cyl('copper', x, 1.5, z, 1.05, 1.6, { seg: 22 }); B.ball('copper', x, 2.3, z, 1.05, { s: [1, .62, 1] }); B.cyl('copper', x, 3.1, z, .3, .8, { r2: .16 }); B.cyl('copper', x + .7, 3.55, z, .13, 1.7, { rz: PI / 2 - .2 }); for (const y of [.8, 1.5, 2.2]) B.ring('dark', x, y, z, 1.07, .035, { rx: PI / 2 }); B.cyl('dark', x, 1.6, z + 1.06, .16, .06, { rx: PI / 2 }); break;
    }
  }
  barrel(B, x, y, z, lay) {
    const pts = [0, .37, .42, .45, .42, .37, 0].map((r, i) => new THREE.Vector2(r, [-.5, -.5, -.25, 0, .25, .5, .5][i])), g = new THREE.LatheGeometry(pts, 14); B.add('wood', g, x, y, z, { rx: lay ? PI / 2 : 0, tint: '#b28a58' });
    for (const k of [-.3, .3]) B.ring('dark', x, lay ? y : y + k, lay ? z + k : z, .428, .022, { rx: lay ? 0 : PI / 2 });
  }
  doorsAndWindows() {
    const s = this.scene;
    for (const d of L.DOORS) {
      const g = new THREE.Group(), B = new Builder(); for (let i = 0; i < 6; i++) B.box('wood', -1.08 + i * .433, 0, 0, .42, L.DOOR_H - .02, .1, { uv: 1.8, tint: i % 2 ? '#d0b48a' : '#a98d64' });
      for (const y of [.4, 1.35, 2.35]) B.box('metal', 0, y, 0, 2.55, .16, .18); B.box('metal', 0, .1, 0, .12, 3.05, .17, { rz: .75 }); B.flush(g, this.mats);
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(1, .5), new THREE.MeshBasicMaterial({ map: sign('$' + d.cost, { bg: '#8f2615', size: 130 }), color: '#bbb' })); tag.position.set(0, 1.8, .12); const t2 = tag.clone(); t2.rotation.y = PI; t2.position.z = -.12; g.add(tag, t2);
      g.position.set(d.axis === 'x' ? d.at : d.c, 0, d.axis === 'x' ? d.c : d.at); g.rotation.y = d.axis === 'x' ? 0 : PI / 2; s.add(g);
      const c = L.doorCollider(d); this.colliders.push(c); this.doors[d.id] = { ...d, group: g, col: c, open: false, k: 0, pos: g.position.clone() };
    }
    const pg = new THREE.BoxGeometry(1.95, .2, .055), pm = this.mats.wood; { const n = pg.attributes.position.count; pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(.95), 3)); const uv = pg.attributes.uv; for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) * .8, uv.getY(i) * .15); }
    for (const w of L.WINDOWS) {
      const g = new THREE.Group(); g.position.set(w.mid.x, 0, w.mid.z); g.rotation.y = w.axis === 'x' ? 0 : PI / 2; const planks = [];
      for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(pg, pm); m.castShadow = true; const y = L.SILL + .14 + i * .255, sd = w.axis === 'x' ? w.n : w.n; m.userData = { y, r: (rnd() - .5) * .22, z: sd * .26 + (i % 2) * sd * .05, k: 1, on: true }; m.position.set(0, y, m.userData.z); m.rotation.z = m.userData.r; g.add(m); planks.push(m); }
      s.add(g); this.windows.push({ ...w, planks, count: 6, group: g });
    }
  }
  setPlank(w, on) { const p = on ? w.planks.find(p => !p.userData.on) : [...w.planks].reverse().find(p => p.userData.on); if (!p) return false; p.userData.on = on; p.visible = true; w.count += on ? 1 : -1; return true; }
  cane() {
    const g = [], blade = (h, w, lean, a) => { const q = new THREE.PlaneGeometry(w, h, 1, 4), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + h / 2) / h; p.setXYZ(i, p.getX(i) * (1 - t * .85), t * h - t * t * lean * .5, t * t * lean); } q.computeVertexNormals(); q.rotateY(a); return q; };
    g.push(blade(3.1, .1, .15, 0), blade(3, .1, .1, PI / 2)); for (let i = 0; i < 7; i++) { const b = blade(1.5, .13, 1, i * 2.4); b.translate(0, .8 + i * .24, 0); g.push(b); }
    const geo = mergeGeometries(g), mat = new THREE.MeshLambertMaterial({ color: '#7f9455', side: THREE.DoubleSide }); this.wind = { value: 0 };
    mat.onBeforeCompile = s => { s.uniforms.wind = this.wind; s.vertexShader = 'uniform float wind;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec4 ip=instanceMatrix*vec4(0.,0.,0.,1.);float sw=sin(wind*1.3+ip.x*.35+ip.z*.28)*.12+sin(wind*2.9+ip.x*1.7)*.04;transformed.x+=sw*position.y*position.y*.16;transformed.z+=sw*position.y*.12;'); };
    const N = 3400, im = new THREE.InstancedMesh(geo, mat, N), o = new THREE.Object3D(), c = new THREE.Color(); let i = 0;
    while (i < N) { const x = -44 + rnd() * 86, z = -36 + rnd() * 66, dx = Math.max(-28 - x, x - 26, 0), dz = Math.max(-20 - z, z - 14, 0), d = Math.hypot(dx, dz); if (d < 2.4 || d > 15 || Math.hypot(x - 21, z + 23) < 2) continue; o.position.set(x, 0, z); o.rotation.set((rnd() - .5) * .2, rnd() * 6.3, (rnd() - .5) * .2); o.scale.setScalar(.8 + rnd() * .55); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setHSL(.17 + rnd() * .08, .3 + rnd() * .2, .4 + rnd() * .3)); i++; }
    im.receiveShadow = true; im.computeBoundingSphere(); this.scene.add(im);
  }
  lights() {
    const s = this.scene; s.add(new THREE.HemisphereLight('#b4d6d8', '#6a573c', 1.75));
    const m = this.moon = new THREE.DirectionalLight('#b9dcd8', 2.3); m.position.set(-26, 31, 22.5); m.target.position.set(-1, 0, -3); m.castShadow = true; m.shadow.mapSize.set(2048, 2048); Object.assign(m.shadow.camera, { left: -36, right: 36, top: 30, bottom: -30, near: 5, far: 90 }); m.shadow.bias = -.0006; m.shadow.normalBias = .05; s.add(m, m.target);
    const B = new Builder();
    for (const [x, y, z, c, i, d] of [[0, 3.7, 7.5, '#ffb35c', 34, 15], [-6.5, 3.7, -4, '#ffb35c', 36, 16], [6.5, 3.7, -15.5, '#ffb35c', 36, 16], [18.2, 1.2, -10.8, '#ff6a20', 34, 15], [17, 3.7, 6.6, '#ffc070', 38, 17], [-20, 3.7, -9, '#ffa64a', 38, 17], [-17, 3.5, 7.8, '#ffb35c', 36, 16]]) {
      const l = new THREE.PointLight(c, i * .45, d, 1.6); l.position.set(x, y, z); s.add(l); const fire = y < 2; const e = { l, base: i, fire, ph: rnd() * 9 };
      if (!fire) { const b = e.bulb = new THREE.Mesh(new THREE.SphereGeometry(.1, 12, 8), new THREE.MeshBasicMaterial({ color: c })); b.position.set(x, y + .18, z); s.add(b); B.cyl('dark', x, y + .36, z, .34, .24, { r2: .08, open: true }); B.cyl('dark', x, (y + 5) / 2 + .2, z, .018, 5 - y, { seg: 5 }); }
      this.lamps.push(e);
    }
    B.box('wood', -17, 3.9, 7.8, .12, .12, 3); B.box('wood', -17, 0, 9.3, .2, 4.1, .2);
    B.flush(s, { ...this.mats, dark: new THREE.MeshLambertMaterial({ color: '#2b2f2e', side: THREE.DoubleSide, vertexColors: true }) });
  }
  spot(p, g) { g.position.set(p.x, 0, p.z); g.rotation.y = p.face; this.scene.add(g); return g; }
  machines() {
    for (const p of L.PERK_SPOTS) { // tonel parado con letrero redondo y chorro
      const k = PERKS[p.id], g = new THREE.Group(), B = new Builder(); B.box('wood', 0, 0, 0, 1.05, .34, .9, { uv: 1 }); this.barrel(B, 0, .9, 0); this.barrel(B, 0, .92, 0); B.cyl('copper', 0, .82, .5, .035, .22, { rx: PI / 2 }); B.cyl('copper', 0, .76, .6, .03, .14); B.box('wood', 0, 1.4, -.1, .1, .75, .1);
      for (let i = 0; i < 3; i++) B.cyl('dark', -.24 + i * .24, 1.5, .1, .05, .2, { r2: .025, seg: 8, tint: '#9fd0a0' }); B.flush(g, this.mats);
      const face = new THREE.Mesh(new THREE.CircleGeometry(.5, 28), new THREE.MeshBasicMaterial({ map: this.cap(p.id, k), transparent: true })); face.position.set(0, 2.1, .06); g.add(face); const back = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, .08, 21), this.mats.wood.clone()); back.material.vertexColors = false; back.rotation.x = PI / 2; back.position.set(0, 2.1, 0); g.add(back);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: k.color, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .5 })); halo.scale.setScalar(2.6); halo.position.set(0, 2.05, .15); g.add(halo);
      this.spot(p, g); this.perks[p.id] = { ...p, face3: face, halo, on: !!k.free };
    }
    { // Trapiche: prensa vertical que mejora armas
      const g = new THREE.Group(), B = new Builder(); B.box('concrete', 0, 0, 0, 2.6, .4, 2.2); for (const s of [-1, 1]) B.box('wood', s * 1.12, .4, 0, .3, 2.1, .5, { tint: '#8d6a42' }); B.box('wood', 0, 2.4, 0, 2.7, .3, .6, { tint: '#8d6a42' }); B.box('copper', 0, .4, .72, 1.6, .34, .6); B.box('syrup', 0, .74, .72, 1.45, .02, .46); B.flush(g, this.mats);
      this.rollers = [-.58, 0, .58].map((x, i) => { const r = new THREE.Group(), b = new Builder(); b.cyl('metal', 0, 0, 0, .28, 1.6, { seg: 14 }); for (let k = 0; k < 10; k++) { const a = k / 10 * PI * 2; b.box('metal', Math.cos(a) * .3, .55, Math.sin(a) * .3, .1, .26, .1, { ry: -a, tint: '#c98a50' }); } b.flush(r, this.mats); r.position.set(x, 1.45, 0); r.userData.s = i % 2 ? -1 : 1; g.add(r); return r; });
      const s = new THREE.Mesh(new THREE.PlaneGeometry(2.3, .62), new THREE.MeshBasicMaterial({ map: sign('EL TRAPICHE', { h: 140, bg: '#24110a', fg: '#f0a52c', size: 96 }) })); s.position.set(0, 3.02, .1); const s2 = s.clone(); s2.rotation.y = PI; s2.position.z = .06; g.add(s, s2); this.trapSign = s.material;
      this.trapGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: '#ff9a20', blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })); this.trapGlow.scale.setScalar(3.4); this.trapGlow.position.set(0, 1.4, .7); g.add(this.trapGlow); this.trapSlot = new THREE.Group(); this.trapSlot.position.set(0, 1.5, .75); g.add(this.trapSlot); this.spot(L.TRAPICHE, g);
    }
    { const g = new THREE.Group(), B = new Builder(); B.box('metal', 0, 1, -.1, .8, 1.1, .2); B.flush(g, this.mats); this.lever = new THREE.Group(); const b = new Builder(); b.box('dark', 0, 0, 0, .08, .55, .08); b.ball('fire', 0, .58, 0, .09, { tint: '#ff4020' }); b.flush(this.lever, this.mats); this.lever.position.set(0, 1.5, .08); this.lever.rotation.x = .7; g.add(this.lever);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1.3, .4), new THREE.MeshBasicMaterial({ map: sign('CALDERA', { h: 158, bg: '#8f2615', size: 100 }), color: '#ccc' })); s.position.set(0, 2.45, .02); g.add(s); this.spot(L.SWITCH, g); }
    { // La Tómbola: jaula giratoria de feria
      const g = this.tombola = new THREE.Group(), B = new Builder(); B.box('wood', 0, 0, 0, 1.9, .16, 1, { tint: '#c0482c' }); for (const s of [-1, 1]) { B.box('wood', s * .88, .16, 0, .1, .8, .5, { tint: '#e3b23c' }); } B.flush(g, this.mats);
      const d = this.drum = new THREE.Group(), b = new Builder(); const C = ['#c8321f', '#f0e2bd', '#2f8f86', '#e8a02c']; for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; b.box('wood', 0, Math.cos(a) * .44 - .08, Math.sin(a) * .44, 1.55, .035, .16, { rx: a, tint: C[i % 4], uv: 4 }); } for (const s of [-1, 1]) b.cyl('wood', s * .78, 0, 0, .47, .05, { rz: PI / 2, seg: 24, tint: s > 0 ? '#c8321f' : '#2f8f86' }); b.cyl('dark', 0, 0, 0, .05, 1.95, { rz: PI / 2 }); b.box('dark', 1, -.28, 0, .06, .3, .06); b.cyl('dark', 1.08, -.27, 0, .04, .2, { rz: PI / 2 }); b.flush(d, this.mats); d.position.y = .92; g.add(d);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .46), new THREE.MeshBasicMaterial({ map: sign('LA TÓMBOLA', { h: 140, bg: '#17534e', fg: '#f7d774', size: 100 }), side: THREE.DoubleSide })); s.position.set(0, 2.75, -.2); g.add(s);
      this.bulbs = []; for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.04, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffd36a' })); m.position.set(-.8 + (i % 6) * .32, i < 6 ? 3.03 : 2.47, -.17); g.add(m); this.bulbs.push(m); }
      const beam = this.beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, .3, 9, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ffcf5a', transparent: true, opacity: .045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.position.y = 5.8; g.add(beam);
      this.prize = new THREE.Group(); this.prize.position.y = 1.75; g.add(this.prize); this.scene.add(g); this.moveTombola(0); }
  }
  moveTombola(i) { this.tombolaAt = i; const p = L.TOMBOLA_SPOTS[i]; this.tombola.position.set(p.x, 0, p.z); this.tombola.rotation.y = p.face; for (const c of this.colliders) if (c.tomb) c.off = false; }
  cap(id, k) { // corcholata
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128); g.fillStyle = k.color; g.beginPath(); for (let i = 0; i <= 84; i++) { const a = i / 84 * PI * 2, r = 117 + Math.cos(a * 21) * 8; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.fillStyle = '#1b120c'; g.beginPath(); g.arc(0, 0, 97, 0, 7); g.fill(); g.fillStyle = k.color; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = k.name.toUpperCase().split(' ').filter(x => x !== 'DE'); w.forEach((s, i) => { let z = 64; do { g.font = `800 ${z}px "Big Shoulders Stencil Display"`; z -= 2; } while (g.measureText(s).width > 158); g.fillText(s, 0, (i - (w.length - 1) / 2) * 56 + 4); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  wallGuns() {
    for (const w of L.WALL_GUNS) {
      const g = new THREE.Group(), B = new Builder(); B.box('wood', 0, 1.05, -.0, 1.5, .8, .04, { uv: 1.6, tint: '#5c5044' }); B.flush(g, this.mats, false);
      const m = this.guns.show(w.id, true); m.scale.multiplyScalar(w.id === 'KAR98K' || w.id === 'M14' ? 1.15 : 1.3); m.position.set(0, 1.55, .06); g.add(m);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .3), new THREE.MeshBasicMaterial({ map: sign(`${WEAPONS[w.id].name}  $${WALL_PRICE[w.id]}`, { h: 110, bg: null, border: false, size: 84 }), transparent: true })); s.position.set(0, 1.22, .05); g.add(s); this.spot(w, g);
    }
  }
  openDoor(id) { const d = this.doors[id]; d.open = true; this.colliders.splice(this.colliders.indexOf(d.col), 1); }
  setPower() { this.power = true; for (const k in this.perks) this.perks[k].on = true; }
  update(dt, cam) {
    const t = this.t += dt; this.wind.value = t; this.dome.position.copy(cam);
    for (const e of this.lamps) { const f = e.fire ? .8 + Math.sin(t * 9 + e.ph) * .1 + Math.sin(t * 23) * .08 : this.power ? 1 : (.4 + (Math.sin(t * 13 + e.ph) * Math.sin(t * 2.1 + e.ph * 3) > .82 ? -.3 : 0)); e.l.intensity = e.base * f; if (e.bulb) e.bulb.material.color.set(e.l.color).multiplyScalar(this.power ? 1.6 : f * 1.4); }
    for (const k in this.doors) { const d = this.doors[k]; if (d.open && d.k < 1) { d.k = Math.min(1, d.k + dt * .9); d.group.position.y = d.k * d.k * 2.72; } }
    for (const w of this.windows) for (const p of w.planks) { const u = p.userData, to = u.on ? 1 : 0; if (u.k === to) continue; u.k = to ? Math.min(1, u.k + dt * 4) : Math.max(0, u.k - dt * 1.4); const q = 1 - u.k; if (to) { p.position.set(0, u.y, u.z + Math.sign(u.z) * q * 1.1); p.rotation.set(0, 0, u.r + q); } else { p.position.set(q * .3, Math.max(.05, u.y + q * .7 - q * q * 3), u.z + Math.sign(u.z) * q * 1.1); p.rotation.set(q * 3, 0, u.r + q * 2); if (!u.k) p.visible = false; } }
    for (const k in this.perks) { const p = this.perks[k]; p.face3.material.color.setScalar(p.on ? 1.25 : .2); p.halo.material.opacity = p.on ? .3 + Math.sin(t * 3 + p.x) * .06 : 0; }
    this.trapSign.color.setScalar(this.power ? 1.3 : .25); this.lever.rotation.x += ((this.power ? 2.4 : .7) - this.lever.rotation.x) * Math.min(1, dt * 7);
    this.bulbs.forEach((b, i) => b.material.color.set((i + (t * 6 | 0)) % 3 ? '#6b3f12' : '#ffe09a'));
  }
}
