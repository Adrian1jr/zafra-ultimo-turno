// Ropa de la horda: sombreros de palma con la cinta y el filo gastados, el de fieltro del Capataz y los paliacates.
import * as THREE from 'three'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'; import { carga, vivo } from './luz.js';
const PI2 = Math.PI * 2, sv = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, gs = x => Math.exp(-x * x);
// ruido suave y periódico en el ángulo, de -1 a 1
const ru = (a, y, s) => (Math.sin(a * 2 + s * 1.7 + y * 9) + Math.sin(a * 3 - s * 2.9 + y * 5) * .8 + Math.sin(a * 5 + s * 4.1 - y * 13) * .55 + Math.sin(a * 9 - s + y * 21) * .3) / 2.65;
// perfil de la copa: recorrido desde el centro (m), radio relativo a la base, altura relativa
const PS = [0, .03, .055, .07, .08, .092, .11, .15, .185, .197, .205], PF = [0, .335, .61, .765, .83, .862, .885, .935, .985, 1, 1.03], PY = [1, 1, .985, .955, .9, .8, .66, .36, .09, .015, 0];
const en = (A, s) => { let i = 0; while (i < PS.length - 2 && s > PS[i + 1]) i++; const k = Math.min(1, Math.max(0, (s - PS[i]) / (PS[i + 1] - PS[i]))); return A[i] + (A[i + 1] - A[i]) * k; };
const AX = .0815, AZ = .1035, COPA = .205, ALA = .14, NA = 56, TREN = .875, LARGO = .345;
// H copa, W ala, L lados levantados, F frente y nuca caídos, P pedrada, Z hundido de arriba, O ondas, q aplastada de un lado
export const MODELOS = [{ H: .128, W: .15, L: .3, F: .24, P: .17, Z: .026, O: .055, s: 1.3 }, { H: .112, W: .12, L: .5, F: .26, P: .2, Z: .03, O: .04, s: 4.4 }, { H: .142, W: .162, L: .13, F: .34, P: .1, Z: .014, O: .11, s: 7.9, q: .3 }, { H: .13, W: .108, L: .66, F: .2, P: .22, Z: .034, O: .018, s: 2.2 }];
function punto(M, s, a, sube = 0, o = new THREE.Vector3()) {
  const sa = Math.sin(a), ca = Math.cos(a), nl = Math.hypot(sa * AZ, ca * AX), nx = sa * AZ / nl, nz = ca * AX / nl; let x, y, z;
  if (s <= COPA) { let f = en(PF, s), h = en(PY, s); const al = sv(.12, .6, h); f *= 1 - M.P * (gs((a - .62) / .42) + gs((a - PI2 + .62) / .42)) * gs((h - .8) / .34) * sv(.2, .75, f) + .02 * ru(a, h, M.s) * al; x = AX * f * sa; z = AZ * f * ca; y = M.H * h - M.Z * gs(x / .024) * sv(.7, .97, h) * (.75 + .5 * z / AZ) + .004 * ru(a, h * .4, M.s + 3) * al; if (M.q) y *= 1 - M.q * sv(.02, .075, x * .8 + z * .5 + .02) * al; }
  else { const r = (s - COPA) / ALA, w = r * M.W * (1 + .035 * ru(a, 0, M.s + 5)); x = AX * 1.03 * sa + nx * w; z = AZ * 1.03 * ca + nz * w; y = M.W * (M.L * sa * sa * r ** 2.1 - M.F * ca * ca * r ** 1.35 * (ca > 0 ? .55 : 1)) + M.W * M.O * ru(a, 0, M.s) * r * 1.6 + .0025 * ru(a * 2, 0, M.s + 9) * r; }
  o.set(x, y, z); if (sube) o.y += sube * (s > COPA ? 1 : 0), o.x += nx * sube * (s > COPA ? 0 : 1), o.z += nz * sube * (s > COPA ? 0 : 1); return o;
}
// malla de anillos: L = [recorrido, desplazamiento, v de la imagen, ala, cinta, fleco]
function anillos(M, L, du = 4) {
  const P = [], N = [], U = [], D = [], T = [], I = [], n = NA + 1, p = new THREE.Vector3(), q = new THREE.Vector3(), t = new THREE.Vector3();
  for (const [s, sube, v, al, ci, fl] of L) for (let j = 0; j < n; j++) { const a = j / NA * PI2; punto(M, s, a, sube, p); if (fl) { p.y -= .004 * fl * (1 + ru(a * 3, 0, 5)); } P.push(p.x, p.y, p.z); punto(M, Math.max(s, .004), a + .02, sube, q); punto(M, Math.max(s, .004), a - .02, sube, t); q.sub(t).normalize(); T.push(q.x, q.y, q.z, -1); U.push(j / NA * du, v); D.push(al, ci, fl ? 1 : 0); }
  for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < NA; j++) { const a = i * n + j, b = a + n; if (i || L[0][0] > 0) I.push(a, b, a + 1); I.push(b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const G = g.attributes.normal; for (let i = 0; i < L.length; i++) { const a = i * n, b = a + NA; p.set(G.getX(a) + G.getX(b), G.getY(a) + G.getY(b), G.getZ(a) + G.getZ(b)).normalize(); G.setXYZ(a, p.x, p.y, p.z); G.setXYZ(b, p.x, p.y, p.z); } if (L[0][0] === 0) for (let j = 0; j < n; j++) G.setXYZ(j, 0, 1, 0);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aDat', new THREE.Float32BufferAttribute(D, 3)); g.setAttribute('tangent', new THREE.Float32BufferAttribute(T, 4)); return g;
}
// cabo de la cinta, que cae sobre el ala
function cabo(M, a0, da, l) { const P = [], U = [], D = [], T = [], I = [], p = new THREE.Vector3(); for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const k = i / 5; punto(M, COPA - .006 + k * l, a0 + da * k + (j - .5) * (.13 - .05 * k), .004 + .005 * Math.sin(k * 5) * k, p); P.push(p.x, p.y, p.z); U.push(j * .05, .3 + k * .1); D.push(0, 1, 0); T.push(1, 0, 0, -1); if (i && j) { const b = i * 2; I.push(b - 2, b, b - 1, b, b + 1, b - 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aDat', new THREE.Float32BufferAttribute(D, 3)); g.setAttribute('tangent', new THREE.Float32BufferAttribute(T, 4)); return g; }
export function sombrero(i) {
  const M = MODELOS[i], v = s => s / LARGO * TREN, L = [0, .016, .034, .05, .062, .071, .079, .087, .097, .112, .13, .15, .168, .183, .194, COPA].map(s => [s, 0, v(s), 0, 0, 0]); for (const r of [.08, .2, .35, .5, .65, .79, .91, 1]) L.push([COPA + r * ALA, 0, v(COPA + r * ALA), r, 0, 0]); L.push([COPA + ALA, -.0032, v(COPA + ALA * .97), 1, 0, 0], [COPA + ALA * .93, -.0042, v(COPA + ALA * .9), .93, 0, 0]);
  const g = [anillos(M, L), anillos(M, [[.203, .0005, .4, 0, 1, 0], [.199, .0022, .405, 0, 1, 0], [.186, .0024, .43, 0, 1, 0], [.176, .0022, .45, 0, 1, 0], [.173, .0004, .455, 0, 1, 0]]), anillos(M, [[COPA + ALA * .985, -.001, TREN + .004, 1, 0, .01], [COPA + ALA * 1.13, -.001, .995, 1, 0, 1]])], a0 = PI2 - 1.85;
  const nu = new THREE.SphereGeometry(1, 10, 7), c = punto(M, .19, a0, .004), n = nu.attributes.position.count; nu.scale(.008, .0105, .0105); nu.rotateY(a0); nu.translate(c.x, c.y, c.z); nu.setAttribute('aDat', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, k) => k % 3 === 1 ? 1 : 0), 3)); nu.setAttribute('tangent', new THREE.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, k) => k % 4 === 0 ? 1 : k % 4 === 3 ? -1 : 0), 4)); g.push(nu, cabo(M, a0, -.22, .062), cabo(M, a0, .2, .05)); return mergeGeometries(g);
}
// ---- Paliacate: triángulo de tela simulado con tools/efectos/pano.py; aquí se rearma la misma malla ----
const LADO = 64, ATADOS = ['zPxl', 'zSir', 'zWoman'];
function panos(buf) {
  const ide = [], U = [], I = []; let n = 0; for (let j = 0; j <= LADO / 2; j++) { ide.push([]); for (let i = j; i <= LADO - j; i++) { ide[j][i] = n++; const p = i / LADO * 2 - 1, q = j / (LADO / 2); U.push((1 + p + q) / 2, (1 - p + q) / 2); } }
  for (let j = 0; j < LADO / 2; j++) for (let i = j; i < LADO - j; i++) { const a = ide[j][i], b = ide[j][i + 1], c = ide[j + 1][i + 1], d = ide[j + 1][i]; if (c !== undefined && d !== undefined) I.push(a, b, c, a, c, d); else if (c !== undefined || d !== undefined) I.push(a, b, c ?? d); }
  const D = new DataView(buf), o = {}; ATADOS.forEach((id, k) => { const P = new Float32Array(n * 3), J = new Uint8Array(n * 4), W = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const a = (k * n + i) * 14; for (let c = 0; c < 3; c++) P[i * 3 + c] = D.getInt16(a + c * 2, true) / 8192; for (let c = 0; c < 4; c++) { J[i * 4 + c] = D.getUint8(a + 6 + c); W[i * 4 + c] = D.getUint8(a + 10 + c); } }
    const g = o[id] = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true)); g.setIndex(I); g.computeVertexNormals(); }); return o;
}
const QUEMA = 'c = mix(c, vec3(.012, .01, .009) * (.5 + n * 1.4), uQue * smoothstep(.1, .5, n2 + uQue * .5));', BRASA = v => `{ float b1 = texture2D(tRuido, ${v}.xz * 5. + uT * .03).g, b2 = texture2D(tRuido, ${v}.zy * 15. + ${v}.x * 9.).r; totalEmissiveRadiance += vec3(1.3, .2, .015) * uBra * smoothstep(.6, .78, b1 * .62 + b2 * .46) * (.55 + .45 * sin(uT * 7. + b1 * 40.)); }`;
export class Ropa {
  static async carga() { const o = { flip: false }, [c, n, t, p] = await Promise.all([carga('./z/palma_c.webp', { ...o, srgb: true }), carga('./z/palma_n.webp', o), carga('./z/paliacate.webp', o), fetch('./z/panos.bin').then(r => r.arrayBuffer())]); c.wrapT = n.wrapT = THREE.ClampToEdgeWrapping; return Ropa.d = { c, n, t, p: panos(p), g: MODELOS.map((_, i) => sombrero(i)) }; }
  // un sombrero con su propio desgaste; comparte la quemadura del cuerpo que lo lleva
  static sombrero(un) {
    const x = { uSem: { value: new THREE.Vector2() }, uTin: { value: new THREE.Color(1, 1, 1) }, uCin: { value: new THREE.Color('#4a120c') }, uDes: { value: new THREE.Vector3(1.1, 0, 0) }, uQue: un.uQue, uBra: un.uBra };
    const m = vivo(new THREE.MeshStandardMaterial({ map: Ropa.d.c, normalMap: Ropa.d.n, roughness: .86, side: THREE.DoubleSide, envMapIntensity: .5 }), { clave: 'palma', extra: x, des: '.3', luz: '1.3', tono: '.8', vPars: 'attribute vec3 aDat; varying vec3 vD, vH;', vPos: 'vD = aDat; vH = position;', fPars: 'varying vec3 vD, vH; uniform vec2 uSem; uniform vec3 uTin, uCin, uDes; uniform float uQue, uBra; float moj = 0.;',
      // uDes: umbral de las mordidas del ala, sangre, fieltro
      color: `{ if (vD.z > .5 && (diffuseColor.a < .42 || uDes.z > .5)) discard; vec3 c = diffuseColor.rgb; float lu = dot(c, vec3(.4, .5, .1)), n = texture2D(tRuido, vH.xz * 2.7 + uSem).r, n2 = texture2D(tRuido, vH.zx * 7.3 + vH.y * 5. + uSem.yx).g; if (vD.y < .5 && n * .85 + n2 * .3 - lu * .35 > mix(1.3, uDes.x, smoothstep(.3, 1., vD.x))) discard;
        c *= uTin * (.7 + .5 * n) * mix(vec3(1.), vec3(.58, .5, .42), smoothstep(.35, .8, texture2D(tRuido, vH.xz * .9 + vH.y * 1.3 + uSem.yx).r * .7 + n2 * .3) * .85); c *= 1. - .32 * smoothstep(.05, 0., abs(vH.y - .005)) * step(vD.x, .3); c = mix(c, vec3(.042, .029, .02) * (.62 + .75 * n2 + .5 * n), uDes.z); c = mix(c, uCin * (.35 + lu * 2.4) * (.6 + .8 * n), vD.y); float s = smoothstep(.6, .78, texture2D(tRuido, vH.xz * 1.3 - vH.y * .8 + uSem * 3.7).g * .8 + n2 * .24) * uDes.y; c = mix(c, mix(vec3(.13, .011, .008), vec3(.035, .004, .003), smoothstep(.3, .8, s)), min(1., s * 1.3) * .9); moj = s; ${QUEMA} if (!gl_FrontFacing) c *= .6; diffuseColor = vec4(c, 1.); }`, rug: 'roughnessFactor = mix(roughnessFactor, .3, moj);', emi: BRASA('vH') });
    const s = new THREE.Mesh(Ropa.d.g[0], m); s.visible = false; s.userData = x; return s;
  }
  // paliacate atado al mismo esqueleto del cuerpo
  static paliacate(id, cuerpo, un) {
    if (!Ropa.d.p[id]) return null; const x = { uSem: { value: new THREE.Vector2() }, uTin: { value: new THREE.Color() }, uSan: { value: 0 }, uQue: un.uQue, uBra: un.uBra };
    const m = vivo(new THREE.MeshStandardMaterial({ map: Ropa.d.t, roughness: .93, side: THREE.DoubleSide, envMapIntensity: .4 }), { clave: 'pano', extra: x, des: '.3', luz: '1.3', tono: '.82', vPars: 'varying vec3 vH;', vPos: 'vH = position;', fPars: 'varying vec3 vH; uniform vec2 uSem; uniform vec3 uTin; uniform float uSan, uQue, uBra; float moj = 0.;',
      color: `{ vec3 t = diffuseColor.rgb; float n = texture2D(tRuido, vH.xy * 2.9 + uSem).r, n2 = texture2D(tRuido, vH.yx * 8.3 + vH.z * 6. + uSem.yx).g, re = gl_FrontFacing ? 1. : .45; vec3 c = uTin * (.35 + t.b * 1.05); c *= 1. - t.g * .8 * re; c = mix(c, vec3(.5, .43, .33) * (.4 + t.b * .85), t.r * .92 * re); c *= mix(vec3(1.), vec3(.42, .36, .29), smoothstep(.4, .75, n * .7 + n2 * .35)) * (.75 + .5 * n);
        float s = smoothstep(.5, .7, n * .62 + n2 * .4 + (1.45 - vH.y) * .3) * uSan; c = mix(c, vec3(.05, .005, .004), min(1., s * 1.2) * .9); moj = s; ${QUEMA} if (!gl_FrontFacing) c *= .6; diffuseColor = vec4(c, 1.); }`, rug: 'roughnessFactor = mix(roughnessFactor, .35, moj);', emi: BRASA('vH') });
    const s = new THREE.SkinnedMesh(Ropa.d.p[id], m); s.bind(cuerpo.skeleton, cuerpo.bindMatrix); s.frustumCulled = false; s.visible = false; s.userData = x; return s;
  }
}
