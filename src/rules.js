// Reglas puras del juego: sin three.js ni DOM, para poder probarlas con node.
export const RULES = {
  startMoney: 500, maxAlive: 24, breakTime: 8, maxSlots: 2,
  points: { hit: 10, body: 60, head: 100, melee: 130, blast: 50, plank: 10 },
  plankCapPerRound: 40, tombolaCost: 950, tombolaCheap: 10, trapicheCost: 5000,
  playerHp: 100, perkHp: 220, regenDelay: 4, regenRate: 45,
};
export const bruteRound = r => r > 0 && r % 5 === 0;
export const roundCount = r => Math.floor(5 + r * 2.4 + r * r * 0.11);
export const bruteCount = r => bruteRound(r) ? Math.min(4, r / 5) : 0;
export const zombieHp = r => Math.round(r <= 10 ? 70 + r * 45 : (70 + 450) * Math.pow(1.1, r - 10));
export const bruteHp = r => zombieHp(r) * 9;
export const spawnGap = r => Math.max(0.35, 2.3 * Math.pow(0.92, r - 1));
// Reparte velocidades: al principio caminan, después corren.
export function zombieSpeed(r, rnd = Math.random()) {
  const run = Math.min(0.92, Math.max(0, (r - 2) * 0.14)), jog = Math.min(1, 0.12 + r * 0.16);
  return rnd < run ? 3.7 + (rnd / run) * 0.7 : rnd < jog ? 2.3 : 1.25;
}

// dmg por bala, rpm, cargador, reserva, recarga (s), spread en radianes, pen = zombies que atraviesa
const W = (name, up, cls, dmg, rpm, mag, res, reload, spread, kick, pen, o = {}) =>
  ({ name, up, cls, dmg, rpm, mag, res, reload, spread, kick, pen, head: 2.2, auto: false, pellets: 1, weight: 1, ...o });
export const WEAPONS = {
  M9:          W('M9', 'Doña Nueve', 'pistol', 30, 420, 12, 84, 1.4, .018, .9, 1),
  M1917:       W('M1917', 'El Compadre', 'pistol', 95, 220, 6, 60, 2.3, .014, 2.1, 2, { head: 2.6 }),
  DesertEagle: W('Desert Eagle', 'Trueno Dulce', 'pistol', 130, 260, 7, 63, 1.8, .017, 2.4, 2, { head: 2.6, blastUp: true }),
  MiniUzi:     W('Mini Uzi', 'Avispero', 'smg', 34, 950, 32, 224, 1.8, .035, .55, 1, { auto: true, weight: .97 }),
  M1014:       W('M1014', 'Quebracañas', 'shotgun', 46, 190, 7, 56, 2.6, .075, 3, 2, { pellets: 8, head: 1.5 }),
  KAR98K:      W('Kar98k', 'Viuda del Patrón', 'bolt', 170, 62, 5, 60, 2.2, .012, 2.8, 3, { head: 3, scope: 32 }),
  M14:         W('M14', 'Catorce Machetes', 'rifle', 92, 330, 10, 100, 1.9, .014, 1.5, 2, { head: 2.6 }),
  AK47:        W('AK-47', 'Cuerno de Azúcar', 'rifle', 58, 600, 30, 240, 2.1, .028, 1, 2, { auto: true }),
  M4A1:        W('M4A1', 'Cuatro Vientos', 'rifle', 50, 780, 30, 240, 1.9, .022, .75, 2, { auto: true }),
  SCARL:       W('SCAR-L', 'Melaza Negra', 'rifle', 66, 620, 30, 240, 1.9, .021, .85, 2, { auto: true }),
  AN94:        W('AN-94', 'Doble Jornal', 'rifle', 60, 700, 30, 270, 2, .021, .8, 2, { auto: true }),
  GROZA:       W('Groza', 'La Tormenta', 'rifle', 72, 700, 30, 240, 2.2, .027, 1, 2, { auto: true }),
  G36:         W('G36', 'Relámpago', 'rifle', 54, 720, 30, 240, 2, .021, .75, 2, { auto: true }),
  M249:        W('M249', 'Cosechadora', 'lmg', 68, 760, 100, 400, 4.6, .034, .8, 3, { auto: true, weight: .86 }),
  AWP:         W('AWP', 'Luz de Luna', 'bolt', 420, 48, 5, 50, 2.8, .01, 4, 5, { head: 3, scope: 18, weight: .93 }),
  M82B:        W('M82B', 'Juicio Final', 'sniper', 340, 130, 10, 60, 3.1, .013, 4.2, 6, { head: 2.6, scope: 22, weight: .88 }),
};
export const WALL_PRICE = { KAR98K: 200, M14: 500, MiniUzi: 1000, M1014: 1500, AK47: 1200, M4A1: 1400, G36: 1300 };
export const TOMBOLA_POOL = ['M1917','DesertEagle','MiniUzi','M1014','M14','AK47','M4A1','SCARL','AN94','GROZA','G36','M249','AWP','M82B'];
export function stats(slot) {
  const w = WEAPONS[slot.id];
  return slot.up ? { ...w, name: w.up, dmg: w.dmg * 2.3, mag: Math.round(w.mag * 1.5), res: Math.round(w.res * 1.4), pen: w.pen + 1, blast: !!w.blastUp } : w;
}
export function tombolaPick(owned, rnd = Math.random()) {
  const p = TOMBOLA_POOL.filter(id => !owned.includes(id));
  return p[Math.min(p.length - 1, Math.floor(rnd * p.length))];
}
export const PERKS = {
  mezcal:    { name: 'Mezcal Santo', desc: 'Te levanta una vez al caer', cost: 500, color: '#7fd4e8', free: true },
  piloncillo:{ name: 'Piloncillo', desc: 'Más del doble de vida', cost: 2500, color: '#e2552f' },
  cafe:      { name: 'Café de Olla', desc: 'Recargas al doble de velocidad', cost: 3000, color: '#6fc26a' },
  cana:      { name: 'Caña Brava', desc: 'Disparas más rápido y más duro', cost: 2000, color: '#f0a52c' },
  chile:     { name: 'Chile Seco', desc: 'Corres más y no te cansas', cost: 2000, color: '#d874c4' },
};
export const DROPS = {
  ammo:   { name: 'Munición llena', color: '#6fc26a' },
  insta:  { name: 'Golpe seco', color: '#e2552f', time: 25 },
  double: { name: 'Doble paga', color: '#f0a52c', time: 25 },
  boom:   { name: 'Quema del cañaveral', color: '#d874c4' },
  repair: { name: 'Ventanas nuevas', color: '#7fd4e8' },
};
