// La partida: jugador, rondas, dinero, clima y el bucle que mueve todo lo demás.
import * as THREE from 'three'; import * as X from './rules.js'; import { Nav, pushOut, floorAt, rayBoxes } from './nav.js'; import { zoneAt } from './level.js'; import { Mapa, CIE } from './mapa.js'; import { FX } from './fx.js'; import { World } from './world.js'; import { Horde } from './zombies.js'; import { NIE } from './post.js'; import { U } from './luz.js'; import { LUCES } from './luces.js'; import { Tiro } from './tiro.js'; import { Tienda } from './tienda.js'; import { AJUSTE } from './retroceso.js'; import { createSurvivorMesh, createP2State, emptyP2Input, updateP2 } from './coop.js';
const { RULES } = X, EYE = 1.62, RAD = .3, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), v1 = V(), v2 = V(), giro = a => Math.atan2(Math.sin(a), Math.cos(a)), BASE = new Set(['pistolB', 'knifeB', 'throwA']);
// Tomas del menú: [x, y, z, giro, inclinación, paso x, paso z]
const TOMAS = { casa: [[-8.6, 1.5, 5.2, -.95, .02, .3, -.18], [8.7, 5.2, -5.4, 2.2, -.12, -.25, .1], [1.2, 1.35, 3.1, 1.25, .04, -.22, -.1]], ingenio: [[-6.8, 1.7, 12.6, -.62, .04, .22, -.2], [-9.4, 2.4, -2.2, -.72, -.03, .2, -.14], [13.6, 1.8, -8.6, -.72, .06, .2, -.12], [-10.6, 1.6, 12.6, .75, .06, -.2, -.14]] };
export class Game {
  constructor({ post, arms, sound, hud }) {
    Object.assign(this, { post, arms, sound, hud }); this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(74, 1, .1, 200); this.cam.rotation.order = 'YXZ'; this.keys = {}; this.mouse = { l: false, r: false, dx: 0, dy: 0, gx: 0, gy: 0 }; /* dx, dy: puntos del ratón. gx, gy: radianes del control */ this.eje = { x: 0, y: 0, corre: false }; this.sens = 1; this.fov = 74; this.state = 'menu'; this.time = 0; this.stun = 0; this.effects = {}; this.perks = new Set(); this.cola = []; this.player = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, hp: 100 }; this.luzMano = true; this.moving = this.vgx = this.vgy = 0; this.temblor = 0; this.rayo = { t: 30, k: 0 };
    this.linterna = new THREE.SpotLight('#ffe6c4', 0, 26, .56, .9, .75); this.scene.add(this.linterna, this.linterna.target);
    this.coop = false; this.cam2 = new THREE.PerspectiveCamera(74, 1, .1, 200); this.cam2.rotation.order = 'YXZ'; this.p2 = null; this.p2Input = emptyP2Input();
    this.linterna2 = new THREE.SpotLight('#ffe6c4', 0, 24, .56, .9, .75); this.scene.add(this.linterna2, this.linterna2.target);
    this.p1Mesh = createSurvivorMesh('#5b7168'); this.p2Mesh = createSurvivorMesh('#b8822e'); this.p1Mesh.visible = this.p2Mesh.visible = false; this.scene.add(this.p1Mesh, this.p2Mesh); arms.sonar = n => sound.arma(X.WEAPONS[arms.id]?.cls, n); arms.alCasq = (p, v, cls) => this.fx.casquillo(p, v, { escopeta: 1.7, cal50: 2.3, cerrojo: 1.5, rifle: 1.25, mg: 1.35, pistola: .9 }[cls] || 1, q => sound.play(cls === 'escopeta' ? 'casqE' : 'casq', { x: q.x, y: q.y, z: q.z }, { alto: 0 }));
    arms.tibia = D => { const R = post.R, rt = R.getRenderTarget(); R.setRenderTarget(post.esc || null); const p = R.compileAsync(D.w, arms.cam, arms.scene); R.setRenderTarget(rt); return p; }; // compila los sombreadores propios de un arma sin congelar la partida
    sound.muro = at => { const e = sound.ear, d = Math.hypot(at.x - e.x, at.z - e.z); if (d < 1.4 || !this.world) return 0; const o = v1.set(e.x, e.y, e.z), h = (at.y || 0) + (at.state ? 1.4 : .3), q = v2.set(at.x - e.x, h - e.y, at.z - e.z), l = q.length(); q.divideScalar(l); return rayBoxes(o, q, l - .5, this.world.colliders) < l - .55 ? .8 : 0; }; sound.piso = at => this.superficie(at.x, at.z, at.y || 0); this.tiro = new Tiro(this); this.tienda = new Tienda(this);
  }
  // ---------- mapa ----------
  async carga(id, aviso) {
    if (this.map?.id === id) return; const v = this.map; this.listo = false; if (v) { this.desmonta(); this.scene.remove(v.raiz); v.libera(); this.scene.environment?.dispose(); this.scene.environment = null; } this.map = await Mapa.carga(id, { aviso }); this.scene.add(this.map.raiz); await this.monta(); const s = this.map.L.spawn, R = this.post.R, g = new THREE.PMREMGenerator(R); this.envRT?.dispose(); this.envRT = g.fromScene(this.scene, .02, .1, 100, { position: V(s.x, 1.7, s.z), size: 128 }); this.scene.environment = this.envRT.texture; g.dispose(); await this.calienta(); this.usado = false; this.listo = true; this.toma = 0; this.tomaT = 0;
  }
  desmonta() { this.tiro.reset(); this.tienda.reset(); this.horde?.libera(); this.world?.libera(); this.fx?.libera(); this.horde = this.world = this.fx = null; }
  async monta() {
    if (this.world) this.desmonta(); const m = this.map, S = this.sound, fx = this.fx = new FX(this.scene, m); this.post.par = fx.sp; this.tiro.mitos.monta(fx); this.enc0 = m.L.power === 'none' ? 1 : 0; this.world = await World.carga(this.scene, m, fx, this.arms, this.post); this.horde = new Horde(this); fx.suelo = (x, z, y) => floorAt(x, z, y, this.world.boxes); fx.sonVapor = (p, seg) => S.play('vapor', p, { v: .7, alto: 0 }); fx.sonChispa = p => S.play('chispazo', p, { v: .6, alto: 0 }); this.world.son = (k, p) => S.play(k, { x: p.x, y: p.y, z: p.z }, { alto: 0 }); this.nav = new Nav(m.L); this.navega(); for (const k in this.world.perks) if (X.PERKS[k].free) this.world.perks[k].on = true;
    S.ambiente({ id: m.id, fuegos: [...fx.fu.map(f => f.p), ...fx.hogares.map(h => ({ x: h.p[0], y: h.p[1], z: h.p[2] }))], maquinas: m.id === 'ingenio' ? [{ x: 0, y: 1.6, z: -9.6 }, { x: 13.3, y: 2, z: -16.6 }] : null, zumbido: m.id === 'ingenio' ? [{ x: 18.9, y: 1, z: -19 }, { x: 16.8, y: 2, z: -19.4 }] : null });
  }
  navega() { this.nav.build(this.world.colliders); this.navT = 0; }
  // Dibuja todo una vez en chico para subir texturas y compilar sombreadores antes de jugar
  async calienta() { const R = this.post.R, { scene, cam, arms } = this, ap = [], fc = []; for (const e of [scene, this.fx.sp]) e.traverse(o => { if (!o.visible) { ap.push(o); o.visible = true; } if (o.frustumCulled) { fc.push(o); o.frustumCulled = false; } }); const s = this.map.L.spawn; cam.position.set(s.x, 1.6, s.z); cam.rotation.set(0, s.yaw, 0); cam.updateMatrixWorld(); const fx = this.fx; fx.L.forEach(l => { l.intensity = .001; }); if (R.compileAsync) { const rt = R.getRenderTarget(); R.setRenderTarget(this.post.esc); await R.compileAsync(scene, cam); R.setRenderTarget(rt); } this.post.render(scene, cam, arms.vm); ap.forEach(o => { o.visible = false; }); fc.forEach(o => { o.frustumCulled = true; }); fx.L.forEach(l => { l.intensity = 0; }); }
  // ---------- partida nueva ----------
  async start() {
    if (this.usado) { this.state = 'carga'; await this.monta(); } this.usado = true; const s = this.map.L.spawn; this.cola = []; this.time = 0; this.player = { x: s.x, y: s.y || 0, z: s.z, vx: 0, vz: 0, vy: 0, yaw: s.yaw, pitch: 0, hp: RULES.playerHp, hurtT: 9, stam: 1, down: 0, step: 0, tilt: 0, suelo: true, ey: s.y || 0, dip: 0, bar: null, corrio: -9, barN: 0, barQ: 0 }; this.money = RULES.startMoney; this.earned = this.kills = this.heads = this.round = 0; this.perks = new Set(); this.nadeN = 2; this.effects = {}; this.open = new Set(this.map.L.start); this.stun = 0; this.toSpawn = this.brutes = 0; this.phase = 'break'; this.phaseT = 4; this.aviso = false; this.overT = this.cine = 0; this.trampa = false; this.cam.fov = this.fov; this.tiro.reset(); this.tienda.reset(); this.slots = [this.arma('pistolB')]; this.cur = 0; this.recargando = false; this.zone = ''; this.keys = {}; this.mouse.l = this.mouse.r = false; this.temblor = 0; this.corazon = 0; this.navT = 0; this.arms.quitaCur(); this.arms.baja = 1; this.arms.ads = 0; this.arms.ot = null; this.arms.pon('pistolB', false, true); this.hud.reset(this); this.world.luces(); this.eye = EYE; this.lad = 0; this.state = 'play'; this.limpiaArmas(); this.musT = this.sound.play('susto', null, { v: .4 });
    if (this.coop) {
      this.p2 = createP2State(s, (id, up) => this.arma(id, up));
      this.p2Input = emptyP2Input();
      this.p1Mesh.visible = this.p2Mesh.visible = true;
    } else {
      this.p2 = null;
      this.p1Mesh.visible = this.p2Mesh.visible = false;
      this.linterna2.intensity = 0;
    }
  }
  closestPlayer(x, z, y = 0) {
    if (!this.coop || !this.p2) return this.player;
    const p1 = this.player, p2 = this.p2;
    if (p1.down && !p2.down) return p2;
    if (p2.down && !p1.down) return p1;
    const d1 = Math.hypot(p1.x - x, p1.z - z) + Math.abs(p1.y - y) * 2;
    const d2 = Math.hypot(p2.x - x, p2.z - z) + Math.abs(p2.y - y) * 2;
    return d2 < d1 ? p2 : p1;
  }
  hurtP2(n, from) {
    const p = this.p2; if (!p || p.down || this.state !== 'play' || this.god) return;
    p.hp -= n; p.hurtT = 0; p.tilt = (Math.random() < .5 ? -1 : 1) * .07;
    this.sound.play('hueso', { x: p.x, y: p.y + 1, z: p.z }, { v: clamp(n / 34, .4, 1), alto: 0 });
    if (p.hp > 0) return;
    p.hp = 0; p.down = 1; p.revive = 0;
    this.sound.play('caeCuerpo', { x: p.x, y: p.y, z: p.z }, { alto: 0 });
    if (this.player.down) {
      this.state = 'over'; this.overT = 0; this.arms.lin = null; this.arms.mb = 1; this.tiro.reset();
      this.sound.calla(this.musT, .25); this.musT = this.sound.play('fin', null, { mus: 1 }); this.hud.over(this);
    }
  }
  arma(id, up = false) { const s = X.stats({ id, up }); return { id, up, mag: s.mag, res: s.res }; }
  // Suelta de la memoria los modelos que ya nadie usa
  limpiaArmas() { const q = new Set([...this.slots.map(s => s.id), this.world?.misterio.id, this.tienda.trap?.id]); for (const id in this.arms.d) if (!BASE.has(id) && !q.has(id)) this.arms.suelta(id); }
  get slot() { return this.slots[this.cur]; }
  get st() { return X.stats(this.slot); }
  get maxHp() { return this.perks.has('piloncillo') ? RULES.perkHp : RULES.playerHp; }
  effect(k) { return (this.effects[k] || 0) > 0; }
  pay(n) { if (!n) return; if (this.effect('double')) n *= 2; this.money += n; this.earned += n; this.hud.pop(n); if (n >= 50) this.sound.play('moneda'); }
  paga(n) { if (this.money < n) { this.sound.play('no'); this.hud.toast('Te faltan $' + (n - this.money)); return false; } this.money -= n; this.hud.pop(-n); return true; }
  luego(t, f) { this.cola.push({ t, f }); }
  tiembla(k) { this.temblor = Math.min(1.6, Math.max(this.temblor, k)); this.alTemblar?.(k); }
  zonaDe(x, z, y) { return zoneAt(this.map.L, x, z, y); }
  superficie(x, z, y) { const casa = this.map.id === 'casa', k = this.zonaDe(x, z, y); if (!k) return 'pasto'; if (casa) return y > .25 ? 'madera' : 'concreto'; if (y > .25) return 'metal'; return k === 'patio' || k === 'canaveral' ? 'tierra' : 'concreto'; }
  // ---------- rondas ----------
  rounds(dt) {
    const S = this.sound; if (this.phase === 'break') {
      // La música entra un segundo antes: su golpe cae justo cuando aparece el número
      this.phaseT -= dt; if (!this.aviso && this.phaseT <= 1) { this.aviso = true; S.calla(this.musT, .4); this.musT = S.play('turnoIni', null, { mus: 1 }); } if (this.phaseT > 0) return; this.aviso = false; this.round++; this.phase = 'fight'; this.toSpawn = X.roundCount(this.round); this.brutes = X.bruteCount(this.round); this.spT = 2.2; this.dropsLeft = 4; this.tienda.plankPay = 0; this.nadeN = Math.min(4, this.nadeN + (this.round > 1 ? 2 : 0)); this.hud.round(this.round, this.brutes > 0); if (this.brutes) this.luego(3.4, () => S.play('jefeLlega')); return;
    }
    if ((this.spT -= dt) <= 0 && this.horde.alive < RULES.maxAlive && this.stun <= 0 && !this.vacio) { if (this.brutes > 0 && this.toSpawn < X.roundCount(this.round) * .7) { if (this.horde.spawn(this.pickWindow(), this.round, true)) { this.brutes--; this.hud.toast('El Capataz viene por ti', 4); this.tiembla(.4); } } else if (this.toSpawn > 0 && this.horde.spawn(this.pickWindow(), this.round)) this.toSpawn--; this.spT = X.spawnGap(this.round) * (.7 + Math.random() * .6); }
    if (!this.toSpawn && !this.brutes && !this.horde.alive) { this.phase = 'break'; this.phaseT = RULES.breakTime; S.calla(this.musT, .4); this.musT = S.play('turnoFin', null, { mus: 1 }); this.hud.cleared(); }
  }
  pickWindow() { const a = this.world.windows.filter(w => this.open.has(w.zone)).map(w => ({ w, d: this.nav.distAt(w.inside.x, w.inside.z, w.y) })).map(o => ({ ...o, k: 1 / (6 + Math.max(0, o.d < 0 ? 60 : o.d)) ** 1.7 })); let s = a.reduce((q, o) => q + o.k, 0) * Math.random(); for (const o of a) if ((s -= o.k) <= 0) return o.w; return a[0]?.w; }
  onKill(z, head, kind) {
    if (this.state !== 'play') return; this.kills++; if (head) this.heads++; if (kind !== 'boom' && kind !== 'rayo') this.pay(z.brute ? 500 : kind === 'melee' ? RULES.points.melee : kind === 'blast' ? RULES.points.blast : head ? RULES.points.head : RULES.points.body); const in_ = z.d === undefined || !z.fuera && this.zonaDe(z.x, z.z, z.y);
    if (z.brute) this.tienda.premio('ammo', z.x, z.y, z.z); else if (kind !== 'boom' && this.dropsLeft > 0 && in_ && Math.random() < .035) { this.dropsLeft--; const k = Object.keys(X.DROPS); this.tienda.premio(k[Math.random() * k.length | 0], z.x, z.y, z.z); }
  }
  hurt(n, from) {
    const p = this.player; if (p.down || this.state !== 'play' || this.god) return; p.hp -= n; p.hurtT = 0; p.tilt = (Math.random() < .5 ? -1 : 1) * .07; this.tiro.retro.golpe(-.35 * n / 34); this.tiembla(.35); this.sound.play('hueso', null, { v: clamp(n / 34, .4, 1) }); this.sound.play('carne', null, { v: .8 }); this.hud.hurt(from ? Math.atan2(from.x - p.x, from.z - p.z) - p.yaw : null); if (p.hp > 0) return;
    if (this.coop && this.p2 && !this.p2.down) {
      this.perks.clear(); p.down = 1; p.revive = 0; p.hp = 0; this.recargando = false; this.arms.lin = null; this.arms.mb = 1;
      this.sound.play('caeCuerpo', null); this.hud.perks(this); return;
    }
    if (this.perks.has('mezcal')) { this.perks.clear(); p.down = 3.6; p.hp = 1; this.stun = 6.5; this.recargando = false; this.arms.lin = null; this.arms.mb = 1; this.sound.play('campana', null, { v: 1.2, tono: .7 }); this.hud.toast('El mezcal te levanta. Perdiste tus tragos', 4); this.hud.perks(this); } else { p.hp = 0; this.state = 'over'; this.overT = 0; this.arms.lin = null; this.arms.mb = 1; this.tiro.reset(); this.sound.play('caeCuerpo', null); this.alTemblar?.(1); this.sound.calla(this.musT, .25); this.musT = this.sound.play('fin', null, { mus: 1 }); this.hud.over(this); }
  }
  // Resultados: llegan solos al acabar la secuencia del final, o antes si haces clic
  resumen() { if (this.state !== 'over' || this.cine === 2) return; if (!this.cine) this.toma = this.tomaT = 0; this.cine = 2; this.scoped = false; this.hud.resumen(); this.alMorir?.(); }
  cambia(i) { if (i === this.cur || !this.slots[i] || this.arms.ot) return; this.cur = i; this.recargando = false; this.tiro.cool = .15; this.arms.pon(this.slot.id, this.slot.up); }
  // ---------- barrida ----------
  // Como en Call of Duty: si vienes corriendo, te lanzas al piso. Sales más rápido que corriendo y la fricción te frena; mientras puedes mirar, apuntar y disparar, y con un salto la cortas sin perder el impulso
  barre() {
    const p = this.player, S = RULES.barrida, v = Math.hypot(p.vx, p.vz); if (p.bar || p.down || this.time - p.corrio > .2 || v < 3) return; if (!p.suelo || this.time < p.barN) { p.barQ = this.time + (p.suelo ? .35 : .7); return; } // en el aire o apenas levantándote: se guarda y sale en cuanto se pueda
    const t = this.superficie(p.x, p.z, p.y), tierra = t === 'tierra' || t === 'pasto'; p.barQ = 0; p.bar = { t: 0, d: Math.max(.1, S.dura * AJUSTE.larga), x: p.vx / v, z: p.vz / v, v: Math.max(v, S.v * AJUSTE.veloz * this.st.weight * (this.perks.has('chile') ? 1.12 : 1)), lado: Math.random() < .5 ? 1 : -1, tope: 0, pol: 0, tierra, son: this.sound.play(tierra ? 'barridaTierra' : 'barridaPiso') }; this.tiembla(.16);
  }
  // La dirección casi no cambia: con los lados la vas abriendo y hacia atrás frenas antes
  desliza(b, dt, x, y) { const p = this.player; b.t += dt * (y > .3 ? 2 : 1); b.x += Math.cos(p.yaw) * x * dt * 1.1; b.z -= Math.sin(p.yaw) * x * dt * 1.1; const l = Math.hypot(b.x, b.z), v = b.v * (1 - .6 * Math.min(1, b.t / b.d) ** 1.7); b.x /= l; b.z /= l; p.vx = b.x * v; p.vz = b.z * v; }
  // Ya que se movió: levanta polvo, o termina por tiempo, contra algo, al saltar o si se acaba el piso
  roza(b, dt, x0, z0) {
    const p = this.player, v = Math.hypot(p.vx, p.vz); b.tope = Math.hypot(p.x - x0, p.z - z0) < v * dt * .35 ? b.tope + dt : 0; if (b.t >= b.d || b.tope > .05 || !p.suelo || p.down) { p.bar = null; p.barN = this.time + RULES.barrida.pausa; if (b.t < b.d * .8) this.sound.calla(b.son, .06); return; }
    this.temblor = Math.max(this.temblor, .09); if ((b.pol -= dt) > 0) return; b.pol = .045; this.fx.humo(p.x + b.x * .5, p.y + .07, p.z + b.z * .5, b.tierra ? 2 : 1, { vx: p.vx * .6, vz: p.vz * .6, vy: .35, v: .7, e: .14, s0: .09, s1: b.tierra ? .85 : .5, d: .8, a: b.tierra ? .3 : .15, R: .62, G: .52, B: .4, fino: 1 });
  }
  // ---------- jugador ----------
  mueve(dt) {
    const p = this.player, k = this.keys, m = this.mouse, j = this.eje, w = this.st, A = this.arms, B = this.world.boxes, zo = w.scope && A.ads > .8 ? w.scope / 74 : 1 - A.ads * .3, C = this.tiro.retro, gx = p.down ? 0 : m.dx * .0021 * this.sens * zo + m.gx, gy = p.down ? 0 : m.dy * .0021 * this.sens * zo + m.gy; p.yaw += C.frenaL(-gx); p.pitch = clamp(p.pitch + C.frenaS(-gy), -1.5, 1.5); this.vgx = dt > 0 ? gx / dt : 0; this.vgy = dt > 0 ? gy / dt : 0;
    let x = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0) + j.x, y = (k.KeyS ? 1 : 0) - (k.KeyW ? 1 : 0) + j.y; const l = Math.hypot(x, y), chile = this.perks.has('chile'); this.sprint = !!((k.ShiftLeft || j.corre) && y < 0 && l && !m.r && !m.l && p.stam > .02 && !p.tired && this.tiro.mel <= .2 && !p.down && !p.bar); if (this.sprint) p.corrio = this.time; this.moving = p.down ? 0 : this.sprint ? 1 : Math.min(1, l); /* con la palanca a medias caminas despacio */ if ((this.sprint || p.bar) && !chile) { p.stam -= dt / 5; if (p.stam <= .02) p.tired = true; } else p.stam = Math.min(1, p.stam + dt / 3); if (p.stam > .35) p.tired = false;
    const v = (this.sprint ? 6.4 : m.r && A.ads > .3 ? 2.7 : 4.4) * w.weight * (chile ? 1.12 : 1) * this.moving, f = 1 - Math.exp(-dt * (p.suelo ? 12 : 3)); let tx = 0, tz = 0; if (l) { x /= l; y /= l; const s = Math.sin(p.yaw), c = Math.cos(p.yaw); tx = (x * c + y * s) * v; tz = (-x * s + y * c) * v; } p.vx += (tx - p.vx) * f; p.vz += (tz - p.vz) * f; const b = p.bar, x0 = p.x, z0 = p.z; if (b) this.desliza(b, dt, x, y);
    if (!p.down) { const n = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vz) * dt / .12)); for (let i = 0; i < n; i++) { p.x += p.vx * dt / n; p.z += p.vz * dt / n; pushOut(p, RAD, B, true); } for (const z of this.horde.list) { if (z.state !== 'caza' || Math.abs(z.y - p.y) > 1.3) continue; const dx = p.x - z.x, dz = p.z - z.z, d = Math.hypot(dx, dz), r = z.brute ? .8 : z.gatea ? .4 : .56; if (d < r && d > 1e-3) { const q = (r - d) / d; p.x += dx * q * .6; p.z += dz * q * .6; z.x -= dx * q * .4; z.z -= dz * q * .4; pushOut(p, RAD, B, true); } } }
    const fl = floorAt(p.x, p.z, p.y, B); if (p.suelo) { if (k.Space && !p.down && !p.salto) { p.vy = 4.6; p.suelo = false; p.salto = true; this.sound.play('p_' + this.superficie(p.x, p.z, p.y), null, { v: .8 }); } else if (fl < p.y - .6) { p.suelo = false; p.vy = 0; } else p.y = fl; } if (!k.Space) p.salto = false; if (!p.suelo) { p.vy -= 14 * dt; p.y += p.vy * dt; if (p.y <= fl) { p.y = fl; p.suelo = true; p.dip = Math.min(.24, -p.vy * .028); this.sound.play('salto', null, { v: clamp(-p.vy / 6, .3, 1.2) }); if (p.vy < -9) this.hurt((-p.vy - 9) * 7, null); p.vy = 0; } } if (b) this.roza(b, dt, x0, z0); else if (p.suelo && p.barQ > this.time) this.barre();
    p.ey = p.suelo ? p.ey + (p.y - p.ey) * Math.min(1, dt * 13) : p.y + (p.ey - p.y) * Math.exp(-dt * 13); p.dip *= Math.exp(-dt * 7); const sp = Math.hypot(p.vx, p.vz); if (this.moving && p.suelo && !p.bar) { p.step += sp * dt; if (p.step > (this.sprint ? 2.35 : 1.95)) { p.step = 0; this.sound.play('p_' + this.superficie(p.x, p.z, p.y), null, { v: this.sprint ? 1.15 : A.ads > .5 ? .5 : .85 }); } }
    p.hurtT += dt; if (p.hurtT > RULES.regenDelay && p.hp < this.maxHp) p.hp = Math.min(this.maxHp, p.hp + RULES.regenRate * dt); if (p.down && !this.coop) { p.down -= dt; if (p.down <= 0) { p.down = 0; p.hp = this.maxHp; this.arms.mb = 0; this.sound.play('trago'); this.tiro.explota(p.x, p.y + .5, p.z, 3.4, 90, { k: .6, mio: false }); } } p.tilt *= Math.exp(-dt * 7);
    if (p.hp < this.maxHp * .4 && (this.corazon -= dt) <= 0) { this.corazon = .72 + p.hp / this.maxHp * .8; this.sound.play('corazon'); }
  }
  mira(dt) {
    const p = this.player, c = this.cam, w = this.slot ? this.st : null, C = this.tiro.retro, A = this.arms, caido = p.down || this.state === 'over', b = !caido && p.bar, ph = p.step / 2.1 * Math.PI, amp = p.suelo && !b ? this.sprint ? 1.5 : this.moving * (1 - A.ads * .7) : 0; this.ba = (this.ba || 0) + (amp - (this.ba || 0)) * Math.min(1, dt * 8); this.eye = (this.eye ?? EYE) + ((caido ? .4 : b ? RULES.barrida.ojos : EYE) - (this.eye ?? EYE)) * Math.min(1, dt * (caido ? 5 : b ? 14 : 8)); this.lad = (this.lad || 0) + ((b ? b.lado : 0) - (this.lad || 0)) * Math.min(1, dt * 9); this.temblor *= Math.exp(-dt * 4.2); const q = this.temblor * .022 * (this.shake ?? 1), t = this.time * 38, sw = A.ads * (w?.scope ? .0019 * (2.4 - 1.4 * p.stam) : 0); /* cansado, la mira telescópica se mueve más */
    c.position.set(p.x + Math.cos(p.yaw) * Math.sin(ph) * .012 * this.ba, p.ey + this.eye - Math.abs(Math.cos(ph)) * .026 * this.ba - p.dip + Math.sin(t * 1.3) * q * .4, p.z - Math.sin(p.yaw) * Math.sin(ph) * .012 * this.ba); c.rotation.set(clamp(p.pitch + C.x + Math.sin(t) * q + Math.sin(this.time * .9) * sw, -1.55, 1.55), p.yaw + C.y + Math.sin(t * .83 + 2) * q + Math.cos(this.time * .63) * sw * 1.3, p.tilt + C.giro + this.lad * .055 + Math.sin(ph) * .0045 * this.ba + Math.sin(t * .71) * q * .8 + (caido ? .38 : 0));
    const sc = !!(w?.scope && A.ads > .82 && !A.ot), f = sc ? w.scope : this.fov * (1 - A.ads * (w?.scope ? .1 : .22)) + (b ? 7 * (1 - b.t / b.d) : this.sprint ? 4 : 0); if (sc !== this.scoped) c.fov = f; c.fov += (f - c.fov) * Math.min(1, dt * 14); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.scoped = sc;
    // linterna: haz en la niebla y luz en las cosas
    const L = this.linterna, on = this.luzMano && !caido ? 1 : 0; this.lk = (this.lk || 0) + (on - (this.lk || 0)) * Math.min(1, dt * 18); L.position.copy(v1.set(.16, -.17, -.12).applyMatrix4(c.matrixWorld)); L.target.position.copy(v2.set(.05, -.05, -8).applyMatrix4(c.matrixWorld)); let dl = rayBoxes(c.position, NIE.focoD.value, 14, this.world.colliders); if (this.horde) for (const z of this.horde.list) { const zx = z.x - c.position.x, zz = z.z - c.position.z, zd = Math.hypot(zx, zz); if (zd < dl && zd < 6 && (zx * NIE.focoD.value.x + zz * NIE.focoD.value.z) / (zd || 1) > .86) dl = Math.max(.6, zd - .2); } this.ld = (this.ld ?? 6) + (dl - (this.ld ?? 6)) * Math.min(1, dt * 9); L.intensity = this.lk * clamp(.6 + this.ld * 2.4, 1.8, 24); L.target.updateMatrixWorld(); NIE.foco.value.set(L.position.x, L.position.y, L.position.z, Math.cos(.44)); NIE.focoD.value.copy(L.target.position).sub(L.position).normalize(); const k = this.lk * .34; NIE.focoC.value.set(k, k * .88, k * .68);
  }
  // Relámpago lejano: sube la luz de luna un instante y el trueno llega después
  clima(dt) {
    const r = this.rayo; if ((r.t -= dt) <= 0) { r.t = 32 + Math.random() * 60; r.k = 1; r.a = 0; const d = 1.1 + Math.random() * 2.6, v = 1.15 - d * .18; this.luego(d, () => this.sound.play('trueno', null, { v })); } if (r.k <= 0) return; r.a += dt; const a = r.a, g = Math.max(0, a < .09 ? 1 : a < .16 ? .15 : a < .3 ? .8 : 1 - (a - .3) * 1.7); this.world.luces(); if (g <= 0) { r.k = 0; return; } U.L0.value.multiplyScalar(1 + g * 7); CIE.luz.value.multiplyScalar(1 + g * 5); CIE.hor.value.multiplyScalar(1 + g * 3); NIE.fondo.value.multiplyScalar(1 + g * 3);
  }
  // ---------- bucle ----------
  update(dt) {
    if (!this.world || this.state === 'carga') return; if (this.state === 'pause') return; U.uT.value = (U.uT.value + dt) % 3600; if (this.cola.length && this.state !== 'menu') { const l = this.cola; this.cola = []; for (const e of l) if ((e.t -= dt) <= 0) e.f(); else this.cola.push(e); }
    if (this.state === 'menu') { this.menu(dt); this.world.update(dt, this.cam, U.uT.value); this.clima(dt); this.fx.update(dt, this.cam, this.world.enc); U.uOjo.value.copy(this.cam.position); this.oye(dt); return; }
    this.time += dt; const p = this.player, m = this.mouse, A = this.arms, T = this.tiro;
    if (this.state === 'play') {
      this.dev?.(dt); this.mueve(dt); this.stun = Math.max(0, this.stun - dt); for (const k in this.effects) if (this.effects[k] > 0) this.effects[k] -= dt; const w = this.st; T.update(dt);
      if (m.l && !p.down) { if (T.cool <= 0 && A.lista && A.spr < .3 && T.mel <= .15 && (w.auto || !m.held)) { m.held = true; T.dispara(); } else if (this.recargando && w.porBala && this.slot.mag > 0) A.corta = true; }
      if ((this.navT -= dt) <= 0) { this.navT = .2; this.nav.flow(p.x, p.z, p.y); } this.rounds(dt); this.horde.update(dt); this.tienda.premiosUp(dt); this.tienda.maquinas(dt); const a = this.target = this.state === 'play' && !p.down && A.ot?.o.k !== 'bebe' ? this.tienda.busca() : null; if (a?.gun && !this.slots.some(s => s.id === a.gun)) A.prepara(a.gun); if (a && this.keys.KeyF && a.act && (a.hold || !this.usedF)) { this.usedF = true; a.act(dt); } if (!this.keys.KeyF) { this.usedF = false; this.tienda.repT = Math.max(0, this.tienda.repT - dt); }
      if (this.coop && this.p2) updateP2(this, dt);
    } else if (this.state === 'over') { this.overT += dt; this.sprint = false; this.moving = 0; this.horde.update(dt * .5); T.update(dt); this.world.misterio.paso(dt, this); if (!this.cine && this.overT > 3.1) { this.cine = 1; this.toma = this.tomaT = 0; this.scoped = false; this.hud.fin(); } else if (this.cine === 1 && this.overT > 15.5) this.resumen(); }
    if (!this.cine) this.mira(dt); this.world.update(dt, this.cam, U.uT.value); this.clima(dt); if (this.cine) this.menu(dt, 6.5, .3, .35); this.fx.update(dt, this.cam, this.world.enc); U.uOjo.value.copy(this.cam.position); if (this.cine) { m.dx = m.dy = m.gx = m.gy = 0; this.oye(dt); return; } const l = this.fx.L.reduce((a, b) => b.intensity > a.intensity ? b : a); A.update(dt, { cam: this.cam, ads: m.r && !p.down && T.mel <= 0 && !this.sprint && this.state === 'play', vel: this.moving && p.suelo && !p.bar ? Math.hypot(p.vx, p.vz) : 0, corre: this.sprint, suelo: p.suelo, vy: p.vy || 0, ...this.lleva(), env: this.scene.environment, lx: l, vAds: { mg: 6.5, cal50: 7, cerrojo: 8.5, fuego: 7, pistola: 14, magnum: 12, smg: 12.5, cocuyo: 12.5, bobina: 6.5, aire: 8.5 }[this.st.cls] || 10.5 }); m.dx = m.dy = m.gx = m.gy = 0; this.revela(dt); this.oye(dt); this.hud.update(this, dt);
  }
  // Cómo te estás moviendo, visto desde el arma: giro de la vista, pasos de lado y de frente, barrida y cansancio. carga: qué tan lleno va el cargador; una: cuánto vale cada tiro
  lleva() { const p = this.player, n = this.st.mag, on = this.state === 'play' ? 1 : 0, s = Math.sin(p.yaw), c = Math.cos(p.yaw), vx = p.vx * on, vz = p.vz * on; return { gx: this.vgx * on, gy: this.vgy * on, lado: vx * c - vz * s, fr: -vx * s - vz * c, barre: !!p.bar && !!on, roza: Math.hypot(vx, vz) / RULES.barrida.v, cansa: clamp(1 - p.stam), carga: this.slot.mag / n, una: 1 / n }; }
  // Revelado: golpe, blanco y negro al morir y fundido a negro antes de las tomas del final
  revela(dt) { const F = this.post.fi.uniforms, p = this.player, h = 1 - Math.max(0, p.hp) / this.maxHp, g = this.state === 'over' ? Math.min(1, .5 + this.overT * .3) : clamp(h * .85 + (p.hurtT < .25 ? .4 : 0) + (p.down ? .6 : 0)); F.golpe.value += (g - F.golpe.value) * Math.min(1, dt * 7); F.sat.value = .84 - h * .3 - (p.down ? .2 : 0); F.flash.value *= Math.exp(-dt * 5); F.expo.value = LUCES[this.map.id].expo * (this.brillo || 1) * (this.state === 'over' ? clamp((3.1 - this.overT) * 1.25) : 1); }
  oye(dt) { const c = this.cam, S = this.sound, k = this.zonaDe(c.position.x, c.position.z, c.position.y - 1.4), casa = this.map.id === 'casa', e = !k ? 'campo' : casa ? k === 'altos' ? 'alto' : 'cuarto' : k === 'canaveral' ? 'campo' : k === 'patio' ? 'patio' : 'nave'; if (e !== S.eco) S.sala(e); const p = this.player, j = this.state === 'play'; S.oido = j ? clamp(p.hp / this.maxHp * 2.6, .25, 1) : 1; S.update(dt, { x: c.position.x, y: c.position.y, z: c.position.z, yaw: j ? p.yaw : c.rotation.y, pitch: c.rotation.x, horda: j ? Math.min(1, this.horde.alive / 14) : .15, tension: j ? Math.min(1, this.round / 15 + (this.horde.list.some(z => z.brute && z.state !== 'muere') ? .5 : 0)) : .3 }); }
  // Tomas lentas del mapa: fondo del menú y del final. D = segundos por toma
  menu(dt, D = 13, sat = .82, golpe = 0) { const T = TOMAS[this.map.id]; this.tomaT = (this.tomaT || 0) + dt; if (this.tomaT > D) { this.tomaT = 0; this.toma = ((this.toma || 0) + 1) % T.length; } const a = T[this.toma || 0], k = this.tomaT / D, e = k - .5, c = this.cam; c.position.set(a[0] + a[5] * e * 5, a[1] + Math.sin(this.tomaT * .5) * .02, a[2] + a[6] * e * 5); c.rotation.set(a[4] + Math.sin(this.tomaT * .37) * .006, a[3] + e * .1, 0); c.fov = 58; c.updateProjectionMatrix(); c.updateMatrixWorld(); this.linterna.intensity = 0; NIE.focoC.value.set(0, 0, 0); const F = this.post.fi.uniforms, b = Math.min(1, this.tomaT * 1.4, (D - this.tomaT) * 1.4); F.expo.value = LUCES[this.map.id].expo * (this.brillo || 1) * b; F.golpe.value = golpe; F.sat.value = sat; }
  key(code) { if (this.state !== 'play' || this.player.down) return; const T = this.tiro; if (code === 'KeyR') T.recarga(); if (code === 'KeyC') this.barre(); if (code === 'KeyV') T.cuchillo(); if (code === 'KeyG') T.lanza(); if (code === 'KeyQ') this.cambia(this.slots.length > 1 ? 1 - this.cur : 0); if (code === 'Digit1') this.cambia(0); if (code === 'Digit2') this.cambia(1); if (code === 'KeyL') { this.luzMano = !this.luzMano; this.sound.play('clic'); } }
}
