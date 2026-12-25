// Choques y navegación en varias alturas. Un campo de distancias desde el jugador guía a toda la horda.
import { STEP, TALL } from './level.js';
// Índice espacial de cajas
export class Boxes {
  constructor(list, C = 3) { this.C = C; this.list = list; this.map = new Map(); this.big = []; for (const b of list) { const a = Math.floor(b.x0 / C - .2), e = Math.floor(b.x1 / C + .2), c = Math.floor(b.z0 / C - .2), d = Math.floor(b.z1 / C + .2); for (let i = a; i <= e; i++) for (let j = c; j <= d; j++) { const k = i * 1000 + j; let l = this.map.get(k); if (!l) this.map.set(k, l = []); l.push(b); } } }
  near(x, z) { return this.map.get(Math.floor(x / this.C) * 1000 + Math.floor(z / this.C)) || NONE; }
}
const NONE = [], SAL = {};
// Suelo bajo los pies: la tapa más alta a la que se puede subir de un paso
export function floorAt(x, z, y, B, r = .18) { let h = 0; for (const b of B.near(x, z)) if (b.floor && b.y1 <= y + STEP && b.y1 > h && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) h = b.y1; return h; }
// jug: el jugador no puede treparse a muebles, antepechos ni barandales aunque salte
export function pushOut(p, radio, B, jug) {
  const y = p.y || 0; for (let k = 0; k < 2; k++) for (const b of B.near(p.x, p.z)) {
    if (b.y0 >= y + TALL || (b.y1 <= y + STEP && (!jug || b.floor || b.y0 <= y - .8))) continue; const r = b.step ? Math.min(radio, .3) : radio, nx = Math.max(b.x0, Math.min(p.x, b.x1)), nz = Math.max(b.z0, Math.min(p.z, b.z1)), dx = p.x - nx, dz = p.z - nz, d = dx * dx + dz * dz; if (d >= r * r) continue;
    if (d > 1e-9) { const l = Math.sqrt(d); p.x = nx + dx / l * r; p.z = nz + dz / l * r; } else { const e = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], i = e.indexOf(Math.min(...e)); if (i === 0) p.x = b.x0 - r; else if (i === 1) p.x = b.x1 + r; else if (i === 2) p.z = b.z0 - r; else p.z = b.z1 + r; }
  } return p;
}
// Rayo contra cajas: distancia y, si se pide, la caja y la normal
export function rayBoxes(o, d, max, list, out) {
  let best = max; for (const b of list) { if (b.thin) continue; let t0 = 0, t1 = best, ax = -1, sg = 0; const I = (p, q, lo, hi, a) => { if (Math.abs(q) < 1e-9) return p >= lo && p <= hi; let m = (lo - p) / q, n = (hi - p) / q, s = -1; if (m > n) { const t = m; m = n; n = t; s = 1; } if (m > t0) { t0 = m; ax = a; sg = s; } if (n < t1) t1 = n; return t0 <= t1; };
    if (I(o.x, d.x, b.x0, b.x1, 0) && I(o.z, d.z, b.z0, b.z1, 2) && I(o.y, d.y, b.y0, b.y1, 1) && t0 < best && t0 > 0) { best = t0; if (out) { out.b = b; out.ax = ax; out.s = sg; } } }
  if (d.y < -1e-6) { const t = -o.y / d.y; if (t > 0 && t < best) { best = t; if (out) { out.b = null; out.ax = 1; out.s = 1; } } } return best;
}
export class Nav {
  constructor(level) { const a = Object.values(level.zones); this.C = .4; this.zones = a; this.x0 = Math.min(...a.map(z => z.x0)) - .4; this.z0 = Math.min(...a.map(z => z.z0)) - .4; this.w = Math.ceil((Math.max(...a.map(z => z.x1)) + .4 - this.x0) / this.C); this.h = Math.ceil((Math.max(...a.map(z => z.z1)) + .4 - this.z0) / this.C); this.R = .33; }
  build(list) {
    const { C, w, h, x0, z0, R } = this, B = new Boxes(list), nodes = [], cell = Array.from({ length: w * h }, () => null), in_ = (x, z, y) => this.zones.some(a => x > a.x0 && x < a.x1 && z > a.z0 && z < a.z1 && y >= (a.y0 ?? -1) - .5 && y <= (a.y1 ?? 99));
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = x0 + (i + .5) * C, z = z0 + (j + .5) * C, near = B.near(x, z), ys = [0]; for (const b of near) if (b.floor && x > b.x0 - .011 && x < b.x1 + .011 && z > b.z0 - .011 && z < b.z1 + .011) ys.push(Math.round(b.y1 * 1e3) / 1e3);
      for (const y of [...new Set(ys)]) { if (!in_(x, z, y)) continue; if (near.some(b => b.y1 > y + STEP && b.y0 < y + TALL && x > b.x0 - (b.step ? .05 : R) && x < b.x1 + (b.step ? .05 : R) && z > b.z0 - (b.step ? .05 : R) && z < b.z1 + (b.step ? .05 : R))) continue; if (ys.some(q => q > y + .02 && q <= y + STEP)) continue; const n = { i, j, x, z, y, e: [], k: nodes.length }; nodes.push(n); (cell[j * w + i] ||= []).push(n); } }
    const at = (i, j) => i < 0 || j < 0 || i >= w || j >= h ? null : cell[j * w + i]; for (const n of nodes) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const t = at(n.i + di, n.j + dj); if (!t) continue; const m = t.find(q => Math.abs(q.y - n.y) <= STEP); if (m) { if (di && dj && !(at(n.i + di, n.j)?.some(q => Math.abs(q.y - n.y) < .4) && at(n.i, n.j + dj)?.some(q => Math.abs(q.y - n.y) < .4))) continue; n.e.push(m, di && dj ? 1.414 : 1); } }
    // caídas: del borde de un piso alto al hueco de abajo (sólo de ida)
    this.falls = 0; for (const n of nodes) if (n.y > 2.5) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = at(n.i + di, n.j + dj); if (a?.some(q => Math.abs(q.y - n.y) < .62)) continue; for (let s = 2; s <= 3; s++) { const b = at(n.i + di * s, n.j + dj * s); if (b?.some(q => q.y > n.y - 1)) break; const lo = b?.find(q => q.y < .1); if (lo && !B.near(lo.x, lo.z).some(q => q.y1 > n.y + STEP && q.y0 < n.y + TALL && lo.x > q.x0 - R && lo.x < q.x1 + R && lo.z > q.z0 - R && lo.z < q.z1 + R) && !this.wallBetween(B, n, lo)) { (lo.f ||= []).push(n, 6); this.falls++; break; } } }
    this.nodes = nodes; this.cell = cell; this.d = new Float32Array(nodes.length).fill(-1); this.B = B; this.heap = []; return this;
  }
  wallBetween(B, a, b) { for (let k = .15; k < 1; k += .15) { const x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k; if (B.near(x, z).some(q => q.y1 > a.y + .9 && q.y0 < a.y + .8 && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1)) return true; } return false; }
  nodeAt(x, z, y = 0, reach = 2) {
    const i = Math.floor((x - this.x0) / this.C), j = Math.floor((z - this.z0) / this.C); let best = null, bd = 1e9; for (let r = 0; r <= reach; r++) { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r || i + a < 0 || j + b < 0 || i + a >= this.w || j + b >= this.h) continue; for (const n of this.cell[(j + b) * this.w + i + a] || NONE) { const d = Math.hypot(n.x - x, n.z - z) + Math.abs(n.y - y) * 2.2; if (d < bd && Math.abs(n.y - y) < 1.3) { bd = d; best = n; } } } if (best) return best; } return best;
  }
  flow(x, z, y = 0) {
    const D = this.d.fill(-1), s = this.nodeAt(x, z, y, 3); if (!s) return; this.goal = s; // Dijkstra con cubetas
    const Q = [[s]]; D[s.k] = 0; for (let b = 0; b < Q.length; b++) { const q = Q[b]; if (!q) continue; for (let i = 0; i < q.length; i++) { const n = q[i], dn = D[n.k]; if (Math.floor(dn * 2) !== b) continue; for (const E of [n.e, n.f]) if (E) for (let e = 0; e < E.length; e += 2) { const m = E[e], v = dn + E[e + 1]; if (D[m.k] < 0 || v < D[m.k] - 1e-4) { D[m.k] = v; const c = Math.floor(v * 2); (Q[c] ||= []).push(m); } } } }
  }
  distAt(x, z, y = 0) { const n = this.nodeAt(x, z, y); return n ? this.d[n.k] * (this.d[n.k] < 0 ? 1 : this.C) : -1; }
  // hacia dónde avanzar desde un punto: vecino con menor distancia
  dir(x, z, y, out) {
    const n = this.nodeAt(x, z, y); if (!n || this.d[n.k] < 0) return null; let b = n, bd = this.d[n.k]; for (let e = 0; e < n.e.length; e += 2) { const m = n.e[e], v = this.d[m.k]; if (v >= 0 && v < bd) { bd = v; b = m; } }
    if (b === n) { // borde con caída
      for (const [di, dj] of [[2, 0], [-2, 0], [0, 2], [0, -2], [3, 0], [-3, 0], [0, 3], [0, -3]]) for (const m of this.cell[(n.j + dj) * this.w + n.i + di] || NONE) if (m.f?.includes(n) && this.d[m.k] >= 0 && this.d[m.k] < bd) { bd = this.d[m.k]; b = m; } }
    if (b === n) return null; out.x = b.x - x; out.z = b.z - z; out.y = b.y; out.bx = b.x; out.bz = b.z; out.fall = b.y < n.y - 1; const l = Math.hypot(out.x, out.z) || 1; out.x /= l; out.z /= l; return out;
  }
  // guía a un zombie: sigue el campo y, si decide dejarse caer por un hueco, va derecho a ese punto sin cambiar de idea
  sigue(z, dt) {
    const c = z.cae; if (c) { if ((z.y || 0) > c.y + 1 && (c.t -= dt) > 0) { const dx = c.x - z.x, dz = c.z - z.z, l = Math.hypot(dx, dz) || 1, k = Math.min(1, l * 3) / l; z.ax = dx * k; z.az = dz * k; return true; } z.cae = null; }
    const o = this.dir(z.x, z.z, z.y || 0, SAL); if (!o) return false; z.ax = o.x; z.az = o.z; if (o.fall) z.cae = { x: o.bx, y: o.y, z: o.bz, t: 3 }; return true;
  }
  // línea libre a la misma altura
  los(ax, az, bx, bz, y = 0, r = .3) { const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / .3); for (let i = 1; i < n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; let fl = y < .1; for (const b of this.B.near(x, z)) { if (b.floor && Math.abs(b.y1 - y) < .3 && x > b.x0 - .05 && x < b.x1 + .05 && z > b.z0 - .05 && z < b.z1 + .05) fl = true; if (b.y1 > y + STEP && b.y0 < y + TALL && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return false; } if (!fl) return false; } return true; }
}
