// Ingenio San Lázaro: la fábrica completa. Metros; x = este, z = sur, y = arriba.
const P = Math.PI;
export default {
  id: 'ingenio', name: 'Ingenio San Lázaro', tag: 'La fábrica completa: caldera, tragos, Trapiche y trampas.',
  spawn: { x: 0, y: 0, z: 9.6, yaw: 0 }, T: .4, H: 6, power: 'switch',
  zones: {
    patio: { name: 'Patio de Carga', x0: -8, x1: 8, z0: 0, z1: 14 }, molienda: { name: 'Molienda', x0: -12, x1: 12, z0: -20, z1: 0 }, calderas: { name: 'Calderas', x0: 12, x1: 26, z0: -20, z1: 0 },
    bodega: { name: 'Bodega de Azúcar', x0: 8, x1: 26, z0: 0, z1: 14 }, destileria: { name: 'Destilería', x0: -28, x1: -12, z0: -20, z1: 0 }, canaveral: { name: 'Patio del Trapiche', x0: -28, x1: -8, z0: 0, z1: 14, open: true },
  },
  start: ['patio'],
  walls: [
    { axis: 'x', c: 14, a: -28, b: -8, h: 3.3, coping: 1 }, { axis: 'x', c: 14, a: -8, b: 26 }, { axis: 'x', c: -20, a: -28, b: 26 }, { axis: 'x', c: 0, a: -28, b: 26 },
    { axis: 'z', c: -28, a: -20, b: 0 }, { axis: 'z', c: -28, a: 0, b: 14, h: 3.3, coping: 1 }, { axis: 'z', c: 26, a: -20, b: 14 }, { axis: 'z', c: -12, a: -20, b: 0 }, { axis: 'z', c: 12, a: -20, b: 0 }, { axis: 'z', c: -8, a: 0, b: 14 }, { axis: 'z', c: 8, a: 0, b: 14 },
  ],
  doors: [
    { id: 'd1', a: 'patio', b: 'molienda', axis: 'x', at: 0, c: 0, cost: 750 }, { id: 'd2', a: 'patio', b: 'bodega', axis: 'z', at: 5, c: 8, cost: 1000 }, { id: 'd3', a: 'patio', b: 'canaveral', axis: 'z', at: 5, c: -8, cost: 1000 },
    { id: 'd4', a: 'molienda', b: 'calderas', axis: 'z', at: -11, c: 12, cost: 1250 }, { id: 'd5', a: 'molienda', b: 'destileria', axis: 'z', at: -11, c: -12, cost: 1250 }, { id: 'd6', a: 'calderas', b: 'bodega', axis: 'x', at: 19, c: 0, cost: 1250 }, { id: 'd7', a: 'destileria', b: 'canaveral', axis: 'x', at: -20, c: 0, cost: 1250 },
  ],
  windows: [
    { zone: 'patio', axis: 'x', at: -5.2, c: 14, n: -1 }, { zone: 'patio', axis: 'x', at: 0, c: 14, n: -1 }, { zone: 'patio', axis: 'x', at: 5.2, c: 14, n: -1 }, { zone: 'bodega', axis: 'x', at: 17, c: 14, n: -1 }, { zone: 'bodega', axis: 'z', at: 7, c: 26, n: -1 },
    { zone: 'canaveral', axis: 'x', at: -18, c: 14, n: -1 }, { zone: 'canaveral', axis: 'z', at: 7, c: -28, n: 1 }, { zone: 'molienda', axis: 'x', at: -8.6, c: -20, n: 1 }, { zone: 'molienda', axis: 'x', at: 8.6, c: -20, n: 1 },
    { zone: 'calderas', axis: 'x', at: 21.5, c: -20, n: 1 }, { zone: 'calderas', axis: 'z', at: -8, c: 26, n: -1 }, { zone: 'destileria', axis: 'x', at: -20, c: -20, n: 1 }, { zone: 'destileria', axis: 'z', at: -10, c: -28, n: 1 },
  ],
  // pasarela de la molienda
  slabs: [{ x0: -6.7, x1: -5.1, z0: -17.1, z1: -.3, y0: 3.12, y1: 3.2, grate: 1 }, { x0: -5.1, x1: 5.4, z0: -17.1, z1: -15.5, y0: 3.12, y1: 3.2, grate: 1 }],
  stairs: [{ x: -11.7, z: -1, w: 1.4, dir: [1, 0], run: 5, rise: 3.2, n: 11, grate: 1 }, { x: 10.4, z: -16.3, w: 1.6, dir: [-1, 0], run: 5, rise: 3.2, n: 11, grate: 1 }],
  rails: [[-6.7, -17.1, -6.7, -1.7], [-5.1, -15.5, -5.1, -.3], [-5.1, -15.5, 5.4, -15.5], [-6.7, -17.1, 5.4, -17.1]],
  props: [
    { k: 'loco', x: -2.6, z: 5.8, w: 1.8, d: 6.2, h: 2.2 }, { k: 'cajas', x: 6.7, z: 12.2, w: 1.6, d: 1.6, h: 1.9 }, { k: 'cajas', x: -6.9, z: 1.3, w: 1.5, d: 1.5, h: 1.5 }, { k: 'costales', x: 6.2, z: 1.3, w: 2.4, d: 1.3, h: 1.3 }, { k: 'fogata', x: 6.9, z: 8.4, w: .7, d: .7, h: .95 },
    { k: 'molino', x: 0, z: -9.6, w: 7.8, d: 3.6, h: 3 }, { k: 'columna', x: -8, z: -5, w: .5, d: .5, h: 6 }, { k: 'columna', x: 8, z: -5, w: .5, d: .5, h: 6 }, { k: 'columna', x: -8, z: -13, w: .5, d: .5, h: 6 }, { k: 'columna', x: 8, z: -13, w: .5, d: .5, h: 6 }, { k: 'cajas', x: -10.9, z: -18.8, w: 1.5, d: 1.5, h: 1.9 },
    { k: 'caldera', x: 17.2, z: -14.4, w: 5.4, d: 3.6, h: 3.8 }, { k: 'carbon', x: 24.5, z: -17.8, w: 2.4, d: 3, h: 1 }, { k: 'martillo', x: 21.2, z: -6.4, w: 1.4, d: 2.5, h: 3.3 }, { k: 'generador', x: 18.9, z: -19, w: 1.7, d: 1.2, h: 1.5 }, { k: 'vic', x: 13.3, z: -16.6, w: 1.9, d: 1.9, h: 4.2 }, { k: 'columna', x: 15.5, z: -5.5, w: .5, d: .5, h: 6 }, { k: 'taladro', x: 13, z: -1.1, w: .9, d: .9, h: 2 },
    { k: 'costales', x: 13.2, z: 9.6, w: 5.2, d: 1.5, h: 2.1 }, { k: 'costales', x: 21.2, z: 9.6, w: 4, d: 1.5, h: 2.1 }, { k: 'carro', x: 13.9, z: 3.5, w: 4.4, d: 1.9, h: 1.4 }, { k: 'estante', x: 24.9, z: 1.5, w: 1.7, d: .8, h: 2 },
    { k: 'alambique', x: -17, z: -15.4, w: 2.4, d: 2.4, h: 3.8 }, { k: 'tina', x: -23.6, z: -14.8, w: 2.9, d: 2.6, h: 2.7 }, { k: 'toneles', x: -17.4, z: -5.4, w: 3.2, d: 1.5, h: 1.8 }, { k: 'toneles', x: -26.7, z: -1.5, w: 1.6, d: 1.6, h: 1 },
    { k: 'cana', x: -24.8, z: 12.1, w: 4, d: 1.8, h: 1.5 }, { k: 'vagoneta', x: -21, z: 9.6, w: 1.3, d: 1.9, h: 1 }, { k: 'cana', x: -11.4, z: 12.2, w: 3.2, d: 1.8, h: 1.5 }, { k: 'pozo', x: -23.6, z: 3.4, w: 1.9, d: 1.9, h: .9 }, { k: 'fogata', x: -9.2, z: 8.6, w: .7, d: .7, h: .95 },
  ],
  drums: [{ x: 7.2, z: 10.2 }, { x: 11.3, z: -1 }, { x: 16.8, z: -11.7 }, { x: 25.2, z: 13.2 }, { x: -13, z: -13.6 }],
  perks: [{ id: 'mezcal', x: -7.1, z: 11.2, face: P / 2, zone: 'patio' }, { id: 'piloncillo', x: 25.1, z: 11.2, face: -P / 2, zone: 'bodega' }, { id: 'cafe', x: 25.1, z: -2.6, face: -P / 2, zone: 'calderas' }, { id: 'cana', x: -27.1, z: -5.4, face: P / 2, zone: 'destileria' }, { id: 'chile', x: -13.4, z: .95, face: 0, zone: 'canaveral' }],
  trapiche: { x: -17, z: 6, w: 2.6, d: 2.2, h: 2.3, face: 0, zone: 'canaveral' }, switch: { x: 15.6, z: -19.6, face: 0, zone: 'calderas' },
  traps: [{ id: 't1', door: 'd4', x: 11.6, z: -8.3, face: -P / 2 }, { id: 't2', door: 'd5', x: -11.6, z: -8.3, face: P / 2 }],
  valves: [{ x: 25.6, z: -12.2, face: -P / 2, zone: 'calderas' }, { x: 11, z: 13.6, face: P, zone: 'bodega', tubo: true }, { x: -27.6, z: -16.4, face: P / 2, zone: 'destileria' }],
  misterio: [{ x: 0, z: -19.38, face: 0, zone: 'molienda' }, { x: 22.6, z: 13.38, face: P, zone: 'bodega' }, { x: -12.62, z: -17.2, face: -P / 2, zone: 'destileria' }, { x: -27.38, z: 10.2, face: P / 2, zone: 'canaveral' }],
  guns: [
    { id: 'rifleB', x: 3.8, z: .22, face: 0, zone: 'patio' }, { id: 'sniperC', x: -3.9, z: .22, face: 0, zone: 'patio' }, { id: 'smgB', x: 5.6, z: -.22, face: P, zone: 'molienda' }, { id: 'shotgunB', x: 11.78, z: -4.6, face: -P / 2, zone: 'molienda' },
    { id: 'ak74', x: 12.22, z: -7.6, face: P / 2, zone: 'calderas' }, { id: 'carbine', x: 8.22, z: 11.4, face: P / 2, zone: 'bodega' }, { id: 'rifleA', x: -12.22, z: -7, face: -P / 2, zone: 'destileria' }, { id: 'sawnoff', x: -13.6 + 1.4, z: -14.6 + 12.4, face: -P / 2, zone: 'destileria', skip: 1 },
  ].filter(g => !g.skip),
};
