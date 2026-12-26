// La red local tiene que jugarse igual que un jugador. Cada prueba compara lo que siente el cliente con lo que decide el servidor o con la misma acción en solitario.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dos, dt, enfrente, partida, semilla } from './cliente.mjs';
import { WEAPONS, RULES, PERKS, stats } from '../src/rules.js';

const cerca = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} ≠ ${b}`);
const lista = G => G.arms.lista && G.tiro.cool <= 0;
const da = (M, id, arma, up = false) => M.tienda.da(arma, up, M.players.get(id));

test('disparo, retroceso y munición responden en el mismo cuadro aunque la red tarde', () => {
  const { M, clientes: [G], pasa } = dos({ retraso: 7 });
  const s = M.players.get(1).slots[0];
  assert.ok(lista(G));
  G.mouse.l = true;
  pasa(1);
  G.mouse.l = false;
  assert.equal(G.slot.mag, 11);
  assert.equal(G.arms.tiros, 1);
  assert.ok(G.tiro.retro.mS > 0, 'la cámara patea');
  assert.ok(G.temblor > 0);
  assert.equal(G.oidos.filter(o => o[0] === 'd_pistolB').length, 1);
  assert.equal(s.mag, 12, 'el servidor todavía no se entera');
  const vistas = [];
  pasa(30, () => vistas.push(G.slot.mag));
  assert.ok(vistas.every(n => n === 11), 'la munición no brinca al confirmarse: ' + vistas);
  assert.equal(s.mag, 11);
  assert.equal(G.red.ordenes.length, 0);
  assert.equal(G.oidos.filter(o => o[0] === 'd_pistolB').length, 1, 'el servidor no repite tu propio disparo');
});

test('cada arma: mismo retroceso, cadencia y gasto que en un jugador, y el servidor cuenta igual', () => {
  for (const id of Object.keys(WEAPONS).filter(k => stats({ id: k }).rpm)) {
    const corre = (G, pasa) => semilla(77, () => {
      G.tiro.reset();
      let alto = 0;
      pasa(75, k => { G.mouse.l = k % 25 < 20; if (!G.mouse.l) G.mouse.held = false; alto = Math.max(alto, G.tiro.retro.x); });
      G.mouse.l = false;
      return alto;
    });
    const S = partida();
    S.slots = [S.arma(id)];
    S.arms.pon(id);
    const solo = (n, f) => { for (let k = 0; k < n; k++) { f?.(k); S.paso(); } };
    solo(40);
    const a = corre(S, solo);
    const { M, clientes: [G], pasa } = dos({ retraso: 2 });
    da(M, 1, id);
    pasa(50);
    assert.equal(G.slot.id, id);
    const b = corre(G, pasa);
    pasa(20);
    const s = M.players.get(1), t = s.slots[s.cur];
    assert.equal(G.slot.mag, S.slot.mag, id + ': balas gastadas');
    assert.deepEqual([t.mag, t.res], [G.slot.mag, G.slot.res], id + ': servidor');
    assert.ok(a > 0 && b > 0, id + ' patea');
    if (id !== 'flamer') cerca(b, a, a * .6, id + ': retroceso');
  }
});

test('daño y paga de un tiro son los de un jugador', () => {
  for (const id of ['pistolB', 'shotgunB', 'rifleA', 'sniperC', 'smgB']) {
    const S = partida();
    S.slots = [S.arma(id)];
    S.arms.pon(id);
    for (let i = 0; i < 40; i++) S.paso();
    let solo = 0;
    const blanco = enfrente({ horde: S.horde, world: S.world }, S.player);
    S.horde.damage = (z, n) => { solo += n; return false; };
    S.mouse.r = true;
    for (let i = 0; i < 40; i++) S.paso();
    semilla(5, () => S.tiro.dispara());
    assert.ok(solo > 0 && blanco, id);
    const { M, clientes: [G], pasa } = dos({ retraso: 3 });
    if (id !== 'pistolB') da(M, 1, id);
    G.mouse.r = true;
    const z = enfrente(M, M.players.get(1));
    pasa(60);
    const dinero = G.money;
    semilla(5, () => G.tiro.dispara());
    pasa(20);
    cerca(z.hp0 - z.hp, solo, solo * .02, id);
    assert.equal(G.money - dinero, RULES.points.hit);
  }
});

test('recargar: el cargador entra igual en los dos lados, se interrumpe y es automático al vaciarse', () => {
  const { M, clientes: [G], pasa } = dos({ retraso: 4 });
  const p = M.players.get(1), igual = m => assert.deepEqual([p.slots[p.cur].mag, p.slots[p.cur].res], [G.slot.mag, G.slot.res], m);
  p.slots[0].mag = 5;
  pasa(12);
  G.key('KeyR');
  assert.ok(G.recargando && G.arms.lin, 'la animación empieza al presionar');
  pasa(2);
  assert.equal(G.slot.mag, 5);
  pasa(200);
  assert.equal(G.slot.mag, 12);
  igual('completa');
  p.slots[0].mag = 1;
  pasa(12);
  G.mouse.l = true; pasa(1); G.mouse.l = false; G.mouse.held = false;
  pasa(220);
  assert.equal(G.slot.mag, 12);
  igual('automática');
  da(M, 1, 'shotgunB');
  p.slots[p.cur].mag = 1;
  pasa(50);
  G.key('KeyR');
  pasa(Math.ceil(stats({ id: 'shotgunB' }).reload * 60 * 2.2));
  G.mouse.l = true; pasa(1); G.mouse.l = false;
  pasa(90);
  assert.ok(G.slot.mag >= 2 && G.slot.mag < stats({ id: 'shotgunB' }).mag, 'a medias: ' + G.slot.mag);
  igual('interrumpida');
  G.key('KeyQ');
  assert.equal(G.slot.id, 'pistolB', 'cambiar de arma no espera');
  pasa(20);
  assert.equal(p.slots[p.cur].id, 'pistolB');
});

test('caminar, correr, barrerse y saltar: responde al momento y termina donde dice el servidor', () => {
  for (const map of ['ingenio', 'casa']) semilla(11, () => {
    const { M, clientes: [G], pasa } = dos({ map, retraso: () => 2 + Math.floor(Math.random() * 4) });
    const p = M.players.get(1), k = G.keys;
    let peor = 0, brinco = 0, barridas = 0, ojos = G.cam.position.y;
    k.Space = true; pasa(1); k.Space = false;
    assert.ok(G.cam.position.y > ojos, 'el salto se ve en el primer cuadro');
    const antes = { x: G.player.x, z: G.player.z };
    pasa(1500, i => {
      if (i % 40 === 0) { for (const t of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space']) k[t] = Math.random() < .35; k.KeyW ||= i % 80 === 0; k.ShiftLeft = Math.random() < .7; }
      if (i % 40 === 25) G.key('KeyC');
      if (G.player.bar) barridas++;
      G.mouse.dx = (Math.random() - .5) * 60;
      const d = Math.hypot(G.player.x - antes.x, G.player.z - antes.z);
      brinco = Math.max(brinco, d);
      Object.assign(antes, { x: G.player.x, z: G.player.z });
      const h = G.red.pasos.find(q => q.n === p.ack);
      if (h) peor = Math.max(peor, Math.hypot(h.x - p.x, h.z - p.z));
    });
    for (const t in k) k[t] = false;
    pasa(90);
    assert.ok(barridas > 10, map + ': se barrió');
    assert.ok(peor < 1.2, map + ': la predicción no se despega: ' + peor);
    assert.ok(brinco < .4, map + ': sin tirones: ' + brinco);
    cerca(Math.hypot(G.player.x - p.x, G.player.z - p.z), 0, .15, map + ': al final');
    cerca(G.player.y, p.y, .02, map + ': altura');
  });
});

test('cuchillo y dinamita usan el mismo Tiro y se cobran una vez', () => {
  const { M, clientes: [G], pasa } = dos({ retraso: 3 });
  const p = M.players.get(1), z = enfrente(M, p, 1.3, 1e5);
  pasa(8);
  G.key('KeyV');
  pasa(40);
  cerca(z.hp0 - z.hp, RULES.meleeDmg * (1 + M.round * .04), .01, 'cuchillo');
  const antes = z.hp;
  G.key('KeyG');
  assert.equal(G.nadeN, 1);
  pasa(200);
  assert.equal(p.nadeN, 1);
  assert.equal(G.nadeN, 1);
  assert.equal(G.tiro.nades.length + p.tirador.tiro.nades.length, 0);
  assert.ok(z.hp <= antes);
});

test('una baja llega completa: cuerpo, marcador, dinero y sin repetirse', () => {
  const { M, clientes: [G, otro], pasa } = dos({ retraso: 3 });
  const z = enfrente(M, M.players.get(1), 4, 1);
  G.mouse.r = true;
  pasa(40);
  G.tiro.dispara();
  assert.equal(G.marca.kill, false, 'la baja la confirma el servidor');
  pasa(14);
  assert.equal(z.state, 'muere');
  assert.equal(G.marca.kill, true);
  assert.equal(G.kills, 1);
  assert.ok(G.money > 500);
  for (const c of [G, otro]) {
    const v = c.horde.list.find(q => q.netId === z.netId);
    assert.ok(v.muerte.kind !== 'x' && v.muerte.dmg > 0 && v.muerte.p);
  }
  assert.equal(otro.kills, 0);
  assert.equal(G.kills, M.players.get(1).kills);
});

test('el servidor comprueba los tiros: arma, cadencia, dirección y blanco', () => {
  const { M, pasa } = dos();
  const p = M.players.get(1), z = enfrente(M, p, 6, 1e6);
  let n = 1000, seq = 1e6;
  const manda = (...o) => { M.input(1, { sequence: ++seq, yaw: p.yaw, pitch: 0, orders: [[++n, ...o]] }); M.tick(dt); };
  const recto = [-Math.sin(p.yaw), 0, -Math.cos(p.yaw)];
  for (let i = 0; i < 60; i++) M.tick(dt);
  manda('tiro', 'cal50', [[...recto, [z.netId, 'cabeza', 6]]]);
  manda('tiro', 'pistolB', [[...recto, [z.netId, 'cabeza', 6]], recto]); // más perdigones que el arma
  manda('tiro', 'pistolB', [[-recto[0], 0, -recto[2], [z.netId, 'cabeza', 6]]]); // de espaldas
  assert.equal(p.slots[0].mag, 12);
  assert.equal(z.hp, z.hp0);
  z.x += 5; // dice que le dio, pero no estaba ahí
  manda('tiro', 'pistolB', [[...recto, [z.netId, 'cabeza', 6]]]);
  assert.equal(p.slots[0].mag, 11);
  assert.equal(z.hp, z.hp0);
  z.x -= 5;
  for (let i = 0; i < 11; i++) manda('tiro', 'pistolB', [[...recto, [z.netId, 'torso', 6]]]);
  const cad = stats({ id: 'pistolB' }).rpm / 60;
  assert.ok(11 - p.slots[0].mag <= Math.ceil(12 * dt * cad) + 2, 'nadie tira más rápido que su arma');
  assert.ok(z.hp < z.hp0);
  manda('carga', 500);
  for (let i = 0; i < 240; i++) M.tick(dt);
  assert.equal(p.slots[0].mag, 0, 'no se recarga sin empezar a recargar');
  M.input(1, { sequence: ++seq, orders: [null, 5, ['x'], [++n], [++n, 'arma', 99], [++n, 'lanza', [9, 9, 9]], [++n, 'tiro', 'pistolB', 'x']] });
  pasa(3);
});

test('comprar un trago: se bebe, hace efecto al final y la cámara no se descompone', () => {
  const { M, clientes: [G], pasa } = dos({ retraso: 3 });
  const p = M.players.get(1), q = M.world.perks.piloncillo;
  M.world.setPower();
  p.money = 5000;
  Object.assign(p, { x: q.x, z: q.z + 1.15, yaw: 0 });
  G.player.yaw = 0;
  pasa(12);
  assert.ok(G.red.blanco?.act, 'letrero');
  G.keys.KeyF = true; pasa(2); G.keys.KeyF = false;
  pasa(8);
  assert.ok(G.arms.ot, 'bebiendo');
  assert.equal(G.perks.size, 0);
  assert.equal(G.money, 5000 - PERKS.piloncillo.cost);
  pasa(110);
  assert.ok(G.perks.has('piloncillo'));
  assert.equal(G.maxHp, RULES.perkHp);
  assert.equal(G.player.hp, RULES.perkHp);
  assert.ok(G.letreros.includes('piloncillo'));
  assert.ok(Number.isFinite(G.temblor));
  p.money = 0;
  p.perks.clear();
  pasa(10);
  G.keys.KeyF = true; pasa(2); G.keys.KeyF = false; pasa(8);
  assert.ok(G.letreros.some(x => /^Te faltan \$/.test(x)));
});

test('caer, disparar en el suelo y levantarse recupera las armas', () => {
  const { M, clientes: [G, H], pasa } = dos({ retraso: 3 });
  const p = M.players.get(1), q = M.players.get(2);
  da(M, 1, 'smgB');
  pasa(40);
  assert.equal(G.slot.id, 'smgB');
  M.hurtPlayer(p, 34, { x: p.x + 1, z: p.z });
  pasa(8);
  assert.ok(G.player.tilt && G.oidos.some(o => o[0] === 'hueso'), 'se siente el golpe');
  M.hurtPlayer(p, 500);
  pasa(8);
  assert.ok(G.player.down);
  assert.deepEqual(G.slots.map(s => s.id), ['pistolB']);
  pasa(40);
  G.mouse.l = true; pasa(1); G.mouse.l = false;
  assert.equal(G.slot.mag, 11);
  Object.assign(q, { x: p.x + 1, z: p.z });
  H.keys.KeyF = true;
  pasa(30);
  assert.ok(G.player.revive > 0 && H.player.reviving > 0 && H.red.ayuda > 0);
  pasa(90);
  assert.equal(G.player.down, 0);
  assert.equal(G.slot.id, 'smgB');
  assert.equal(G.slots.length, 2);
});

test('en pausa se sigue viendo la partida mientras alguien juegue', () => {
  const { M, clientes: [G], pasa } = dos({ retraso: 3 });
  const p = M.players.get(1), z = enfrente(M, p, 6);
  pasa(12);
  // Recarga a medias al pausar: termina en los dos lados sin quitar la pausa
  G.tiro.dispara();
  pasa(20);
  G.tiro.recarga();
  pasa(4);
  G.red.pausa();
  G.state = 'pause';
  pasa(10);
  assert.ok(p.pausado);
  // Los zombies se mueven detrás del menú y al jugador lo lleva el servidor, sin pasarse
  z.x += 2;
  p.x += .8;
  pasa(180);
  assert.ok(p.pausado);
  cerca(G.horde.list[0].x, z.x, .01, 'zombie');
  cerca(G.player.x, p.x, .02, 'posición');
  assert.equal(p.slots[0].mag, 12);
  assert.equal(G.slot.mag, 12);
  // Lo golpean y truena algo: se ve en ese momento
  M.hurtPlayer(p, 30, null);
  M.sound.play('explosion', { x: 0, y: 0, z: 0 });
  pasa(10);
  assert.equal(G.player.hp, p.hp);
  assert.ok(G.oidos.some(o => o[0] === 'explosion'));
  // Cuando todos están en pausa ya no corre
  G.red.llega({ t: 'pause', paused: 2, total: 2 });
  const t = G.time;
  pasa(10);
  assert.equal(G.time, t);
  G.red.llega({ t: 'pause', paused: 1, total: 2 });
  pasa(10);
  assert.ok(G.time > t);
  // Al volver no hay brinco
  const x = G.player.x;
  G.state = 'play';
  pasa(20);
  assert.ok(!p.pausado);
  cerca(G.player.x, x, .05, 'al volver');
});

test('volver de una pestaña escondida acomoda todo sin repetir lo que pasó', () => {
  const { M, clientes: [G], pasa } = dos();
  G.state = 'escondida';
  const p = M.players.get(1), z = enfrente(M, p, 3, 1);
  p.x += 3;
  pasa(30);
  M.horde.damage(z, 10, { kind: 'melee', quien: p });
  M.sound.play('explosion', { x: 0, y: 0, z: 0 });
  pasa(30);
  G.oidos.length = 0;
  G.state = 'play';
  pasa(4);
  assert.equal(G.horde.list.length, 0);
  assert.ok(!G.oidos.some(o => o[0] === 'explosion'));
  cerca(G.player.x, p.x, .01, 'posición');
  assert.equal(G.money, p.money);
});

test('un paquete viejo no tapa los controles después de reiniciar', () => {
  const { M, clientes: [G] } = dos();
  const n = G.red.sequence;
  G.red.resetMatch();
  G.red.running = true;
  G.red.envia(G, 1);
  assert.ok(G.red.sequence > n);
  M.input(1, { sequence: G.red.sequence, x: 1 });
  assert.equal(M.players.get(1).ack, G.red.sequence);
});
