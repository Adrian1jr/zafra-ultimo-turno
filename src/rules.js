// Reglas puras del juego: sin three.js ni DOM, para poder probarlas con node.
export const RULES = {
  startMoney: 500, maxAlive: 24, breakTime: 8, maxSlots: 2,
  points: { hit: 10, body: 60, head: 100, melee: 130, blast: 50, plank: 10 },
  misterioCost: 950, trapicheCost: 5000, trapCost: 1000, trapTime: 25,
  meleeDmg: 160, nadeDmg: 420, drumDmg: 900,
  playerHp: 100, perkHp: 220, regenDelay: 4, regenRate: 45,
  // Barrida: velocidad con que sales (corriendo vas a 6.4 m/s), cuánto dura, descanso antes de la siguiente y altura de los ojos
  barrida: { v: 8.5, dura: .7, pausa: .3, ojos: .95 },
};
// Dinero que se puede juntar clavando tablas en un turno, igual que en World at War: 50 por turno y nunca más de 500
export const plankCap = r => Math.min(500, 50 * Math.max(1, r));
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

// dmg por bala, rpm, cargador, reserva, recarga y recarga en vacío (s), spread en radianes, pen = zombies que atraviesa
const W = (name, up, cls, dmg, rpm, mag, res, reload, vacio, spread, kick, pen, o = {}) =>
  ({ name, up, cls, dmg, rpm, mag, res, reload, vacio, spread, kick, pen, head: 2.2, auto: false, pellets: 1, weight: 1, ...o });
export const WEAPONS = {
  pistolB:     W('Escuadra 9 mm', 'Doña Nueve', 'pistola', 30, 400, 12, 84, 1.5, 1.95, .018, .9, 1, { blastUp: true }),
  revolver:    W('Magnum .357', 'El Compadre', 'magnum', 115, 190, 6, 60, 3.4, 3.4, .012, 2.4, 2, { head: 2.8 }),
  pistolHeavy: W('Águila .50', 'Trueno Dulce', 'magnum', 135, 260, 7, 63, 2.1, 2, .016, 2.5, 2, { head: 2.6 }),
  smgB:        W('Metralleta', 'Avispero', 'smg', 36, 760, 32, 224, 1.35, 1.8, .032, .55, 1, { auto: true, weight: .97 }),
  persuader:   W('La Persuasora', 'La Tormenta', 'smg', 44, 720, 50, 300, 1.9, 2.6, .03, .7, 1, { auto: true, weight: .95 }),
  shotgunB:    W('Escopeta de trinchera', 'Quebracañas', 'escopeta', 46, 78, 6, 54, .52, .52, .075, 3, 2, { pellets: 8, head: 1.5, porBala: true }),
  sawnoff:     W('Cuata recortada', 'Las Gemelas', 'escopeta', 62, 300, 2, 40, 2.4, 2.4, .11, 3.8, 3, { pellets: 9, head: 1.5 }),
  sniperC:     W('Máuser con mira', 'Viuda del Patrón', 'cerrojo', 190, 42, 5, 50, 1.6, 1.6, .012, 2.8, 3, { head: 3, scope: 28, bolt: 1.12 }),
  rifleA:      W('Rifle M14', 'Catorce Machetes', 'rifle', 96, 330, 10, 100, 2.4, 2.4, .014, 1.5, 2, { head: 2.6 }),
  rifleB:      W('Carabina', 'La Adelita', 'rifle', 62, 360, 15, 120, 1.5, 2, .014, 1.1, 2, { head: 2.6 }),
  ak74:        W('Cuerno de chivo', 'Cuerno de Azúcar', 'rifle', 60, 640, 30, 240, 1.75, 2.6, .027, 1, 2, { auto: true }),
  carbine:     W('Carabina M4', 'Cuatro Vientos', 'rifle', 52, 780, 30, 240, 1.9, 2.1, .022, .75, 2, { auto: true }),
  lmgC:        W('Ametralladora', 'Cosechadora', 'mg', 70, 700, 100, 400, 4.2, 4.2, .034, .8, 3, { auto: true, weight: .86 }),
  sniperBolt:  W('AWP', 'Luz de Luna', 'cerrojo', 430, 34, 5, 50, 1.8, 1.8, .01, 4, 5, { head: 3, scope: 18, weight: .93, bolt: 1.5 }),
  cal50:       W('Calibre .50', 'Juicio Final', 'cal50', 370, 130, 10, 60, 1.9, 2.4, .013, 4.4, 6, { head: 2.6, scope: 22, weight: .88 }),
  flamer:      W('Quemacañas', 'La Zafra', 'fuego', 34, 900, 100, 300, 2.6, 2.6, .05, .16, 9, { auto: true, head: 1, weight: .92, fuego: true }),
  // Las míticas: sólo salen de la caja y cada una pega a su manera (miticas.js). pista = lo que se avisa al tomarla
  cocuyo:      W('El Cocuyo', 'Lumbre Colorada', 'cocuyo', 900, 185, 20, 160, 2.3, 2.3, .012, 1.8, 1, { head: 1, weight: .97, mito: { radio: 2.3 }, pista: 'Donde pega, revienta. Si es muy cerca, también te quema' }),
  centella:    W('La Centella', 'Santa Bárbara', 'bobina', 1500, 72, 4, 20, 4.3, 4.3, .01, 3.4, 1, { head: 1, weight: .86, mito: { largo: 32, salto: 6, brincos: 9 }, pista: 'El rayo brinca de un zombie a otro. Un piloto por descarga' }),
  norte:       W('El Norte', 'Huracán', 'aire', 1500, 55, 2, 14, 1.25, 1.25, .01, 5, 1, { head: 1, weight: .92, porBala: true, mito: { largo: 12.5, abre: .56 }, pista: 'Avienta todo lo que tengas enfrente. Se recarga bombeando' }),
};
export const WALL_PRICE = { rifleB: 500, sniperC: 200, rifleA: 500, smgB: 1000, shotgunB: 1500, sawnoff: 1200, lmgC: 3000, ak74: 1800, carbine: 1600 };
export const MITICAS = Object.keys(WEAPONS).filter(id => WEAPONS[id].mito);
export const MISTERIO_POOL = ['revolver', 'pistolHeavy', 'smgB', 'persuader', 'shotgunB', 'sawnoff', 'rifleA', 'ak74', 'carbine', 'lmgC', 'sniperBolt', 'cal50', 'flamer', ...MITICAS];
// Qué tan fácil sale una mítica: poco al principio, y cada vez que la caja da otra cosa la suerte sube. sin = cuántas armas van sin que salga una
export const suerteMitica = sin => Math.min(.4, .1 + .03 * sin);
export function stats(slot) {
  const w = WEAPONS[slot.id];
  return slot.up ? { ...w, name: w.up, dmg: w.dmg * 2.3, mag: Math.round(w.mag * 1.5), res: Math.round(w.res * 1.4), pen: w.pen + 1, blast: !!w.blastUp } : w;
}
export function misterioPick(owned, rnd = Math.random(), sin = 0) {
  const p = MISTERIO_POOL.filter(id => !owned.includes(id)), M = p.filter(id => MITICAS.includes(id)), k = M.length ? suerteMitica(sin) : 0, mit = rnd < k, L = mit ? M : p.filter(id => !MITICAS.includes(id)), r = mit ? rnd / k : (rnd - k) / (1 - k);
  return L[Math.min(L.length - 1, Math.floor(r * L.length))];
}
// ¿Sale el oso? usos = veces que se abrió la caja en este sitio, mudanzas = veces que ya se fue. Las primeras tres son seguras
export const osoSale = (usos, mudanzas, rnd = Math.random()) => rnd < (usos < 4 ? 0 : usos < 8 ? .15 : mudanzas ? usos < 13 ? .3 : .5 : 1);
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
