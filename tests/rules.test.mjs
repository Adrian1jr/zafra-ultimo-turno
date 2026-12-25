import test from 'node:test'; import assert from 'node:assert/strict'; import * as R from '../src/rules.js';
test('la dificultad siempre sube', () => { for (let r = 1; r < 40; r++) { assert(R.zombieHp(r + 1) > R.zombieHp(r)); assert(R.roundCount(r + 1) >= R.roundCount(r)); assert(R.spawnGap(r + 1) <= R.spawnGap(r)); } });
test('los zombies caminan al principio y corren después', () => { const media = r => { let s = 0; for (let i = 0; i < 100; i++) s += R.zombieSpeed(r, i / 100); return s / 100; }; assert(media(1) < 1.6); for (let r = 1; r < 12; r++) assert(media(r + 1) >= media(r) - 1e-9, 'turno ' + r); assert(media(12) > 3.5); });
test('el Capataz llega cada cinco turnos', () => { for (let r = 1; r < 30; r++) assert.equal(R.bruteCount(r) > 0, r % 5 === 0); });
test('la caja misteriosa nunca repite un arma que ya tienes', () => { for (let i = 0; i < 200; i++) assert(!['ak74', 'lmgC'].includes(R.misterioPick(['ak74', 'lmgC'], i / 200))); assert(R.misterioPick([], 1)); });
test('el oso no sale en las primeras tres y la caja siempre termina por irse', () => { for (let u = 1; u < 4; u++) assert(!R.osoSale(u, 0, 0)); assert(R.osoSale(8, 0, .99)); assert(R.osoSale(20, 3, .49) && !R.osoSale(20, 3, .51)); });
test('clavar tablas paga hasta 50 por turno y nunca más de 500', () => { assert.equal(R.plankCap(0), 50); assert.equal(R.plankCap(3), 150); assert.equal(R.plankCap(40), 500); });
test('mejorar un arma la hace más fuerte', () => { for (const id in R.WEAPONS) { const a = R.stats({ id }), b = R.stats({ id, up: true }); assert(b.dmg > a.dmg && b.mag > a.mag && b.name !== a.name, id); } });
test('las armas de la pared y de la caja misteriosa existen', () => { for (const id of [...Object.keys(R.WALL_PRICE), ...R.MISTERIO_POOL]) assert(R.WEAPONS[id], id); });
