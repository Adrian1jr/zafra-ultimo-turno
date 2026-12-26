import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../server/session.ts';
import { Match } from '../server/match.js';
import { RULES, PERKS } from '../src/rules.js';
import { PROTOCOL } from '../shared/protocol.js';
import { portFrom } from '../server/start.ts';

const dt = 1 / 60;
const peer = () => ({ id: 0, ready: false, messages: [], send(data) { this.messages.push(JSON.parse(data)); } });
test('port flags, environment and bad configuration', () => {
  assert.equal(portFrom(['--port=1234'], '9000'), 1234);
  assert.equal(portFrom([], '3010'), 3010);
  for (const value of ['NaN', '0', '65536', '-1']) assert.throws(() => portFrom(['--port', value]));
  assert.ok(PROTOCOL);
});

test('one session, four seats, host-only map and start, transfer and reset', () => {
  const s = new Session();
  const players = Array.from({ length: 4 }, peer);
  for (const p of players) assert.ok(s.join(p));
  assert.equal(s.join(peer()), false);
  const [a, b] = players;
  s.receive(b, { t: 'map', map: 'casa' });
  assert.equal(s.map, 'ingenio');
  s.receive(b, { t: 'ready', map: s.map, ready: true });
  s.receive(a, { t: 'map', map: 'casa' });
  assert.equal(b.ready, false);
  s.receive(a, { t: 'start' });
  assert.equal(s.match, null);
  for (const p of players) s.receive(p, { t: 'ready', map: 'casa', ready: true });
  s.receive(b, { t: 'start' });
  assert.equal(s.match, null);
  s.receive(a, { t: 'start' });
  const match = s.match;
  assert.equal(match.players.size, 4);
  s.receive(b, { t: 'restart' });
  assert.equal(s.match, match);
  s.leave(a);
  assert.equal(s.host, b.id);
  assert.equal(s.unavailable, 'busy');
  s.step();
  assert.equal(match.players.size, 3);
  for (const p of players.slice(1)) s.leave(p);
  assert.equal(s.match, null);
  assert.ok(s.join(peer()));
});

test('server accepts controls only and suppresses stale input, including after a local pause', () => {
  const s = new Session(), a = peer(), b = peer();
  for (const p of [a, b]) { s.join(p); s.receive(p, { t: 'ready', ready: true, map: s.map }); }
  s.receive(a, { t: 'start' });
  const m = s.match, p = m.players.get(2);
  s.receive(a, { t: 'pause' });
  s.receive(b, { t: 'state', round: 50 });
  const d = [-Math.sin(p.yaw), 0, -Math.cos(p.yaw)];
  s.receive(b, { t: 'input', d: { sequence: 1, id: 1, x: 999, yaw: p.yaw, hp: 9000, money: 99999, kills: 3, orders: [[1, 'tiro', 'pistolB', [d]]] } });
  m.input(2, { sequence: 2, x: 1, yaw: p.yaw });
  m.input(2, { sequence: 1, x: -1 });
  for (let i = 0; i < 36; i++) s.step();
  assert.equal(m.round, 0);
  assert.equal(p.hp, RULES.playerHp);
  assert.equal(p.money, RULES.startMoney);
  assert.equal(p.kills, 0);
  assert.equal(p.slots[0].mag, 11);
  assert.ok(p.x > 1 && p.x < 4);
  assert.equal(p.input.x, 0);
  assert.equal(m.players.get(1).slots[0].mag, 12);
  assert.deepEqual(a.messages.at(-1), b.messages.at(-1));
});

test('the match stops only while every connected player is paused', () => {
  const s = new Session(), a = peer(), b = peer(), c = peer();
  for (const p of [a, b, c]) { s.join(p); s.receive(p, { t: 'ready', ready: true, map: s.map }); }
  s.receive(a, { t: 'start' });
  const m = s.match, avisos = p => p.messages.filter(x => x.t === 'pause').map(x => [x.paused, x.total]);
  let n = 0;
  const pasos = (k = 60) => { const t = m.time; for (let i = 0; i < k; i++) s.step(); return Math.round((m.time - t) * 60); };
  const juega = p => s.receive(p, { t: 'input', d: { sequence: ++n, x: 0, y: 0, yaw: 0 } });
  // Nadie manda controles, pero nadie pidió pausa: sigue
  assert.equal(pasos(), 60);
  s.receive(a, { t: 'pause' });
  s.receive(b, { t: 'pause' });
  assert.equal(pasos(), 60);
  assert.deepEqual(avisos(c), [[2, 3]]);
  // La horda y los relojes, quietos del todo
  for (const w of m.world.windows.slice(0, 3)) m.horde.spawn(w, 1);
  pasos();
  s.receive(c, { t: 'pause' });
  s.step();
  const foto = () => JSON.stringify([m.time, m.phaseT, m.horde.list.map(z => [z.x, z.z, z.hp])]), antes = foto(), fotos = a.messages.filter(x => x.t === 'state').length;
  assert.equal(pasos(600), 0);
  assert.equal(foto(), antes);
  assert.equal(a.messages.filter(x => x.t === 'state').length, fotos);
  assert.deepEqual(avisos(a).at(-1), [3, 3]);
  // Uno vuelve y corre para todos, sin un salto de tiempo
  juega(b);
  assert.equal(pasos(), 60);
  assert.deepEqual(avisos(a).at(-1), [2, 3]);
  assert.notEqual(foto(), antes);
  // Se va el único que jugaba: los que quedan están en pausa
  s.leave(b);
  assert.equal(pasos(), 0);
  assert.deepEqual(avisos(a).at(-1), [2, 2]);
  juega(a);
  assert.equal(pasos(), 60);
  // Reiniciar no hereda la pausa
  s.receive(a, { t: 'pause' });
  assert.equal(pasos(), 0);
  s.receive(a, { t: 'restart' });
  s.step();
  assert.ok(s.match !== m && s.match.time > 0);
});

for (const map of ['casa', 'ingenio']) {
  test(map + ' simulates AI, breach, damage and game over without a browser host', () => {
    const s = new Session(), a = peer(), b = peer();
    s.join(a);
    s.join(b);
    s.receive(a, { t: 'map', map });
    for (const p of [a, b]) s.receive(p, { t: 'ready', map, ready: true });
    s.receive(a, { t: 'start' });
    const game = s.match;
    for (let i = 0; s.match && i < 90 * 60; i++) s.step();
    assert.ok(game.round > 0 && game.world.windows.some(w => w.count < 6));
    assert.equal(game.over, true);
    assert.equal(a.messages.at(-2).t, 'end');
    assert.equal(b.ready, false);
    assert.equal(s.match, null);
  });
}

test('authoritative shot kills, score, drops, pickup, revive and disconnect', () => {
  const g = new Match('ingenio', [1, 2, 3, 4]);
  const p = g.players.get(1), q = g.players.get(2);
  const z = g.horde.spawn(g.world.windows[0], 1);
  Object.assign(z, { state: 'caza', x: p.x, y: p.y, z: p.z - 2, hp: 1 });
  const d = [-Math.sin(p.yaw), 0, -Math.cos(p.yaw)];
  Object.assign(z, { x: p.x + d[0] * 2, z: p.z + d[2] * 2 });
  g.input(1, { sequence: 1, yaw: p.yaw, orders: [[1, 'tiro', 'pistolB', [[...d, [z.netId, 'torso', 1.8]]]]] });
  g.tick(dt);
  assert.equal(z.state, 'muere');
  assert.equal(p.kills, 1);
  assert.ok(p.money > RULES.startMoney);
  g.drops.push({ ...q, k: 'ammo', t: 10 });
  g.tick(dt);
  assert.equal(p.slots[0].mag, 12);
  g.hurtPlayer(p, 200);
  g.input(2, { sequence: 1, interact: true });
  g.tick(dt);
  assert.ok(q.reviving > 0);
  g.remove(2);
  g.tick(dt);
  assert.equal(p.revive, 0);
  for (let i = 1; i <= 102; i++) { g.input(3, { sequence: i, interact: true }); g.tick(dt); }
  assert.equal(p.down, 0);
  assert.equal(p.hp, RULES.playerHp);
});

test('server owns perk balance and trapiche reservations across four players', () => {
  const g = new Match('ingenio', [1, 2, 3, 4]);
  const p = g.players.get(2), other = g.players.get(4);
  const near = (p, q) => Object.assign(p, { x: q.x, z: q.z + 1.15, y: 0, yaw: 0 });
  g.world.setPower();
  near(p, g.world.perks.piloncillo);
  g.tienda.busca(p).act();
  assert.equal(p.hp, RULES.playerHp);
  p.money = 10000;
  g.tienda.busca(p).act();
  assert.equal(p.money, 10000 - PERKS.piloncillo.cost);
  assert.equal(p.hp, RULES.playerHp);
  for (let i = 0; i < 110; i++) g.tick(dt);
  assert.equal(p.hp, RULES.perkHp);
  for (const v of g.world.valves) v.on = true;
  for (const q of [p, other]) near(q, g.world.L.trapiche);
  g.tienda.da('smgB', false, p);
  g.tienda.busca(p).act();
  g.world.tick(g, 5);
  assert.equal(g.tienda.busca(other)?.act, undefined);
  g.tienda.busca(p).act();
  assert.equal(p.slots[p.cur].up, true);
});
