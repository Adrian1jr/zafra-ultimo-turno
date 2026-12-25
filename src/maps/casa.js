// Casa de Raya: dos plantas en ruinas en medio del cañaveral quemado. Metros; x = este, z = sur, y = arriba.
export default {
  id: 'casa', name: 'Casa de Raya', tag: 'Dos plantas en ruinas. Sin luz, sin tragos, sin salida.',
  spawn: { x: -4, y: 0, z: 2.6, yaw: 0 }, T: .45, H: 3.3, power: 'none',
  zones: {
    sala: { name: 'Sala de Raya', x0: -10, x1: 2, z0: -6.5, z1: 6.5, y0: -1, y1: 3.2 },
    trastero: { name: 'Bodega', x0: 2, x1: 10, z0: -6.5, z1: 6.5, y0: -1, y1: 3.2 },
    altos: { name: 'Los Altos', x0: -10, x1: 10, z0: -6.5, z1: 6.5, y0: 3.2, y1: 9 },
  },
  start: ['sala'],
  // y = piso de la pared, h = alto. gaps: huecos sin puerta
  walls: [
    { axis: 'x', c: -6.5, a: -10, b: 10 }, { axis: 'x', c: 6.5, a: -10, b: 10 }, { axis: 'z', c: -10, a: -6.5, b: 6.5 }, { axis: 'z', c: 10, a: -6.5, b: 6.5 }, { axis: 'z', c: 2, a: -6.5, b: 6.5 },
    { axis: 'x', c: -6.5, a: -10, b: 10, y: 3.6, h: 2.9, ruin: 1 }, { axis: 'x', c: 6.5, a: -10, b: 10, y: 3.6, h: 2.9, ruin: 1 }, { axis: 'z', c: -10, a: -6.5, b: 6.5, y: 3.6, h: 2.9, ruin: 1 }, { axis: 'z', c: 10, a: -6.5, b: 6.5, y: 3.6, h: 2.9, ruin: 1 },
    { axis: 'z', c: 2, a: -6.5, b: -1.6, y: 3.6, h: 2.6, ruin: 1 },
  ],
  doors: [
    { id: 'd1', a: 'sala', b: 'trastero', axis: 'z', at: 1.6, c: 2, cost: 1000, kind: 'debris' },
    { id: 'd2', a: 'sala', b: 'altos', cost: 1000, kind: 'debris', box: { x0: -9, x1: -7.9, z0: -6.25, z1: -4.85, y0: 0, y1: 2.6 }, pos: { x: -8.7, z: -4.6 } },
    { id: 'd3', a: 'trastero', b: 'altos', cost: 1000, kind: 'debris', box: { x0: 7.9, x1: 9, z0: 4.85, z1: 6.25, y0: 0, y1: 2.6 }, pos: { x: 8.7, z: 4.6 } },
  ],
  windows: [
    { zone: 'sala', axis: 'x', at: -7, c: 6.5, n: -1 }, { zone: 'sala', axis: 'x', at: -1.6, c: 6.5, n: -1 }, { zone: 'sala', axis: 'z', at: .6, c: -10, n: 1 }, { zone: 'sala', axis: 'x', at: -.7, c: -6.5, n: 1 },
    { zone: 'trastero', axis: 'x', at: 6, c: -6.5, n: 1 }, { zone: 'trastero', axis: 'z', at: -3.2, c: 10, n: -1 }, { zone: 'trastero', axis: 'z', at: 1.6, c: 10, n: -1 },
    { zone: 'altos', axis: 'z', at: 2.6, c: -10, n: 1, y: 3.6, ramp: 'escombro' }, { zone: 'altos', axis: 'z', at: -3.2, c: 10, n: -1, y: 3.6, ramp: 'andamio' }, { zone: 'altos', axis: 'x', at: -2.4, c: 6.5, n: -1, y: 3.6, ramp: 'carreta' },
  ],
  // losas: piso alto con hueco derrumbado y los dos vanos de escalera
  slabs: [{ x0: -10, x1: 10, z0: -6.5, z1: 6.5, y0: 3.3, y1: 3.6, holes: [{ x0: -7.3, x1: -3, z0: -6.3, z1: -4.75 }, { x0: 3, x1: 7.3, z0: 4.75, z1: 6.3 }, { x0: -6.6, x1: -3.4, z0: -1.7, z1: 1.9, broken: 1 }] }],
  stairs: [
    { x: -8.6, z: -5.55, w: 1.4, dir: [1, 0], run: 5.6, rise: 3.6, n: 12 }, { x: 8.6, z: 5.55, w: 1.4, dir: [-1, 0], run: 5.6, rise: 3.6, n: 12 },
  ],
  props: [
    { k: 'mostrador', x: -8.1, z: 4.3, w: 2.6, d: .75, h: 1.15 }, { k: 'caja', x: 1.25, z: -5.7, w: .9, d: .85, h: 1.35 }, { k: 'escritorio', x: .9, z: 5.5, w: 1.7, d: .8, h: .8 }, { k: 'fogata', x: -9.1, z: -2.6, w: .7, d: .7, h: .95 },
    { k: 'estante', x: 1.45, z: -2.6, w: .5, d: 1.5, h: 2 }, { k: 'columna', x: -4, z: 4.2, w: .5, d: .5, h: 3.3 }, { k: 'columna', x: -4, z: -3.6, w: .5, d: .5, h: 3.3 },
    { k: 'cajas', x: 9, z: -5.6, w: 1.3, d: 1.2, h: 1.3 }, { k: 'costales', x: 3.1, z: -5.7, w: 1.5, d: 1, h: 1 }, { k: 'fogata', x: 9.2, z: 3.7, w: .7, d: .7, h: .95 }, { k: 'columna', x: 6, z: 0, w: .5, d: .5, h: 3.3 },
    { k: 'cama', x: -8.9, z: -1.5, w: 1, d: 2, h: .7, y: 3.6 }, { k: 'ropero', x: 1.4, z: -5.5, w: 1.1, d: .8, h: 2, y: 3.6 }, { k: 'mesa', x: 7.6, z: 1.5, w: 1.5, d: .9, h: .8, y: 3.6 }, { k: 'cajas', x: -9.1, z: 5.6, w: 1.2, d: 1.2, h: 1.2, y: 3.6 }, { k: 'fogata', x: 3.1, z: 3.4, w: .7, d: .7, h: .95, y: 3.6 },
  ],
  drums: [{ x: -9.2, z: 6 - 3.4 }, { x: .9, z: 3.9 }, { x: 9.2, z: -1 }, { x: 8.9, z: -5.4, y: 3.6 }],
  perks: [], trapiche: null, traps: [], valves: [],
  misterio: [{ x: 2.65, z: -2.4, face: Math.PI / 2, zone: 'trastero' }, { x: 2.65, z: -4, y: 3.6, face: Math.PI / 2, zone: 'altos' }],
  guns: [
    { id: 'rifleB', x: -5.2, z: 6.26, face: Math.PI, zone: 'sala' }, { id: 'sniperC', x: 1.76, z: 3.2 - 6.9, face: -Math.PI / 2, zone: 'sala', skip: 1 }, { id: 'rifleA', x: -9.76, z: -.95 + 3.6, face: Math.PI / 2, zone: 'sala' },
    { id: 'smgB', x: 2.24, z: 4, face: Math.PI / 2, zone: 'trastero' }, { id: 'shotgunB', x: 8, z: -6.26, face: 0, zone: 'trastero' }, { id: 'sawnoff', x: 1.76, z: -3.4, y: 3.6, face: -Math.PI / 2, zone: 'altos' }, { id: 'lmgC', x: 6.4, z: -6.26, y: 3.6, face: 0, zone: 'altos' }, { id: 'ak74', x: -7.2, z: 6.26, y: 3.6, face: Math.PI, zone: 'altos' },
  ].filter(g => !g.skip),
};
