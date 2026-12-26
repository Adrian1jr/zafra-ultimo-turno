import { stats } from '../src/rules.js';
export const PROTOCOL = 'zafra-lan-v4';
export const MAX_PLAYERS = 4;
export const TICK_RATE = 60;
export const SNAPSHOT_RATE = 30;
export const held = ['jump', 'fire', 'interact'];
export const clamp = (v, max) => Number.isFinite(v) ? Math.max(-max, Math.min(v, max)) : 0;
// Órdenes del jugador, en el orden en que pasaron en su pantalla. El servidor las revisa y las repite:
// Cada una es [número, qué, ...datos]:
//   tiro arma perdigones, recarga, carga cartuchos, arma hueco, barre, tajo, mecha, lanza dirección
// Un perdigón es [dx, dy, dz, ...[zombie, parte, distancia]].
export const MAX_ORDERS = 24;

// Repite sobre el inventario del servidor lo que todavía no confirma, para que tu munición no brinque
export function replay(inv, orders) {
  for (const [, k, a] of orders) {
    const s = inv.slots[inv.cur];
    if (k === 'tiro' && s.id === a) s.mag = Math.max(0, s.mag - 1);
    else if (k === 'carga') {
      const n = Math.min(a, s.res, stats(s).mag - s.mag);
      s.mag += n;
      s.res -= n;
    }
    else if (k === 'arma' && inv.slots[a]) inv.cur = a;
    else if (k === 'mecha') inv.nadeN = Math.max(0, inv.nadeN - 1);
  }
  return inv;
}
