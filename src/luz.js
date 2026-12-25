// Iluminación horneada: tres grupos (luna, lámparas, fuego) en mapa de luz, por vértice o en sondas. Los objetos que se mueven leen las sondas.
import * as THREE from 'three'; import { MATS, TEX } from './mats.js';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), u = value => ({ value });
export const U = { tSonda: u(null), sO: u(v3()), sP: u(v3(1, 1, 1)), sN: u(v3(1, 1, 1)), mS: u(v3()), mL: u(v3()), mV: u(v3()), tLuz: u(null), L0: u(v3()), L1: u(v3()), L2: u(v3()), amb: u(v3()), uT: u(0), tRuido: u(null), uEsp: u(1), uCom: u(.7), uOjo: u(v3()), uCam: u(new THREE.Matrix3()) };
const COMUN = /* glsl */`
uniform highp sampler3D tSonda; uniform vec3 sO, sP, sN, mS, L0, L1, L2, amb; uniform float uT, uEsp, uCom;
vec3 sonda1(vec3 c, float d) { vec3 v = texture(tSonda, vec3(clamp(c.x + .5, .5, sN.x - .5) / sN.x, clamp(c.y + .5, .5, sN.y - .5) / sN.y, (clamp(c.z + .5, .5, sN.z - .5) + d * sN.z) / (sN.z * 6.))).rgb; return v * v; }
vec3 sonda(vec3 p, vec3 n) { vec3 c = (p - sO) / sP, q = n * n; return (sonda1(c, n.x < 0. ? 1. : 0.) * q.x + sonda1(c, n.y < 0. ? 3. : 2.) * q.y + sonda1(c, n.z < 0. ? 5. : 4.) * q.z) * mS; }
vec3 tinta(vec3 g, vec3 p) { float f = 1. + .13 * sin(uT * 9.1 + p.x * .8) * sin(uT * 5.3 + p.z * .7) + .09 * sin(uT * 17.3 + p.x + p.z * 1.3); vec3 c = g.r * L0 + g.g * L1 + g.b * f * L2; return c * pow(max(c.r, max(c.g, c.b)) + 2e-4, uCom - 1.) + amb; }
`, REFLEJO = /* glsl */`
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * min(vec3(3.), irrB * uEsp);
#endif
`;
const RUIDO = /* glsl */`uniform sampler2D tRuido;`;
// ---- Material del mundo: dos capas, guardapolvo pintado, mugre, escurrimientos y charcos ----
const texs = {}; export const tex = { aniso: 8, chico: false };
// ImageBitmap decodifica fuera del hilo principal y permite reducir sin premultiplicar el alfa (ahí va la altura)
export function carga(url, { srgb = false, flip = true, rep = true, luz = false } = {}) { const k = url + srgb + flip + (tex.chico && rep); return texs[k] ||= (async () => { const b = await (await fetch(url)).blob(), o = { imageOrientation: flip ? 'flipY' : 'from-image', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let i = await createImageBitmap(b, o); if (tex.chico && rep && i.width >= 1024) { const j = await createImageBitmap(b, { ...o, resizeWidth: i.width >> 1, resizeHeight: i.height >> 1, resizeQuality: 'high' }).catch(() => null); if (j) { i.close(); i = j; } } const t = new THREE.Texture(i); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = luz ? 1 : tex.aniso; if (luz) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } t.needsUpdate = true; t.addEventListener('dispose', () => { delete texs[k]; }); return t; })(); }
export async function parTex(id) { const [c, n] = await Promise.all([carga(`./tex/${id}_c.webp`, { srgb: true }), carga(`./tex/${id}_n.webp`)]); return { c, n, m: TEX[id][1] }; }
export function ruido(N = 256) { const h = (i, j, s) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1274126177) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; }, d = new Uint8Array(N * N * 4), oct = (x, y, px, py, s) => { const X = x / N * px, Y = y / N * py, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j, U_ = a * a * (3 - 2 * a), W = b * b * (3 - 2 * b); return (h(i % px, j % py, s) * (1 - U_) + h((i + 1) % px, j % py, s) * U_) * (1 - W) + (h(i % px, (j + 1) % py, s) * (1 - U_) + h((i + 1) % px, (j + 1) % py, s) * U_) * W; }; for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k += 4) { let a = 0, b = 0, c = 0; for (let o = 0, w = .5; o < 5; o++, w /= 2) { a += oct(x, y, 4 << o, 4 << o, o) * w; b += oct(x, y, 6 << o, 6 << o, o + 20) * w; if (o < 4) c += oct(x, y, 24 << o, 2 << o, o + 40) * w; } d[k] = a * 262; d[k + 1] = b * 262; d[k + 2] = c * 270; d[k + 3] = h(x, y, 99) * 255; } const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
// modo: 'L' mapa de luz, 'V' por vértice, 'S' sondas (piezas móviles)
export async function mundo(nombre, modo, o = {}) {
  const M = MATS[nombre], A = await parTex(M.a), B = M.b ? await parTex(M.b) : null, D = {}; if (B) D.DOS = 1; if (M.franja) D.FRANJA = 1; if (M.piso) D.PISO = 1; if (M.charco) D.CHARCO = 1; if (M.calado) D.CALADO = M.calado.toFixed(2); D['LUZ_' + modo] = 1;
  const m = new THREE.MeshStandardMaterial({ metalness: M.m || 0, roughness: 1, side: M.ds || o.ds ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: 1 }); m.defines = { STANDARD: '', ...D }; const un = { tA: u(A.c), nA: u(A.n), eA: u(A.m), tB: u(B?.c), nB: u(B?.n), eB: u(B?.m || 1), franja: u(new THREE.Vector4(...(M.franja || [0, 0, 0, 0]))), yB: u(o.y || 0), tinte: u(v3(...(M.tinte || [1, 1, 1]))), brillo: u(0) }; m.userData.un = un;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U, un);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aDat; varying vec4 vDat; varying vec2 vU; varying vec3 vW, vNw;\n#ifdef LUZ_L\nattribute vec2 aLuz; varying vec2 vLu;\n#endif\n#ifdef LUZ_V\nattribute vec4 aLux; varying vec3 vLx;\n#endif`).replace('#include <project_vertex>', `#include <project_vertex>\nvec4 wq = vec4(transformed, 1.); vec3 nq = objectNormal;\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq; nq = mat3(instanceMatrix) * nq;\n#endif\nvW = (modelMatrix * wq).xyz; vNw = mat3(modelMatrix) * nq; vDat = aDat; vU = uv;\n#ifdef LUZ_L\nvLu = aLuz;\n#endif\n#ifdef LUZ_V\nvLx = aLux.rgb;\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMUN}${RUIDO}
      varying vec4 vDat; varying vec2 vU; varying vec3 vW, vNw; uniform sampler2D tA, nA, tB, nB, tLuz; uniform float eA, eB, yB, brillo; uniform vec4 franja; uniform vec3 tinte, mL, mV;
      #ifdef LUZ_L
      varying vec2 vLu;
      #endif
      #ifdef LUZ_V
      varying vec3 vLx;
      #endif
      vec3 sNor; float sRug;`)
      .replace('#include <map_fragment>', `
      { vec4 cA = texture2D(tA, vU / eA);
        #ifdef CALADO
        if (cA.a < CALADO) discard;
        #endif
        vec3 qA = texture2D(nA, vU / eA).rgb; vec3 rA = texture2D(tRuido, vU * .087).rgb, rB = texture2D(tRuido, vU * .41 + .37).rgb; vec3 col = cA.rgb * tinte; vec2 nx = qA.xy * 2. - 1.; float rug = qA.z, alt = cA.a;
        #ifdef FRANJA
        float yf = vW.y - yB - franja.w - (rB.r - .5) * .05, fr = 1. - smoothstep(-.012, .012, yf), li = 1. - smoothstep(.012, .03, abs(yf - .05)); float ga = smoothstep(.28, .5, rB.g * .6 + rA.r * .5 + alt * .12); float lu = dot(col, vec3(.35, .5, .15)); col = mix(col, franja.rgb * (lu * 2.1 + .05), max(fr, li * .9) * ga * .92); rug = mix(rug, .62, fr * ga * .6);
        #endif
        #ifdef DOS
        vec4 cB = texture2D(tB, vU / eB); vec3 qB = texture2D(nB, vU / eB).rgb; float w = vDat.r * 1.5 - 1.02 + (rA.r - .5) * 1.5 + (rB.g - .5) * .85 + (cB.a - alt) * .1; float mz = smoothstep(-.022, .022, w), bo = smoothstep(.16, 0., abs(w + .02)); col = mix(col * (1. - bo * .28 * (1. - mz)), cB.rgb * (1. - bo * .5), mz); nx = mix(nx, qB.xy * 2. - 1., mz); rug = mix(rug, qB.z, mz);
        #ifndef PISO
        vec2 gw = vec2(dFdx(w), dFdy(w)); vec2 gx = vec2(dFdx(vU.x), dFdy(vU.x)), gy = vec2(dFdx(vU.y), dFdy(vU.y)); float de = gx.x * gy.y - gx.y * gy.x; if (abs(de) > 1e-12) nx += clamp(vec2(gw.x * gy.y - gw.y * gy.x, gx.x * gw.y - gx.y * gw.x) / de * .05, -1., 1.) * bo;
        #endif
        #endif
        float mug = vDat.g * (.35 + rA.g * 1.1); 
        #ifndef PISO
        mug += smoothstep(.52, .8, texture2D(tRuido, vec2(vU.x * .13, vU.y * .021)).b) * .5 * vDat.g;
        #endif
        col *= mix(vec3(1.), vec3(.3, .255, .2), clamp(mug, 0., .92)); col *= .74 + rA.r * .55; rug = clamp(rug + mug * .08, .05, 1.);
        #ifdef CHARCO
        float ch = smoothstep(.62, .7, vDat.b * .62 + rA.g * .62 - alt * .12); float hu = smoothstep(.4, .7, vDat.b * .62 + rA.g * .62); col *= 1. - .5 * hu; rug = mix(mix(rug, rug * .62, hu), .045, ch); nx *= 1. - ch * .97; 
        #endif
        diffuseColor.rgb *= col * vDat.a; sRug = rug; vec3 N = normalize(vNw); 
        #ifdef DOUBLE_SIDED
        if (!gl_FrontFacing) N = -N;
        #endif
        vec3 p1 = dFdx(vW), p2 = dFdy(vW); vec2 u1 = dFdx(vU), u2 = dFdy(vU); vec3 c2 = cross(p2, N), c1 = cross(N, p1), T = c2 * u1.x + c1 * u2.x, Bt = c2 * u1.y + c1 * u2.y; float iv = max(dot(T, T), dot(Bt, Bt)); iv = iv > 0. ? inversesqrt(iv) : 0.; sNor = normalize(T * iv * nx.x + Bt * iv * nx.y + N * max(.25, sqrt(max(0., 1. - dot(nx, nx)))));
      }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sRug;').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(sNor, 0.)).xyz);')
      .replace('#include <lights_fragment_maps>', `
      vec3 Ng = normalize(vNw);
      #ifdef DOUBLE_SIDED
      if (!gl_FrontFacing) Ng = -Ng;
      #endif
      vec3 gr, po = vW + Ng * .4; vec3 am = sonda(po, sNor);
      #ifdef LUZ_S
      gr = sonda(vW + Ng * .22, sNor);
      #else
        #ifdef LUZ_L
        vec3 lt = texture2D(tLuz, vLu).rgb; gr = lt * lt * mL;
        #else
        gr = vLx * vLx * mV;
        #endif
        vec3 ag = sonda(po, Ng); gr *= clamp((am + mS * .004) / (ag + mS * .004), .3, 1.8);
      #endif
      vec3 irrB = tinta(gr, vW); irradiance += irrB * PI; ${REFLEJO}
      totalEmissiveRadiance += brillo * diffuseColor.rgb;`); };
  m.customProgramCacheKey = () => 'mundo' + Object.keys(D).join() + (m.side === THREE.DoubleSide); return m;
}
// ---- Parche para mallas normales (mobiliario, zombies, armas): luz de sondas ----
export function vivo(m, o = {}) {
  const extra = o.extra || {}; m.envMapIntensity ??= 1; m.defines = { ...(m.defines || {}), ...(o.defines || {}) }; m.onBeforeCompile = s => { Object.assign(s.uniforms, U, extra);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${o.mano ? '' : 'varying vec3 vW;'} ${o.vPars || ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vPos || ''}`).replace('#include <project_vertex>', `#include <project_vertex>\n${o.mano ? '' : `vec4 wq = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvW = (modelMatrix * wq).xyz;`} ${o.vMain || ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMUN}${RUIDO}${o.mano ? 'uniform vec3 uOjo; uniform mat3 uCam;' : 'varying vec3 vW;'}\n${o.fPars || ''}`).replace('#include <color_fragment>', `#include <color_fragment>\n${o.color || ''}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.rug || ''}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.emi || ''}`).replace('#include <lights_fragment_maps>', `
      ${o.mano ? 'vec3 nW = normalize(uCam * geometryNormal), pW = uOjo + uCam * (-vViewPosition) * .9;' : 'vec3 nW = normalize((vec4(geometryNormal, 0.) * viewMatrix).xyz), pW = vW;'}
      vec3 irrB = tinta(${o.sonda || `sonda(pW + nW * ${o.des ?? '.25'}, nW)`}, pW) * ${o.luz ?? '1.'}; ${o.tono ? `irrB = mix(vec3(dot(irrB, vec3(.3, .59, .11))), irrB, ${o.tono});` : ''} irradiance += irrB * PI; ${REFLEJO}`).replace('#include <aomap_fragment>', (o.ao ? 'float aoV = texture2D(roughnessMap, vRoughnessMapUv).r; reflectedLight.indirectDiffuse *= aoV; reflectedLight.indirectSpecular *= aoV;' : '') + (o.fin || '')); };
  m.customProgramCacheKey = () => 'vivo' + (o.clave || '') + (o.mano ? 'm' : '') + (o.ao ? 'a' : ''); return m;
}
// Sprites y piezas sin luz que siguen a un grupo (focos, flamas)
export const ACTIVOS = [];
export function datos3D(img, n, dirs, alfa) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); const d = new Uint8Array(x.getImageData(0, 0, c.width, c.height).data.buffer); if (alfa) alfa(d); const t = new THREE.Data3DTexture(d, n[0], n[1], n[2] * dirs); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }
