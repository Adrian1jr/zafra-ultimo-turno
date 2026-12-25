// Lo que tiene vida propia en las armas míticas mientras las traes en la mano: los cocuyos del globo, los pilotos y el arco de La Centella, la aguja y el tanque de El Norte.
import * as THREE from 'three'; import { U, vivo } from './luz.js'; import { SUA } from './post.js'; import { Arcos } from './arcos.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mez = (a, b, k) => a + (b - a) * k, FZ = V(0, 0, 1), q1 = new THREE.Quaternion();
// Color de la energía: normal y pasada por el Trapiche
export const ENERGIA = {}; for (const [k, l] of [['cocuyo', ['#6cff3a', '#ff4d1c']], ['centella', ['#86b8ff', '#ffbe5c']], ['norte', ['#58d4e8', '#b884ff']]]) ENERGIA[k] = l.map(c => new THREE.Color(c));
// Cómo las deja el Trapiche. c: color del melado. k: cuánto pinta parejo, cuánto según lo claro de la pieza, qué tanto tapa y si el peltre azul se vuelve rojo. v: las vetas que brillan
export const MELADO = { base: { c: [.62, .3, .07], k: [.35, 1.8, .72, 0], v: [1.25, .46, .08] }, cocuyo: { c: [.5, .1, .03], k: [.1, .9, .12, 1], v: [1.4, .3, .04] }, centella: { c: [.62, .3, .07], k: [.06, 1.1, .6, 0], v: [1.4, .7, .16] }, norte: { c: [.5, .24, .1], k: [.06, 1, .55, 0], v: [.75, .34, 1.35] } };
// Materiales que no son metal ni madera: el vidrio se ve por la orilla y lo que brilla lleva algo revuelto adentro
export function especial(m) {
  const vista = 'float cV = abs(dot(normalize(vViewPosition), normal)); ';
  if (m.name === 'vidrio') { const uGlo = { value: new THREE.Color(0, 0, 0) }, v = vivo(new THREE.MeshStandardMaterial({ name: m.name, color: m.color, roughness: .06, transparent: true, depthWrite: false }), { mano: 1, clave: 'globo', luz: '2.2', tono: '.7', extra: { uGlo }, fPars: 'uniform vec3 uGlo;', emi: `${vista}float bG = pow(max(0., 1. - cV), 2.2), rG = smoothstep(.07, .0, abs(normal.x + .42)) * smoothstep(.9, .4, abs(normal.y)); diffuseColor.a = .04 + .4 * bG + rG * .3; totalEmissiveRadiance += (sonda(uOjo, vec3(0., 1., 0.)) * .8 + .006) * rG + uGlo * (.12 + bG);` }); v.userData.glo = uGlo; return v; }
  if (/^energia\d/.test(m.name)) return vivo(m, { mano: 1, clave: 'foco', luz: '1.6', tono: '.5', emi: `${vista}totalEmissiveRadiance *= .3 + .9 * cV * cV;` });
  if (m.name === 'energia') return vivo(m, { mano: 1, clave: 'energia', luz: '1.6', tono: '.5', vPars: 'varying vec3 vE;', vPos: 'vE = position * length(modelMatrix[0].xyz) * 134.;', fPars: 'varying vec3 vE;', emi: `${vista}float nE = texture2D(tRuido, normal.xy * .1 + vec2(vE.z * .011 + uT * .021, vE.x * .02 - uT * .033)).r * texture2D(tRuido, normal.yx * .17 + vec2(vE.z * .027 - uT * .047, uT * .019)).g; totalEmissiveRadiance *= (.25 + .95 * cV * cV) * (.15 + 5. * nE * nE);` }); return null;
}
// El vidrio en la versión ligera, la que flota en la caja y pasa por el Trapiche: sólo se ve la orilla, con luz verde adentro
export const vidrioLigero = m => vivo(new THREE.MeshStandardMaterial({ name: m.name, color: m.color, roughness: .1, transparent: true, depthWrite: false }), { clave: 'globo2', luz: '1.2', emi: 'float cV = abs(dot(normalize(vViewPosition), normal)), bG = pow(max(0., 1. - cV), 2.2); diffuseColor.a = .05 + .5 * bG; totalEmissiveRadiance += vec3(.1, .62, .03) * (.1 + bG);' });
// Un resorte para la aguja, los destellos y lo que tarda en llenarse
const sigue = (o, k, meta, dt, v) => { o[k] += (meta - o[k]) * Math.min(1, dt * v); };
// ---- El Cocuyo: luces que dan vueltas adentro del globo. Las que siguen prendidas son la carga que te queda ----
export class Enjambre {
  // n: qué parte de las luces está prendida
  constructor(n = 0, c = ENERGIA.cocuyo[0]) {
    const N = 38, g = new THREE.BufferGeometry(), s = new Float32Array(N * 4); for (let i = 0; i < N; i++) s.set([Math.random(), (i + .5) / N, Math.random(), Math.random()], i * 4); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 4)); this.u = { uT: U.uT, rS: SUA.rS, uN: { value: n }, uF: { value: 0 }, uC: { value: new THREE.Color().copy(c) } };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 aS; uniform float uT, uN, uF; uniform vec2 rS; varying float vA; void main() { float t = uT * (.6 + .8 * aS.x) + aS.w * 40.; vec3 d = normalize(vec3(sin(t * 1.3 + aS.z * 9.), .8 * sin(t * .83 + aS.w * 7.), cos(t * 1.1 + aS.z * 5.)) + .001); vec4 m = modelViewMatrix * vec4(d * (2.8 + 5.2 * sqrt(fract(aS.w * 7.3 + aS.x)) + .4 * sin(t * 2.1 + aS.w * 20.)), 1.); gl_Position = projectionMatrix * m; float o = .5 + .5 * sin(uT * (1.7 + 2.6 * aS.x) + aS.w * 40.); vA = smoothstep(.02, -.02, aS.y - uN) * (.22 + .78 * o * o) * (1. + uF * 1.5); gl_PointSize = clamp(rS.y * projectionMatrix[1][1] * .5 * (.0095 + .006 * aS.z) * (1. + uF * .7) / max(.05, -m.z), 2., 120.); }', fragmentShader: 'uniform vec3 uC; varying float vA; void main() { float d = length(gl_PointCoord - .5) * 2.; if (d > 1. || vA < .01) discard; float k = pow(max(0., 1. - d), 2.4); gl_FragColor = vec4((uC * k * 1.5 + mix(uC, vec3(1.), .5) * smoothstep(.26, .1, d) * 1.7) * vA, 1.); }' })); this.m.frustumCulled = false; this.m.renderOrder = 3; this.m.position.set(0, 12.57, 2.05); /* centro del globo en el marco del arma */
  }
}
class Cocuyos extends Enjambre {
  constructor(D) { super(); this.D = D; this.n = this.f = 0; this.c = this.m.position; D.arma.add(this.m); }
  tinta(c) { this.u.uC.value.copy(c); this.col = c; for (const m of this.D.mats) if (m.name === 'energia') m.emissive.copy(c); }
  tira() { this.f = 1; }
  update(dt, A, s) { const L = A.lin, fuera = L?.k === 'recarga' && L.carga && L.t > 20; sigue(this, 'n', fuera ? 0 : s.carga, dt, fuera ? 9 : 5); this.f *= Math.exp(-dt * 7); this.u.uN.value = this.n * 1.04; this.u.uF.value = this.f; const b = this.n * (.8 + .2 * Math.sin(U.uT.value * 3.1)) + this.f * 1.4, fr = L?.k === 'recarga' && L.t < 31 || !L && !s.carga ? .15 + 1.6 * s.carga : 1.8; /* el frasco gastado sale apagado */ for (const m of this.D.mats) if (m.name === 'energia') m.emissiveIntensity = fr; else if (m.name === 'vidrio') m.userData.glo.value.copy(this.col).multiplyScalar(b * .13); this.luz = b * .055; }
  libera() { this.m.geometry.dispose(); this.m.material.dispose(); }
}
// ---- La Centella: un piloto por cuarto de batería y un arco que se sube por las bobinas ----
class Pilotos {
  constructor(D) { this.D = D; this.ar = new Arcos(14, false); D.arma.add(this.ar.m); this.P = [0, 1, 2, 3].map(i => D.mats.find(m => m.name === 'energia' + i)); this.k = [0, 0, 0, 0]; this.t = 1; this.f = 0; this.c = V(0, 30, 60); }
  tinta(c) { this.col = c; }
  // El arco nace entre las dos bobinas, cerca de quien dispara, y corre hacia la boca
  arco(k, vel) { const y = R(29.5, 32), z = R(34, 44), d = 62 / vel; this.ar.pon(V(-R(7.5, 9.5), y, z), V(R(7.5, 9.5), y, z), { w: .009 * k, d, amp: .2, c: this.col, k: 1.1 * k, v: V(0, 0, vel), ramas: k > 1 ? 2 : 0 }); }
  boca(k) { const a = R(6.28), b = a + R(1.6, 3), r = 4; this.ar.pon(V(Math.sin(a) * r, 22.28 + Math.cos(a) * r, 109.5), Math.random() < .5 ? V(Math.sin(b) * r, 22.28 + Math.cos(b) * r, 109.5) : V(Math.sin(a) * 5.6, 22.28 + Math.cos(a) * 5.6, 97), { w: .008 * k, d: R(.08, .2), amp: .22, c: this.col, k }); }
  tira() { this.f = 1; for (let i = 0; i < 3; i++) this.arco(.9, R(180, 320)); for (let i = 0; i < 3; i++) this.boca(.85); }
  update(dt, A, s) {
    const L = A.lin, sin = L?.k === 'recarga' && L.t > 44 && L.t < 104, n = sin ? 0 : Math.ceil(s.carga * 4 - 1e-3), llega = L?.k === 'recarga' && L.t >= 104 ? (L.t - 104) / 5 : 9; this.f *= Math.exp(-dt * 6);
    this.P.forEach((m, i) => { const on = i < n && i < llega; sigue(this.k, i, on ? 1 : 0, dt, on ? 16 : 7); if (!m) return; m.emissive.set('#ff9a2a'); m.emissiveIntensity = .02 + this.k[i] * 2.3 * (.9 + .1 * Math.sin(U.uT.value * 47 + i * 2)) + this.f * (on ? 3 : 0); });
    if (n && (this.t -= dt) <= 0) { this.t = R(.5, 2.4); if (Math.random() < .55) this.arco(.75, R(70, 120)); else this.boca(.7); A.sonar?.('arco'); } this.ar.update(dt); this.luz = (this.ar.L.length ? .1 : 0) + this.f * .5;
  }
  libera() {}
}
// ---- El Norte: la aguja sube con cada bombeo y el tanque se enciende con la presión ----
class Presion {
  constructor(D) { this.D = D; this.ag = D.by.aguja_norte; this.q = this.ag?.quaternion.clone(); this.p = this.a = this.v = this.f = 0; this.c = V(0, 14, 24); }
  tinta(c) { this.col = c; for (const m of this.D.mats) if (m.name === 'energia') m.emissive.copy(c); }
  tira() { this.f = 1; this.v = -9; }
  update(dt, A, s) {
    sigue(this, 'p', clamp(s.carga + (A.bombeo || 0) * s.una), dt, 9); this.f *= Math.exp(-dt * 8); let h = dt; while (h > 0) { const e = Math.min(h, .008); this.v += ((this.p - this.a) * 420 - this.v * 14) * e; this.a += this.v * e; h -= e; } this.a = clamp(this.a, -.03, 1.06); // la aguja se pasa tantito antes de marcar
    if (this.ag) this.ag.quaternion.copy(this.q).multiply(q1.setFromAxisAngle(FZ, -mez(-2.2, 2.2, this.a) + (this.p > .02 ? Math.sin(U.uT.value * 31) * .012 : 0))); for (const m of this.D.mats) if (m.name === 'energia') m.emissiveIntensity = .06 + .8 * this.p ** 1.4 + this.f * 1.6; this.luz = this.p * .06 + this.f * .3;
  }
  libera() {}
}
export const vida = (id, D) => { const K = { cocuyo: Cocuyos, centella: Pilotos, norte: Presion }[id]; return K && D.arma ? new K(D) : null; };
