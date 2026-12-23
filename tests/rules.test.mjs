import test from 'node:test'; import assert from 'node:assert/strict';
import * as R from '../src/rules.js'; import * as L from '../src/layout.js'; import { Nav, pushOut, rayBoxes } from '../src/nav.js';
test('la dificultad siempre sube', () => { for (let r = 1; r < 40; r++) { assert(R.zombieHp(r + 1) > R.zombieHp(r)); assert(R.roundCount(r + 1) >= R.roundCount(r)); assert(R.spawnGap(r + 1) <= R.spawnGap(r)); } });
test('la tómbola nunca repite un arma que ya tienes', () => { for (let i = 0; i < 200; i++) assert(!['AK47', 'M249'].includes(R.tombolaPick(['AK47', 'M249'], i / 200))); assert(R.tombolaPick([], 1)); });
test('mejorar un arma la hace más fuerte', () => { for (const id in R.WEAPONS) { const a = R.stats({ id }), b = R.stats({ id, up: true }); assert(b.dmg > a.dmg && b.mag > a.mag && b.name !== a.name); } });
test('con todo cerrado solo se alcanza el patio', () => {
  const n = new Nav(); n.build([...L.staticColliders(), ...L.DOORS.map(L.doorCollider)]); n.flow(0, 9);
  for (const w of L.WINDOWS) assert.equal(n.distAt(w.inside.x, w.inside.z) >= 0, w.zone === 'patio', 'ventana ' + w.id);
});
test('con todo abierto se llega desde cada ventana y a cada máquina', () => {
  const n = new Nav(); n.build(L.staticColliders()); n.flow(0, 9);
  for (const w of L.WINDOWS) { const k = n.cell(w.inside.x, w.inside.z); assert(n.dist[k] >= 0, 'ventana ' + w.id); }
  for (const p of [...L.PERK_SPOTS, ...L.TOMBOLA_SPOTS, L.SWITCH, ...L.WALL_GUNS]) { const x = p.x + Math.sin(p.face) * 1.2, z = p.z + Math.cos(p.face) * 1.2; assert(n.dist[n.cell(x, z)] >= 0, JSON.stringify(p)); assert.equal(L.zoneAt(x, z), p.zone); }
});
test('un zombie que sigue el campo llega al jugador', () => {
  const cols = L.staticColliders(), n = new Nav(); n.build(cols); n.flow(20, 11.9);
  for (const w of L.WINDOWS) { const p = { ...w.inside }, d = {}; let i = 0; for (; i < 4000 && Math.hypot(p.x - 20, p.z - 11.9) > .8; i++) { n.dir(p.x, p.z, d); p.x += d.x * .06; p.z += d.z * .06; pushOut(p, .3, cols); } assert(i < 4000, 'atascado desde ventana ' + w.id); }
});
test('las balas pasan por la ventana y no por la pared', () => {
  const c = L.staticColliders(); assert.equal(rayBoxes({ x: 0, y: 1.6, z: 10 }, { x: 0, y: 0, z: 1 }, 20, c), 20); assert(rayBoxes({ x: 2.5, y: 1.6, z: 10 }, { x: 0, y: 0, z: 1 }, 20, c) < 4);
});
