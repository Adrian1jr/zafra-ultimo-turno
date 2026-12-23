// Plano del ingenio en metros. x = este, z = sur. Solo datos: lo usan el mundo y las pruebas.
export const WALL_H = 5, T = 0.4;
export const ZONES = {
  patio:     { name: 'Patio de Carga', x0: -8, x1: 8, z0: 0, z1: 14 },
  molienda:  { name: 'Molienda', x0: -12, x1: 12, z0: -20, z1: 0 },
  calderas:  { name: 'Calderas', x0: 12, x1: 26, z0: -20, z1: 0 },
  bodega:    { name: 'Bodega de Azúcar', x0: 8, x1: 26, z0: 0, z1: 14 },
  destileria:{ name: 'Destilería', x0: -28, x1: -12, z0: -20, z1: 0 },
  canaveral: { name: 'Patio del Trapiche', x0: -28, x1: -8, z0: 0, z1: 14, open: true },
};
export const DOORS = [
  { id: 'd1', a: 'patio', b: 'molienda', axis: 'x', at: 0, c: 0, cost: 750 },
  { id: 'd2', a: 'patio', b: 'bodega', axis: 'z', at: 5, c: 8, cost: 1000 },
  { id: 'd3', a: 'patio', b: 'canaveral', axis: 'z', at: 5, c: -8, cost: 1000 },
  { id: 'd4', a: 'molienda', b: 'calderas', axis: 'z', at: -11, c: 12, cost: 1250 },
  { id: 'd5', a: 'molienda', b: 'destileria', axis: 'z', at: -11, c: -12, cost: 1250 },
  { id: 'd6', a: 'calderas', b: 'bodega', axis: 'x', at: 19, c: 0, cost: 1250 },
  { id: 'd7', a: 'destileria', b: 'canaveral', axis: 'x', at: -20, c: 0, cost: 1250 },
];
// n = dirección hacia dentro
export const WINDOWS = [
  { zone: 'patio', axis: 'x', at: -5.2, c: 14, n: -1 }, { zone: 'patio', axis: 'x', at: 0, c: 14, n: -1 }, { zone: 'patio', axis: 'x', at: 5.2, c: 14, n: -1 },
  { zone: 'bodega', axis: 'x', at: 17, c: 14, n: -1 }, { zone: 'bodega', axis: 'z', at: 7, c: 26, n: -1 },
  { zone: 'canaveral', axis: 'x', at: -18, c: 14, n: -1 }, { zone: 'canaveral', axis: 'z', at: 7, c: -28, n: 1 },
  { zone: 'molienda', axis: 'x', at: -7, c: -20, n: 1 }, { zone: 'molienda', axis: 'x', at: 7, c: -20, n: 1 },
  { zone: 'calderas', axis: 'x', at: 21.5, c: -20, n: 1 }, { zone: 'calderas', axis: 'z', at: -8, c: 26, n: -1 },
  { zone: 'destileria', axis: 'x', at: -20, c: -20, n: 1 }, { zone: 'destileria', axis: 'z', at: -10, c: -28, n: 1 },
].map((w, i) => {
  const p = d => w.axis === 'x' ? { x: w.at, z: w.c + w.n * d } : { x: w.c + w.n * d, z: w.at };
  return { ...w, id: i, mid: p(0), inside: p(1), outside: p(-1), spawn: p(-6.5) };
});
export const WALLS = [
  { axis: 'x', c: 14, a: -28, b: 26 }, { axis: 'x', c: -20, a: -28, b: 26 }, { axis: 'x', c: 0, a: -28, b: 26 },
  { axis: 'z', c: -28, a: -20, b: 14 }, { axis: 'z', c: 26, a: -20, b: 14 },
  { axis: 'z', c: -12, a: -20, b: 0 }, { axis: 'z', c: 12, a: -20, b: 0 },
  { axis: 'z', c: -8, a: 0, b: 14 }, { axis: 'z', c: 8, a: 0, b: 14 },
];
export const DOOR_W = 2.6, DOOR_H = 2.8, WIN_W = 1.7, SILL = 0.95, WIN_H = 2.45;
// Muebles con colisión: centro, ancho (x), fondo (z), alto
export const PROPS = [
  { k: 'cart', x: -2.6, z: 5.4, w: 3.6, d: 1.8, h: 1.9 }, { k: 'crates', x: 6.6, z: 12, w: 1.6, d: 1.6, h: 1.9 },
  { k: 'crates', x: -6.8, z: 1.4, w: 1.5, d: 1.5, h: 1.9 }, { k: 'sacks', x: 6.2, z: 1.3, w: 2.4, d: 1.3, h: 1.3 },
  { k: 'mill', x: 0, z: -10, w: 9, d: 4.2, h: 3.2 },
  { k: 'pillar', x: -8, z: -5, w: .7, d: .7, h: 5 }, { k: 'pillar', x: 8, z: -5, w: .7, d: .7, h: 5 },
  { k: 'pillar', x: -8, z: -15, w: .7, d: .7, h: 5 }, { k: 'pillar', x: 8, z: -15, w: .7, d: .7, h: 5 },
  { k: 'crates', x: -10.8, z: -18.7, w: 1.6, d: 1.6, h: 1.9 },
  { k: 'boiler', x: 17.2, z: -14.6, w: 5, d: 3.4, h: 3.6 }, { k: 'coal', x: 24.3, z: -17.9, w: 2.4, d: 2.6, h: 1 },
  { k: 'pillar', x: 15.5, z: -5.5, w: .7, d: .7, h: 5 },
  { k: 'sacks', x: 13.2, z: 9.6, w: 5.2, d: 1.5, h: 2.1 }, { k: 'sacks', x: 21.2, z: 9.6, w: 4, d: 1.5, h: 2.1 },
  { k: 'sacks', x: 13.6, z: 3.6, w: 4, d: 1.5, h: 1.7 }, { k: 'crates', x: 24.6, z: 1.6, w: 1.6, d: 1.6, h: 1.9 },
  { k: 'still', x: -17, z: -15.4, w: 2.4, d: 2.4, h: 3.6 }, { k: 'still', x: -23.6, z: -14.6, w: 2.4, d: 2.4, h: 3.6 },
  { k: 'barrels', x: -17.4, z: -5.4, w: 3.2, d: 1.5, h: 1.8 }, { k: 'barrels', x: -26.6, z: -1.4, w: 1.6, d: 1.6, h: 1 },
  { k: 'cane', x: -24.6, z: 12, w: 4, d: 1.8, h: 1.5 }, { k: 'cane', x: -11.4, z: 12.2, w: 3.2, d: 1.8, h: 1.5 },
  { k: 'well', x: -23.6, z: 3.4, w: 1.9, d: 1.9, h: 1 },
];
// face = rotación Y; todas las máquinas miran hacia +z con face 0
export const TRAPICHE = { x: -17, z: 6, w: 2.6, d: 2.2, h: 2.2, face: 0, zone: 'canaveral' };
export const SWITCH = { x: 15.6, z: -19.55, face: 0, zone: 'calderas' };
export const PERK_SPOTS = [
  { id: 'mezcal', x: -7.1, z: 11.2, face: Math.PI / 2, zone: 'patio' },
  { id: 'piloncillo', x: 25.1, z: 11.6, face: -Math.PI / 2, zone: 'bodega' },
  { id: 'cafe', x: 25.1, z: -2.6, face: -Math.PI / 2, zone: 'calderas' },
  { id: 'cana', x: -27.1, z: -5.4, face: Math.PI / 2, zone: 'destileria' },
  { id: 'chile', x: -13.4, z: .95, face: 0, zone: 'canaveral' },
];
export const TOMBOLA_SPOTS = [
  { x: 0, z: -18.9, face: 0, zone: 'molienda' }, { x: 22.6, z: 13.0, face: Math.PI, zone: 'bodega' },
  { x: -13.1, z: -17, face: -Math.PI / 2, zone: 'destileria' }, { x: -27.0, z: .0 + 10, face: Math.PI / 2, zone: 'canaveral' },
];
export const WALL_GUNS = [
  { id: 'KAR98K', x: 3.6, z: .23, face: 0, zone: 'patio' }, { id: 'M14', x: -3.8, z: .23, face: 0, zone: 'patio' },
  { id: 'MiniUzi', x: -5, z: -.23, face: Math.PI, zone: 'molienda' }, { id: 'M1014', x: 11.77, z: -5, face: -Math.PI / 2, zone: 'molienda' },
  { id: 'AK47', x: 12.23, z: -7.6, face: Math.PI / 2, zone: 'calderas' }, { id: 'M4A1', x: 8.23, z: 11.4, face: Math.PI / 2, zone: 'bodega' },
  { id: 'G36', x: -12.23, z: -7, face: -Math.PI / 2, zone: 'destileria' },
];
const box = (x, z, w, d, h, o = {}) => ({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: 0, y1: h, ...o });
export const line = (wl, a, b, y0, y1, o = {}) => wl.axis === 'x'
  ? { x0: a, x1: b, z0: wl.c - T / 2, z1: wl.c + T / 2, y0, y1, ...o } : { x0: wl.c - T / 2, x1: wl.c + T / 2, z0: a, z1: b, y0, y1, ...o };
export function openings(wl) {
  const on = o => o.axis === wl.axis && o.c === wl.c && o.at > wl.a && o.at < wl.b;
  return [...DOORS.filter(on).map(d => ({ d, a: d.at - DOOR_W / 2, b: d.at + DOOR_W / 2 })),
    ...WINDOWS.filter(on).map(w => ({ w, a: w.at - WIN_W / 2, b: w.at + WIN_W / 2 }))].sort((p, q) => p.a - q.a);
}
// Piezas de pared: también son la geometría visible
export function wallPieces() {
  const out = [];
  for (const wl of WALLS) {
    let p = wl.a - (wl.axis === 'x' ? T / 2 : 0); const end = wl.b + (wl.axis === 'x' ? T / 2 : 0);
    for (const o of openings(wl)) {
      out.push(line(wl, p, o.a, 0, WALL_H));
      if (o.d) out.push(line(wl, o.a, o.b, DOOR_H, WALL_H, { nav: false }));
      else { out.push(line(wl, o.a, o.b, 0, SILL)); out.push(line(wl, o.a, o.b, WIN_H, WALL_H, { nav: false })); }
      p = o.b;
    }
    out.push(line(wl, p, end, 0, WALL_H));
  }
  return out;
}
export const doorCollider = d => line(d, d.at - DOOR_W / 2, d.at + DOOR_W / 2, 0, DOOR_H, { door: d.id });
export function staticColliders() {
  const c = wallPieces();
  for (const p of PROPS) c.push(box(p.x, p.z, p.w, p.d, p.h));
  c.push(box(TRAPICHE.x, TRAPICHE.z, TRAPICHE.w, TRAPICHE.d, TRAPICHE.h));
  for (const p of PERK_SPOTS) c.push(box(p.x, p.z, 1.1, 1.1, 2));
  for (const t of TOMBOLA_SPOTS) { const s = Math.abs(Math.sin(t.face)) > .5; c.push(box(t.x, t.z, s ? 1.1 : 2, s ? 2 : 1.1, 1.1)); }
  return c;
}
export const zoneAt = (x, z) => Object.keys(ZONES).find(k => { const a = ZONES[k]; return x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1; });
