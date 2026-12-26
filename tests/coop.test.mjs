import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, SpotLight } from 'three';
import { createP2State, createSurvivorMesh, downPlayer, emptyP2Input, tiradorP2, updateP2 } from '../src/coop.js';
import { Tienda } from '../src/tienda.js';
import { Misterio } from '../src/misterio.js';
import { RULES, PERKS, stats } from '../src/rules.js';

function game() {
  const arma = (id, up = false) => ({ id, up, mag: stats({ id, up }).mag, res: 20 });
  const player = { x: 0, y: 0, z: 0, yaw: 0 };
  const p2 = createP2State(player, arma);
  const world = {
    boxes: { near: () => [] }, L: {}, windows: [], valves: [], guns: [], traps: [],
    misterio: { opcion: () => null }, power: true, listo: true,
  };
  const G = {
    arma, player, p2, world, cam2: new PerspectiveCamera(), fov: 75, keys: {},
    p1Mesh: createSurvivorMesh(), p2Mesh: createSurvivorMesh(), p2Input: emptyP2Input(),
    slots: [arma('pistolB')], cur: 0, money: 500, perks: new Set(), round: 1,
    effect: () => false, sound: { play() {} }, hud: { toast() {} }, arms: { muestra() {} },
  };
  Object.assign(G, { horde: { list: [] }, fx: { sp: { add() {} } }, superficie: () => 'concreto', time: 0, linterna2: new SpotLight(), equipa() {}, bebe: (p, k, drink) => drink() });
  G.sound.quita = G.sound.calla = () => {};
  G.tienda = new Tienda(G);
  p2.tirador = tiradorP2(G, p2);
  return G;
}

test('guest perks, box pickup and mill belong to the buyer', () => {
  const G = game(), { p2, world, tienda } = G;
  const point = { x: p2.x, z: -1, on: true };
  p2.money = 20000;
  world.perks = { piloncillo: point };
  tienda.busca(p2).act();
  assert.equal(p2.hp, RULES.perkHp);
  assert.equal(p2.money, 20000 - PERKS.piloncillo.cost);
  assert.equal(G.perks.size, 0);
  assert.equal(tienda.busca(p2), undefined);
  const box = Object.assign(Object.create(Misterio.prototype), {
    guest: p2, estado: 'oferta', id: 'flamer', cierra() {},
  });
  assert.equal(box.opcion(G), null);
  box.opcion(G, p2).act();
  assert.equal(p2.slots[p2.cur].id, 'flamer');
  world.perks = {};
  world.L.trapiche = point;
  world.trapiche = true;
  world.trapSlot = { clear() {} };
  tienda.busca(p2).act();
  assert.equal(p2.slots.length, 1);
  tienda.trap.t = 0;
  assert.equal(tienda.busca()?.act, undefined);
  tienda.busca(p2).act();
  assert.equal(p2.slots[p2.cur].up, true);
  assert.equal(p2.money, 20000 - PERKS.piloncillo.cost - RULES.trapicheCost);
  assert.equal(G.money, 500);
  assert.equal(G.slots.length, 1);
});

test('downed guest crawls and interrupted revive resets before loadout restoration', () => {
  const G = game(), { p2 } = G;
  G.tienda.da('flamer', true, p2);
  const original = p2.slots;
  downPlayer(G, p2);
  assert.equal(p2.slots[p2.cur].id, 'pistolB');
  G.p2Input.y = -1;
  G.keys.KeyF = true;
  updateP2(G, .05);
  assert.ok(p2.z < 0 && p2.revive > 0 && G.player.reviving > 0);
  G.p2Input.y = 0;
  G.keys.KeyF = false;
  updateP2(G, .05);
  assert.equal(p2.revive, 0);
  G.keys.KeyF = true;
  for (let i = 0; i < 33; i++) updateP2(G, .05);
  assert.equal(p2.down, 0);
  assert.equal(p2.slots, original);
  assert.equal(p2.cur, 1);
  assert.equal(p2.slots[p2.cur].up, true);
});
