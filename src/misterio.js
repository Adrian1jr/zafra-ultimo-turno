// La caja misteriosa: pagas, se abre, las armas desfilan al ritmo de la tonada y la última es la tuya.
// A veces sale el oso: se ríe, te devuelve el dinero y la caja se muda a otra sala.
import * as THREE from 'three'; import { glb, prop, suelta } from './mapa.js'; import { vivo, U } from './luz.js'; import { Taller, halo } from './taller.js'; import { RULES, WEAPONS, MISTERIO_POOL, MITICAS, misterioPick, osoSale } from './rules.js'; import { ENERGIA } from './mecanismos.js'; import { SUA, ROCE } from './post.js';
const R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), suave = k => k * k * (3 - 2 * k), giro = a => Math.atan2(Math.sin(a), Math.cos(a)), PI = Math.PI;
// Metros: alto de los polines, eje de la bisagra (alto y fondo), giro de la tapa, y altura del arma adentro y afuera. OFERTA = segundos para tomarla
const POLIN = .12, BISAGRA = [.4322, -.2835], ABRE = 1.72, DENTRO = .34, FUERA = 1.32, OFERTA = 12;
// Segundos de cada tonada en los que cambia el arma; el último es el acorde final. La del juego los trae todos (los imprime tools/musica.py).
// De caja.mp3, que sólo suena en local, están las notas en que se frena: antes van corridas
const NOTAS = { 'tonada-caja': [.45, .6, .76, .92, 1.07, 1.23, 1.38, 1.54, 1.69, 1.85, 2, 2.15, 2.31, 2.47, 2.63, 2.81, 2.99, 3.19, 3.4, 3.75, 4.21, 4.81], caja: [3.05, 3.23, 3.42, 3.62, 3.91, 4.41, 5.03] };
// Descomprime la geometría a metros para poder medir posiciones en el sombreador
function enMetros(o) { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const a = o.geometry.attributes[k], s = a.itemSize, f = new Float32Array(a.count * s); for (let i = 0; i < a.count; i++) for (let j = 0; j < s; j++) f[i * s + j] = a.getComponent(i, j); g.setAttribute(k, new THREE.BufferAttribute(f, s)); } g.setIndex(o.geometry.index); g.applyMatrix4(o.matrixWorld); return g; }
// Cortina de luz que sale por la boca de la caja: cuatro lados que se abren hacia arriba
function cortina() { const p = [], u = [], I = [], c = [[-.84, -.23], [.84, -.23], [.84, .23], [-.84, .23]], n = 8; let l = 0; for (let s = 0; s < 4; s++) { const [ax, az] = c[s], [bx, bz] = c[(s + 1) % 4], d = Math.hypot(bx - ax, bz - az); for (let i = 0; i <= n; i++) { const k = i / n, x = ax + (bx - ax) * k, z = az + (bz - az) * k, b = p.length / 3; p.push(x, 0, z, x * 1.14, 1.45, z * 1.8); u.push(l + d * k, 0, l + d * k, 1); if (i < n) I.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } l += d; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(I); return g; }
const UV = 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', RUI = 'varying vec2 u; uniform float k, uT; uniform vec3 cL; uniform sampler2D tRuido;';
// Color de la luz que sale de la caja: ámbar siempre, menos cuando ofrece una mítica
const AMBAR = new THREE.Color(1, .66, .25), MEZCLA = new THREE.Color();
const HAZ = 90; // metros que sube el haz
export class Misterio {
  static async carga() {
    if (Misterio.P) return; const P = { uAb: { value: 0 }, kPlano: { value: 0 }, kRayos: { value: 0 }, kHaz: { value: .09 }, cL: { value: AMBAR.clone() } }, [g, oso] = await Promise.all([glb('./props/misterio.glb'), prop('oso')]); let m, brillo; P.oso = oso; g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { if (!o.isMesh) return; const n = o.name.match(/^(cuerpo|tapa|signos)/)?.[1]; if (!n) return; P[n] = enMetros(o); if (n === 'signos') brillo = o.material.map; else m = o.material; }); m.metalnessMap = m.roughnessMap; for (const k of ['map', 'normalMap', 'roughnessMap']) m[k].anisotropy = 4;
    // Madera iluminada desde adentro cuando está abierta. uAb = cuánta luz sale
    const madera = (clave, zona) => vivo(m.clone(), { clave, ao: true, extra: { uAb: P.uAb, cL: P.cL }, vPars: 'varying vec3 vLo;', vPos: 'vLo = position;', fPars: 'varying vec3 vLo; uniform float uAb; uniform vec3 cL;', emi: `totalEmissiveRadiance += cL * vec3(1., .91, .76) * (uAb * (${zona}) * (.18 + 1.5 * dot(diffuseColor.rgb, vec3(.33))));` });
    P.mCuerpo = madera('misterioC', 'step(abs(vLo.x), .9) * step(abs(vLo.z), .2625) * smoothstep(.03, .05, vLo.y) * (1.5 - 2.2 * vLo.y)'); P.mTapa = madera('misterioT', 'step(vLo.y, .006) * .7 * exp(-vLo.z * 1.6)');
    P.mSignos = new THREE.MeshBasicMaterial({ map: brillo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const suma = (vs, fs, k) => new THREE.ShaderMaterial({ uniforms: { k, cL: P.cL, uT: U.uT, tRuido: U.tRuido }, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
    P.mPlano = suma(UV, `${RUI} void main() { vec2 p = u * vec2(1.7, .5); float n = texture2D(tRuido, p * .8 + vec2(uT * .05, -uT * .035)).r * .62 + texture2D(tRuido, p * 2.1 - vec2(uT * .08, uT * .05)).g * .5; vec2 e = smoothstep(vec2(0.), vec2(.14, .3), u) * smoothstep(vec2(0.), vec2(.14, .3), 1. - u); gl_FragColor = vec4(cL * k * (.25 + 2.2 * n * n * n) * (.4 + .6 * e.x * e.y), 1.); }`, P.kPlano);
    P.mRayos = suma(UV, `${RUI} void main() { float a = texture2D(tRuido, vec2(u.x * .19, uT * .011)).g, b = texture2D(tRuido, vec2(u.x * .53 + uT * .009, .37 - uT * .006)).r, r = pow(clamp(a * 1.7 - .3, 0., 1.), 2.) + .4 * b * b; gl_FragColor = vec4(cL * k * r * pow(max(0., 1. - u.y), 1.9), 1.); }`, P.kRayos);
    // El haz sube hasta el cielo para ubicar la caja desde lejos. Va con las partículas, después de la niebla, para que no se lo coma: lo tapan paredes y techos, y arriba de ellos se ve completo
    P.mHaz = new THREE.ShaderMaterial({ uniforms: { ...SUA, k: P.kHaz, cL: P.cL, uT: U.uT, tRuido: U.tRuido }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: 'varying vec2 u; varying float f, vY, vZ; void main() { u = uv; vY = position.y; vec4 w = modelMatrix * vec4(position, 1.), p = viewMatrix * w; vec2 n = normalize((modelMatrix * vec4(normal, 0.)).xz), d = normalize(cameraPosition.xz - w.xz + 1e-4); f = abs(dot(n, d)); vZ = -p.z; gl_Position = projectionMatrix * p; }',
      fragmentShader: `${ROCE} varying vec2 u; varying float f, vY; uniform float k, uT; uniform vec3 cL; uniform sampler2D tRuido; void main() { float n = texture2D(tRuido, vec2(u.x * 2., vY * .035 - uT * .06)).r, b = f * f * f * (.3 + 1.1 * pow(f, 16.)), h = smoothstep(0., .9, vY) * pow(1. - u.y, 1.3) * (1.3 + 2. * smoothstep(1., 7., vY)) * (1. + 1.6 * smoothstep(8., 30., vZ)); gl_FragColor = vec4(cL * k * b * h * (.7 + .6 * n) * roce(.3) * mix(1., bruma().a, .3), 1.); }` });
    P.gPlano = new THREE.PlaneGeometry(1.72, .5).rotateX(-PI / 2); P.gRayos = cortina(); P.gHaz = new THREE.CylinderGeometry(1.9, .6, HAZ, 32, 24, true).translate(0, HAZ / 2, 0); Misterio.P = P;
  }
  constructor(W) {
    const P = Misterio.P, g = this.g = new THREE.Group(), c = this.c = new THREE.Group(), T = new Taller(77), pon = (geo, mat, y, o = 0) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.renderOrder = o; return m; }; this.W = W;
    for (const s of [-1, 1]) T.caja('viga', .13, POLIN, .64, s * .6, POLIN / 2, 0, { d: [.2, .5, 0, 1] }); g.add(T.arma(), c); const t = this.tapa = new THREE.Group(); t.position.set(0, BISAGRA[0] + POLIN, BISAGRA[1]); t.add(pon(P.tapa, P.mTapa, 0), pon(P.signos, P.mSignos, 0, 3));
    this.luces = [pon(P.gPlano, P.mPlano, POLIN + .17, 5), pon(P.gRayos, P.mRayos, POLIN + .43, 6)]; c.add(pon(P.cuerpo, P.mCuerpo, POLIN), t, ...this.luces); this.halo = halo('#ffb14a', 2.5); this.halo.position.set(0, .75, .05); g.add(this.halo); this.haz = pon(P.gHaz, P.mHaz, 0, 6); W.fx.sp.add(this.haz);
    // El oso y las armas ya van puestos y escondidos: así no hay tirón la primera vez que se abre
    const p = this.premio = new THREE.Group(), o = suelta(P.oso); o.position.y = -.25; this.fig = { oso: new THREE.Group().add(o) }; for (const id of MISTERIO_POOL) { const a = Misterio.muestras[id] ||= W.armas.muestra(id); if (a) this.fig[id] = a; } for (const k in this.fig) { this.fig[k].visible = false; p.add(this.fig[k]); } g.add(p); W.g.add(g);
    Object.assign(this, { estado: 'lista', t: 0, usos: 0, mudanzas: 0, sin: 0, /* armas seguidas sin que salga una mítica */ ab: 0, va: 0, lz: 0, brinco: 0, abierta: false, id: null, vis: null, en: 0 });
  }
  get zona() { const L = this.W.L; return L.zones[L.misterio[this.en].zone].name; }
  at(y = 1) { const p = this.g.position; return { x: p.x, y: p.y + y, z: p.z }; }
  pasa(e) { this.estado = e; this.t = 0; }
  ve(id) { this.vis = id; for (const k in this.fig) this.fig[k].visible = k === id; }
  // Pone la caja en otro de sus sitios. cae = viene cayendo, y el escombro del lugar se quita hasta el golpe
  mover(i, cae) { const W = this.W, t = W.L.misterio[i], c = this.c; this.en = i; this.g.position.set(t.x, t.y || 0, t.z); this.g.rotation.y = t.face; this.g.visible = true; c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); c.scale.setScalar(1); W.vacios?.forEach((v, k) => { v.visible = k !== i || !!cae; }); }
  // Lo que ofrece la tecla F frente a la caja
  opcion(G, guest = null, pay = cost => G.paga(cost)) {
    if (this.estado === 'lista') return { text: 'Abrir la caja misteriosa: arma al azar', cost: RULES.misterioCost, act: () => { if (!pay(RULES.misterioCost)) return; G.sound.play('compra'); this.gira(G, undefined, guest); } };
    if (this.estado === 'oferta' && this.guest === guest) return { text: `Tomar ${WEAPONS[this.id].name}`, act: () => { G.tienda.da(this.id, false, guest); this.cierra(); } }; return null;
  }
  // forzada: arma u 'oso' elegidos desde el menú de desarrollo (sin costo)
  gira(G, forzada, guest = null) {
    this.guest = guest;
    const S = G.sound, b = S.B.caja?.[0], ini = b?.ini ?? 0, k = b ? 1 : 3.9 / 5.03, F = [...NOTAS[b?.archivo || 'caja']]; for (let t = F[0], d = .16; (t -= d) > ini + .32; d = Math.max(.07, d * .9)) F.unshift(t); this.fila = F.map(t => (t - ini) * k); this.k = 0; this.usos++; this.cobro = forzada ? 0 : RULES.misterioCost;
    const oso = forzada ? forzada === 'oso' : this.W.L.misterio.length > 1 && osoSale(this.usos, this.mudanzas); this.id = oso ? null : forzada || misterioPick((guest || G).slots.map(s => s.id), Math.random(), this.sin); if (this.id && !forzada) this.sin = MITICAS.includes(this.id) ? 0 : this.sin + 1; if (this.id) G.arms.prepara(this.id); this.ve(null); this.premio.scale.setScalar(1); this.brinco = 0; this.rio = this.fue = false; this.abierta = true; this.pasa('gira'); S.play('cajaAbre', this.at(.6), { alto: 0 }); S.play('caja', this.at(), { alto: 0 });
  }
  cierra() { this.ve(null); this.abierta = false; this.pasa('cierra'); }
  polvo(fx, n, o = {}) { const T = this.g.position, a = this.g.rotation.y, c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < n; i++) { const x = R(-.95, .95), z = R(-.1, .42); fx.humo(T.x + x * c + z * s, T.y + .1, T.z - x * s + z * c, 1, { e: .08, v: .5, vy: .3, s0: .16, s1: .95, d: 1.6, a: .3, fino: 1, R: .8, G: .7, B: .55, ...o }); } }
  // Color de la mítica que se está ofreciendo, o nada si es un arma normal
  get tinta() { return this.estado === 'oferta' && MITICAS.includes(this.id) ? ENERGIA[this.id][0] : null; }
  // Salió una mítica: campanazo, luz de su color y su nombre en grande
  luce(G, cerca) { const c = ENERGIA[this.id][0], p = this.at(FUERA), fx = G.fx; G.sound.play('mitica', p, { alto: 0 }); fx.luz(1, p.x, p.y + .2, p.z, 24, 1.1, c, 14); fx.chispas(p.x, p.y, p.z, 26, { v: 4.5, d: 1.1, R: c.r * 7 + 1, G: c.g * 7 + 1, B: c.b * 7 + 1 }); this.motas(fx, 30, 1.8, c); if (cerca && G.state === 'play') G.hud.banner(WEAPONS[this.id].name, '#' + c.getHexString()); }
  motas(fx, n, v = .5, k = null) { const T = this.g.position, a = this.g.rotation.y, c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < n; i++) { const x = R(-.75, .75), z = R(-.2, .2); fx.lu.pon({ x: T.x + x * c + z * s, y: T.y + POLIN + R(.3, .55), z: T.z - x * s + z * c, vx: R(-.2, .2), vy: R(.25, .4 + v), vz: R(-.2, .2), s0: R(.012, .026), s1: .005, d: R(.8, 1.8), c: 33, R: k ? k.r * 5 + .4 : 5, G: k ? k.g * 5 + .4 : 3, B: k ? k.b * 5 + .3 : .9, e: .1 }); } }
  // ---- la tapa ----
  mueveTapa(dt, G) {
    if (this.abierta) { this.va = 0; this.ab = Math.min(1, this.ab + dt / .42); } else if (this.ab > 0) { this.va += dt * 4.4; this.ab -= this.va * dt; if (this.ab <= 0) { this.ab = this.va = 0; G.sound.play('cajaCierra', this.at(.5), { alto: 0 }); this.polvo(G.fx, 3, { a: .2, s1: .5 }); } }
    const q = this.ab - 1; this.tapa.rotation.x = -ABRE * (this.abierta ? 1 + 1.7 * q * q * q + .7 * q * q : this.ab);
  }
  // ---- lo que pasa después de pagar ----
  paso(dt, G) {
    const S = G.sound, fx = G.fx, T = this.g.position, p = this.premio, c = this.c, e = this.estado, t = this.t += dt, lejos = Math.hypot(G.player.x - T.x, G.player.z - T.z), avisa = (x, s) => { if (G.state === 'play') G.hud.toast(x, s); }; this.mueveTapa(dt, G); this.brinco *= Math.exp(-dt * 8);
    if (this.lz > .25) { const col = this.tinta, a = this.g.rotation.y; if (Math.random() < dt * (col ? 46 : 24)) this.motas(fx, 1, col ? .9 : .5, col); if (fx.L[2].intensity < 3) fx.luz(2, T.x + Math.sin(a) * .5, T.y + (col ? 1.2 : .8), T.z + Math.cos(a) * .5, (col ? 4 : 2.4) * this.lz * (.9 + .1 * Math.sin(t * 19)), .14, col || '#ffb84a', 8); }
    if (e === 'gira') {
      const F = this.fila, D = F[F.length - 1]; while (this.k < F.length && t >= F[this.k]) { const fin = ++this.k === F.length; let id = this.id || 'oso'; if (!fin) do id = MISTERIO_POOL[Math.random() * MISTERIO_POOL.length | 0]; while (id === this.vis); this.ve(id); this.brinco = fin ? 1 : .2; }
      p.position.y = DENTRO + (FUERA - DENTRO) * suave(clamp((t - .35) / (D - .35))); p.rotation.set(0, Math.sin(t * 2.2) * .12, 0); p.scale.setScalar(1 + this.brinco * .14); if (this.k < F.length) return;
      this.motas(fx, 16, 1.2); if (!S.B.caja?.length) S.play('premio', this.at(1.3), { alto: 0 }); if (this.id) { if (MITICAS.includes(this.id)) this.luce(G, lejos < 14); this.pasa('oferta'); return; } this.pasa('oso'); if (this.cobro && !G.red) { (this.guest || G).money += this.cobro; if (!this.guest) G.hud.pop(this.cobro); } avisa(this.cobro ? 'Salió el oso: te devuelve tu dinero y se lleva la caja' : 'Salió el oso: se lleva la caja', 4.5);
    } else if (e === 'oferta') {
      p.position.y = FUERA - (FUERA - DENTRO) * Math.min(1, t < 6 ? t * t / 108 : (t - 3) / 9); p.rotation.set(0, Math.sin(t * 1.1) * .4, 0); p.scale.setScalar(1 + this.brinco * .14); if (t > OFERTA) this.cierra();
    } else if (e === 'cierra') { if (t > 1.1 && !this.ab) { this.id = null; this.pasa('lista'); } } else if (e === 'oso') {
      // se asoma, te mira, se ríe y sale volando
      const a = clamp(giro(Math.atan2(G.player.x - T.x, G.player.z - T.z) - this.g.rotation.y), -1.2, 1.2), k = Math.max(0, t - 2.1) / 1.1, r = clamp(t - .4); if (t > .45 && !this.rio) { this.rio = true; S.play('osoRie', this.at(1.4), { alto: 0 }); }
      p.position.y = FUERA + k * k * 1.5 + Math.sin(t * 3) * .015; p.rotation.set(Math.sin(t * 13) * .05 * r, a * Math.min(1, t * 3) + k * k * 9, Math.sin(t * 6.5) * .12 * r); p.scale.setScalar(Math.max(.001, (1 + this.brinco * .14) * (1 - clamp((k - .6) / .4)))); if (t > 2.2) this.abierta = false; if (k < 1) return;
      fx.humo(T.x, T.y + 2.7, T.z, 4, { e: .12, v: .6, s0: .1, s1: .7, d: 1, a: .4, k: 1.4, fino: 1 }); this.ve(null); this.tic = 0; this.pasa('va'); S.play('cajaVa', this.at(.6), { alto: 0 });
    } else if (e === 'va') {
      // tiembla cada vez más fuerte, flota y desaparece hacia arriba
      if (t < 2.7) { const k = t / 2.7, q = .006 + k * k * .035; c.position.set(R(-q, q), suave(k) * .45, R(-q, q)); c.rotation.set(R(-q, q), R(-q, q) * .6, R(-q, q)); if ((this.tic -= dt) <= 0) { this.tic = .3 - k * .17; S.play('cajaTiembla', this.at(.4), { alto: 0, v: .55 + k * .6 }); } if (Math.random() < dt * (8 + k * 26)) this.polvo(fx, 1); if (Math.random() < dt * k * 26) this.motas(fx, 2, 1.5); return; }
      const a = (t - 2.7) / .26; if (!this.fue) { this.fue = true; fx.luz(2, T.x, T.y + 1.1, T.z, 26, .55, '#ffd08a', 18); G.tiembla(Math.max(0, .5 - lejos / 22)); this.polvo(fx, 9, { v: 1.4, s1: 1.4, d: 2 }); fx.chispas(T.x, T.y + .7, T.z, 18, { v: 5, d: .7 }); }
      c.position.set(0, .45 + a * a * 6, 0); c.rotation.set(0, 0, 0); c.scale.set(Math.max(.05, 1 - a * .8), 1 + a * 2.2, Math.max(.05, 1 - a * .8)); if (a < 1) return; this.g.visible = false; const v = this.W.vacios?.[this.en]; if (v) v.visible = true; this.pasa('viaja');
    } else if (e === 'viaja') {
      if (t < 1.6) return; const n = this.W.L.misterio.length; let i = G.red ? G.red.caja.sig : this.en; while (!G.red && n > 1 && i === this.en) i = Math.random() * n | 0; this.mover(i, true); this.usos = 0; this.mudanzas++; c.position.y = 2.2; this.vy = 0; this.bota = 0; this.pasa('cae');
    } else if (e === 'cae') {
      this.vy -= 17 * dt; c.position.y += this.vy * dt; c.rotation.z = Math.max(0, c.position.y) * (this.bota ? .05 : -.05); if (c.position.y > 0) return; c.position.y = 0; if (this.bota++) { c.rotation.z = 0; this.pasa('lista'); return; }
      this.vy = 1.9; const v = this.W.vacios?.[this.en]; if (v) v.visible = false; S.play('cajaCae', this.at(.3), { alto: 0 }); G.tiembla(Math.max(0, .45 - lejos / 22)); this.polvo(fx, 12, { v: 1.5, s1: 1.5, d: 2.2 }); avisa(`La caja misteriosa cayó en otra sala: ${this.zona}`, 4.5);
    }
  }
  // ---- luces: se llama siempre, también en el menú ----
  brilla(dt, t) {
    const P = Misterio.P, loca = this.estado === 'va' || this.estado === 'cae' ? Math.random() < .5 ? .25 : 1.7 : 1; this.lz += ((this.abierta ? 1 : 0) - this.lz) * Math.min(1, dt * 6); const a = this.lz < .01 ? 0 : this.lz * (.94 + .06 * Math.sin(t * 17) * Math.sin(t * 7.3)), s = (1.6 + .5 * Math.sin(t * 2.1)) * loca * (1 + a * .8);
    const c = this.tinta; MEZCLA.copy(c || AMBAR); if (c) MEZCLA.lerp(AMBAR, .22); P.cL.value.lerp(MEZCLA, Math.min(1, dt * 7)); P.uAb.value = a; P.kPlano.value = a * 1.5; P.kRayos.value = a * .4; P.kHaz.value = (.09 + .03 * Math.sin(t * 1.7) + a * .07) * loca; this.haz.position.copy(this.g.position); this.haz.position.y += .6; this.haz.visible = this.g.visible; P.mSignos.color.setRGB(s * 1.2, s * .76, s * .2); this.halo.material.opacity = (.1 + a * .3) * Math.min(1.4, loca); for (const m of this.luces) m.visible = a > 0;
  }
}
Misterio.muestras = {};
