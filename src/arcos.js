// Rayos: listones de luz que se quiebran como una descarga y se vuelven a torcer veinte veces por segundo. Sirven igual en el mapa que pegados a un arma.
import * as THREE from 'three'; import { SUA, ROCE } from './post.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = (a, b) => a + Math.random() * (b - a), P = 33, v1 = V(), v2 = V(), v3 = V(); // P: puntos por rayo, potencia de dos más uno
const VS = 'attribute vec3 aT, aC; attribute float aL; varying vec3 vC; varying float vX, vZ; void main() { vec4 m = modelViewMatrix * vec4(position, 1.); vec2 d = (modelViewMatrix * vec4(aT, 0.)).xy; float l = length(d); d = l > 1e-6 ? d / l : vec2(0., 1.); vX = sign(aL); m.xy += vec2(-d.y, d.x) * vX * max(abs(aL), -m.z * .0045); vC = aC; vZ = -m.z; gl_Position = projectionMatrix * m; }';
const FS = 'varying vec3 vC; varying float vX; void main() { float x = abs(vX), f = fwidth(vX), n = smoothstep(.22 + f * 1.2, .05, x) / (1. + f * 1.4), h = pow(max(0., 1. - x), 2.6); vec3 c = vC * h * .8 + mix(vC, vec3(max(vC.r, max(vC.g, vC.b))), .42) * n * 2.; gl_FragColor = vec4(c, 1.); }';
export class Arcos {
  // mundo: se funde con las paredes y con la niebla. Si no, sólo lo tapa el arma que lo trae
  constructor(N, mundo) {
    this.N = N; this.L = []; const g = new THREE.BufferGeometry(), I = [], A = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(N * P * 2 * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.p = A('position', 3); this.q = A('aT', 3); this.c = A('aC', 3); this.l = A('aL', 1);
    for (let i = 0; i < N; i++) for (let k = 0; k < P - 1; k++) { const b = (i * P + k) * 2; I.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } g.setIndex(I); g.setDrawRange(0, 0);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: mundo ? { ...SUA } : {}, vertexShader: VS, fragmentShader: mundo ? ROCE + FS.replace('vec4(c, 1.)', 'vec4(c * roce(.16) * bruma().a, 1.)') : FS, transparent: true, depthTest: !mundo, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); this.m.frustumCulled = false; this.m.renderOrder = 8;
  }
  // De a hasta b. w: grueso con todo y resplandor. d: segundos. amp: qué tanto se sale de la línea. c: color. v: hacia dónde se va corriendo. ramas: brazos sueltos que le salen
  pon(a, b, { w = .05, d = .16, amp = .16, c, k = 1, v = null, ramas = 0 } = {}) {
    const n = (a0, b0, o) => { if (this.L.length >= this.N) this.L.shift(); const r = { a: a0, b: b0, t: 0, j: 0, f: 1, p: new Float32Array(P * 3), ...o }; this.L.push(r); return r; }, r = n(a.clone(), b.clone(), { w, d, amp, c, k, v }), l = a.distanceTo(b);
    for (let i = 0; i < ramas; i++) n(V(), V(), { w: w * .55, d: d * R(.5, .9), amp: amp * 1.3, c, k: k * .6, pa: r, i: 2 + Math.random() * (P - 5) | 0, s: V(R(-1, 1), R(-1, 1), R(-1, 1)).setLength(l * R(.12, .3)).addScaledVector(v1.copy(b).sub(a), .12) }); return r;
  }
  // Parte el tramo a la mitad y lo empuja, una y otra vez, cada vez menos
  tuerce(r) {
    const p = r.p; r.f = R(.55, 1.25); if (r.pa) { r.a.fromArray(r.pa.p, r.i * 3); r.b.copy(r.a).add(r.s).addScaledVector(v3.set(R(-1, 1), R(-1, 1), R(-1, 1)), r.s.length() * .25); } r.a.toArray(p, 0); r.b.toArray(p, (P - 1) * 3); let q = r.a.distanceTo(r.b) * r.amp * .85;
    for (let s = P - 1; s > 1; s >>= 1, q *= .58) for (let i = 0; i < P - 1; i += s) { const a = i * 3, b = (i + s) * 3, m = (i + (s >> 1)) * 3; for (let k = 0; k < 3; k++) p[m + k] = (p[a + k] + p[b + k]) / 2 + R(-1, 1) * q; }
  }
  update(dt) {
    let n = 0; const L = this.L, A = this.p.array, T = this.q.array, C = this.c.array, W = this.l.array; for (let i = L.length - 1; i >= 0; i--) if ((L[i].t += dt) >= L[i].d) L.splice(i, 1);
    for (const r of L) {
      if (r.v) { r.a.addScaledVector(r.v, dt); r.b.addScaledVector(r.v, dt); } if ((r.j -= dt) <= 0) { r.j = R(.03, .055); this.tuerce(r); } const e = r.k * r.f * Math.sqrt(Math.max(0, 1 - r.t / r.d)), p = r.p;
      for (let i = 0; i < P; i++) { const o = (n * P + i) * 2, a = Math.max(0, i - 1) * 3, b = Math.min(P - 1, i + 1) * 3, f = e * (r.pa ? 1 - i / (P - 1) : 1), w = r.w * (r.pa ? 1 - .7 * i / (P - 1) : 1); for (let s = 0; s < 2; s++) { const j = o + s, h = j * 3; for (let k = 0; k < 3; k++) { A[h + k] = p[i * 3 + k]; T[h + k] = p[b + k] - p[a + k]; } C[h] = r.c.r * f; C[h + 1] = r.c.g * f; C[h + 2] = r.c.b * f; W[j] = s ? w : -w; } } n++;
    }
    this.m.geometry.setDrawRange(0, n * (P - 1) * 6); this.m.visible = n > 0; if (n) for (const a of [this.p, this.q, this.c, this.l]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * P * 2 * a.itemSize); a.needsUpdate = true; }
  }
}
