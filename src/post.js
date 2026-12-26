// Imagen final: escena en HDR con MSAA, niebla volumétrica iluminada por el horneado, resplandor, ACES y revelado de película.
import * as THREE from 'three'; import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'; import { FXAAShader } from 'three/addons/shaders/FXAAShader.js'; import { U } from './luz.js';
const u = value => ({ value }), VS = 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }', mat = (fragmentShader, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o });
export const ARMA = .06; // franja de profundidad reservada al arma en primera persona
const PROF = /* glsl */`uniform sampler2D tZ; uniform float zn, zf; float lin(vec2 p) { float d = clamp((texture2D(tZ, p).r - ${ARMA.toFixed(2)}) / ${(1 - ARMA).toFixed(2)}, 0., 1.); return zn * zf / (zf - d * (zf - zn)); }`;
export const NIE = { tN: u(null), nO: u(new THREE.Vector3()), nP: u(new THREE.Vector3(1, 1, 1)), nN: u(new THREE.Vector3(1, 1, 1)), mF: u(new THREE.Vector3()), dens: u(.03), alba: u(new THREE.Vector3(1, 1, 1)), foco: u(new THREE.Vector4()), focoD: u(new THREE.Vector3(0, 0, -1)), focoC: u(new THREE.Vector3()), pF: u([0, 1, 2, 3].map(() => new THREE.Vector4())), cF: u([0, 1, 2, 3].map(() => new THREE.Vector3())), fondo: u(new THREE.Vector3()) };
// Lo que usan las partículas para fundirse con la escena y con la niebla
export const SUA = { tZ: u(null), zn: u(.1), zf: u(200), tF: u(null), rS: u(new THREE.Vector2(1, 1)), sim: u(0), dens: NIE.dens, fondo: NIE.fondo };
export const ROCE = /* glsl */`${PROF} uniform sampler2D tF; uniform vec2 rS; uniform float sim, dens; uniform vec3 fondo; varying float vZ;
float roce(float b) { vec2 p = gl_FragCoord.xy / rS; if (texture2D(tZ, p).r < ${ARMA.toFixed(2)}) discard; float d = lin(p) - vZ; if (d <= 0.) discard; return min(1., d / b); }
vec4 bruma() { if (sim > .5) { float a = exp(-dens * vZ * .55); return vec4(fondo * (1. - a), a); } vec2 p = gl_FragCoord.xy / rS; vec4 f = texture2D(tF, p); float T = pow(clamp(f.a, 1e-4, .9999), clamp(vZ / min(lin(p), 58.), 0., 1.)); return vec4(f.rgb * (1. - T) / max(1e-4, 1. - f.a), T); }
`;
const NIEBLA = /* glsl */`
${PROF} varying vec2 v; uniform highp sampler3D tN; uniform sampler2D tRuido; uniform mat4 iP, cW; uniform vec3 nO, nP, nN, mF, L0, L1, L2, amb, focoD, focoC, fondo; uniform vec4 foco; uniform vec4 pF[4]; uniform vec3 cF[4]; uniform float dens, uT, uCom; uniform vec3 alba; uniform vec2 res;
void main() {
  vec4 q = iP * vec4(v * 2. - 1., 1., 1.); vec3 dv = q.xyz / q.w; dv /= -dv.z; float z = lin(v), L = length(dv); vec3 D = mat3(cW) * dv / L, O = cW[3].xyz; float T = 1., fin = min(z * L, 58.); vec3 S = vec3(0.);
  vec2 g = floor(gl_FragCoord.xy); float j = fract(52.9829189 * fract(dot(g, vec2(.06711056, .00583715)))); float ant = 0.; const int N = PASOS;
  for (int i = 0; i < N; i++) { float k = (float(i) + j) / float(N), t = fin * k * k * .8 + fin * k * .2, sg = t - ant; ant = t; if (sg <= 0.) continue; vec3 p = O + D * (t - sg * .5), c = (p - nO) / nP; vec4 m = texture(tN, (clamp(c, vec3(0.), nN - 1.) + .5) / nN); vec3 l = m.rgb * m.rgb * mF; float f = 1. + .13 * sin(uT * 9.1 + p.x * .8) * sin(uT * 5.3 + p.z * .7);
    float n1 = texture2D(tRuido, p.xz * .021 + vec2(uT * .0055, uT * .003) + p.y * .017).r, n2 = texture2D(tRuido, p.xz * .067 + vec2(-uT * .009, uT * .011) - p.y * .05).g; float d = m.a * dens * (.25 + 2.3 * smoothstep(.3, .72, n1 * .62 + n2 * .42)); float hi = p.y - (nO.y + nP.y * (nN.y - 1.)); d *= hi > 0. ? exp(-hi * .22) : 1.;
    l *= alba; vec3 li = l.r * L0 + l.g * L1 + l.b * f * L2; li *= pow(max(li.r, max(li.g, li.b)) + 2e-4, uCom - 1.); li += amb * .5; for (int b = 0; b < 4; b++) { vec3 w = pF[b].xyz - p; li += cF[b] / (pF[b].w + dot(w, w)); }
    vec3 w = p - foco.xyz; float r2 = dot(w, w), cs = dot(w, focoD) / sqrt(r2 + 1e-4); li += focoC * smoothstep(foco.w, foco.w + .13, cs) * min(1., r2 * 3.) / (.8 + r2);
    float a = exp(-d * sg); S += T * (1. - a) * li; T *= a; }
  // más allá del último paso, el fondo se disuelve en el color de la bruma
  if (z * L > 58.) { float a = exp(-dens * max(0., 1. - D.y * 5.) * 26.); S += T * (1. - a) * fondo; T *= a; }
  gl_FragColor = vec4(S, T);
}`;
const SUAVE = /* glsl */`${PROF} varying vec2 v; uniform sampler2D tA; uniform vec2 px; void main() { float z = lin(v), w = 0.; vec4 s = vec4(0.); for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) { vec2 p = v + (vec2(i, j) - 1.5) * px; float k = 1. / (.02 + abs(lin(p) - z) / z); s += texture2D(tA, p) * k; w += k; } gl_FragColor = s / w; }`;
const MEZCLA = /* glsl */`${PROF} varying vec2 v; uniform sampler2D tC, tA; uniform vec2 px; uniform float simple, dens; uniform vec3 fondo; void main() { vec4 c = texture2D(tC, v); float z = lin(v); vec4 f; if (simple > .5) { float a = exp(-dens * z * .55); f = vec4(fondo * (1. - a), a); } else { float w = 0.; f = vec4(0.); vec2 b = v / px - .5, fr = fract(b); b = (floor(b) + .5) * px; for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) { vec2 p = b + vec2(i, j) * px; float k = (i == 0 ? 1. - fr.x : fr.x) * (j == 0 ? 1. - fr.y : fr.y) + .002; k *= 1. / (.015 + abs(lin(p) - z) / z); f += texture2D(tA, p) * k; w += k; } f /= w; } if (texture2D(tZ, v).r < ${ARMA.toFixed(2)}) f = vec4(0., 0., 0., 1.); gl_FragColor = vec4(min(c.rgb * f.a + f.rgb, vec3(60.)), 1.); }`;
// Achica para el resplandor. Un punto inválido se vuelve negro: si pasara, el resplandor lo regaría como un cuadro grande
const BAJA = /* glsl */`varying vec2 v; uniform sampler2D tA; uniform vec2 px; uniform float pri; vec3 s(float x, float y) { vec3 c = texture2D(tA, v + vec2(x, y) * px).rgb; if (any(isnan(c)) || !(c.r + c.g + c.b < 1e4)) c = vec3(0.); if (pri > .5) c /= 1. + max(c.r, max(c.g, c.b)) * .22; return c; } void main() { vec3 a = s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.), b = s(-2., -2.) + s(2., -2.) + s(-2., 2.) + s(2., 2.), c = s(0., -2.) + s(0., 2.) + s(-2., 0.) + s(2., 0.), d = s(0., 0.); vec3 r = a * .125 + b * .03125 + c * .0625 + d * .125; if (pri > .5) { float l = max(r.r, max(r.g, r.b)); r *= smoothstep(.55, 1.7, l); } gl_FragColor = vec4(r, 1.); }`;
const SUBE = /* glsl */`varying vec2 v; uniform sampler2D tA; uniform vec2 px; uniform float k; void main() { vec3 s = texture2D(tA, v).rgb * 4.; for (int i = -1; i < 2; i += 2) { s += (texture2D(tA, v + vec2(i, 0) * px).rgb + texture2D(tA, v + vec2(0, i) * px).rgb) * 2.; s += texture2D(tA, v + vec2(i, i) * px).rgb + texture2D(tA, v + vec2(i, -i) * px).rgb; } gl_FragColor = vec4(s / 16. * k, 1.); }`;
const FINAL = /* glsl */`varying vec2 v; uniform sampler2D tC, tB, tRuido; uniform float expo, bri, uT, golpe, mira, sat, flash; uniform vec2 res; uniform vec3 som, alt;
vec3 aces(vec3 c) { c = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * c; vec3 a = c * (c + .0245786) - .000090537, b = c * (.983729 * c + .4329510) + .238081; return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * (a / b), 0., 1.); }
void main() {
  vec2 d = v - .5; float r2 = dot(d, d); vec2 ab = d * r2 * (.006 + golpe * .03); vec3 c = vec3(texture2D(tC, v + ab).r, texture2D(tC, v).g, texture2D(tC, v - ab).b); c += texture2D(tB, v).rgb * bri; c *= expo * (1. - smoothstep(.2, .85, r2 * 1.5) * .6); c = aces(c); c = pow(c, vec3(1. / 2.2));
  float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, sat * mix(.8, 1.08, smoothstep(.0, .55, l))); c = mix(c * som, c * alt, smoothstep(.08, .7, l)); c = mix(c, c * c * (3. - 2. * c), .22); c = max(vec3(0.), c * 1.02 - .006);
  float g = texture2D(tRuido, v * res / 256. + vec2(fract(uT * 7.13), fract(uT * 5.77))).a - .5; c += g * .052 * (1. - l * .6); c = mix(c, vec3(l) * vec3(1.05, .42, .34), golpe * .35); c += flash; gl_FragColor = vec4(c, 1.);
}`;
const NB = 5;
export class Post {
  constructor(R) { this.R = R; this.q = new FullScreenQuad(); this.z = { tZ: u(null), zn: u(.1), zf: u(200) }; this.cal('alta');
    this.mNi = PASOS => mat(NIEBLA.replace('PASOS', PASOS), { ...this.z, ...NIE, tRuido: U.tRuido, L0: U.L0, L1: U.L1, L2: U.L2, amb: U.amb, uT: U.uT, uCom: U.uCom, iP: this.iP, cW: this.cW, res: this.res }); this.iP = u(new THREE.Matrix4()); this.cW = u(new THREE.Matrix4()); this.res = u(new THREE.Vector2()); this.px2 = u(new THREE.Vector2());
    this.ni = { alta: this.mNi(26), media: this.mNi(16) }; this.su = mat(SUAVE, { ...this.z, tA: u(null), px: this.px2 }); this.me = mat(MEZCLA, { ...this.z, tC: u(null), tA: u(null), px: this.px2, simple: u(0), dens: NIE.dens, fondo: NIE.fondo }); this.ba = mat(BAJA, { tA: u(null), px: u(new THREE.Vector2()), pri: u(0) }); this.sb = mat(SUBE, { tA: u(null), px: u(new THREE.Vector2()), k: u(1) }, { blending: THREE.AdditiveBlending, transparent: true });
    this.fi = mat(FINAL, { tC: u(null), tB: u(null), tRuido: U.tRuido, expo: u(1), bri: u(.6), uT: U.uT, golpe: u(0), mira: u(0), sat: u(.82), flash: u(0), res: this.res, som: u(new THREE.Vector3(.9, 1.0, 1.0)), alt: u(new THREE.Vector3(1.05, 1., .9)) });
  }
  fx() { return this.fxaa ||= new THREE.ShaderMaterial({ uniforms: { tDiffuse: u(null), resolution: u(new THREE.Vector2()) }, vertexShader: FXAAShader.vertexShader, fragmentShader: FXAAShader.fragmentShader, depthTest: false, depthWrite: false, toneMapped: false }); }
  cal(q) { if (this.cali === q) return; this.cali = q; this.libera(); this.w = 0; }
  libera() { for (const k of ['esc', 'n1', 'n2', 'mix', 'ldr']) { this[k]?.depthTexture?.dispose(); this[k]?.dispose(); this[k] = null; } this.br?.forEach(t => t.dispose()); this.br = null; }
  size(w, h) { w = Math.max(8, w | 0); h = Math.max(8, h | 0); if (this.w === w && this.h === h) return; this.libera(); this.w = w; this.h = h; const H = { type: THREE.HalfFloatType, depthBuffer: false }, q = this.cali; this.esc = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: q === 'alta' ? 4 : q === 'media' ? 2 : 0, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); const a = w >> 1, b = h >> 1; if (q !== 'baja') { this.n1 = new THREE.WebGLRenderTarget(a, b, H); this.n2 = new THREE.WebGLRenderTarget(a, b, H); } this.mix = new THREE.WebGLRenderTarget(w, h, H); this.ldr = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }); this.br = []; for (let i = 0, x = a, y = b; i < NB; i++, x >>= 1, y >>= 1) this.br.push(new THREE.WebGLRenderTarget(Math.max(2, x), Math.max(2, y), H)); this.res.value.set(w, h); this.px2.value.set(1 / a, 1 / b); }
  pasa(m, dest) { this.q.material = m; this.R.setRenderTarget(dest); this.q.render(this.R); }
  render(scene, cam, vm, o = {}) {
    const { R } = this, gl = R.getContext(), ac = R.autoClear; if (!this.esc) return; R.autoClear = false; R.setRenderTarget(this.esc); R.clear(); gl.depthRange(ARMA, 1); R.render(scene, cam); if (vm) { gl.depthRange(0, ARMA); R.render(vm.scene, vm.cam); } gl.depthRange(0, 1);
    this.z.tZ.value = this.esc.depthTexture; this.z.zn.value = cam.near; this.z.zf.value = cam.far; this.iP.value.copy(cam.projectionMatrixInverse); this.cW.value.copy(cam.matrixWorld); const baja = this.cali === 'baja'; this.me.uniforms.simple.value = baja ? 1 : 0;
    if (!baja) { this.pasa(this.ni[this.cali], this.n1); this.su.uniforms.tA.value = this.n1.texture; this.pasa(this.su, this.n2); this.me.uniforms.tA.value = this.n2.texture; } this.me.uniforms.tC.value = this.esc.texture; this.pasa(this.me, this.mix);
    if (this.par) { SUA.tZ.value = this.esc.depthTexture; SUA.zn.value = cam.near; SUA.zf.value = cam.far; SUA.tF.value = baja ? null : this.n2.texture; SUA.rS.value.set(this.w, this.h); SUA.sim.value = baja ? 1 : 0; R.render(this.par, cam); }
    let s = this.mix, i = 0; for (const t of this.br) { this.ba.uniforms.tA.value = s.texture; this.ba.uniforms.px.value.set(1 / s.width, 1 / s.height); this.ba.uniforms.pri.value = i++ ? 0 : 1; this.pasa(this.ba, t); s = t; } for (let k = NB - 1; k > 0; k--) { this.sb.uniforms.tA.value = this.br[k].texture; this.sb.uniforms.px.value.set(1 / this.br[k].width, 1 / this.br[k].height); this.sb.uniforms.k.value = .8; this.pasa(this.sb, this.br[k - 1]); }
    this.fi.uniforms.tC.value = this.mix.texture; this.fi.uniforms.tB.value = this.br[0].texture; this.pasa(this.fi, this.ldr); const x = this.fx(); x.uniforms.tDiffuse.value = this.ldr.texture; x.uniforms.resolution.value.set(1 / this.w, 1 / this.h);
    if (o.viewport && !o.destino) {
      const [vx, vy, vw, vh] = o.viewport;
      this.q.material = x;
      R.setRenderTarget(null);
      R.setScissorTest(true);
      R.setViewport(vx, vy, vw, vh);
      R.setScissor(vx, vy, vw, vh);
      this.q.render(R);
      R.setScissorTest(false);
    } else {
      this.pasa(x, o.destino || null);
    }
    R.autoClear = ac;
  }
}
