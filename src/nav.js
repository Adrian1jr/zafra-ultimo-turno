// Campo de flujo: un solo BFS desde el jugador sirve a todos los zombies.
const C = 0.4, X0 = -28.4, Z0 = -20.4, NX = 137, NZ = 87, R = 0.34;
const N8 = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
export class Nav {
  constructor() { this.block = new Uint8Array(NX * NZ); this.dist = new Int32Array(NX * NZ).fill(-1); this.q = new Int32Array(NX * NZ); }
  build(cols) {
    this.block.fill(0);
    for (const c of cols) {
      if (c.nav === false) continue;
      const i0 = Math.max(0, Math.ceil((c.x0 - R - X0) / C - .5)), i1 = Math.min(NX - 1, Math.floor((c.x1 + R - X0) / C - .5));
      const j0 = Math.max(0, Math.ceil((c.z0 - R - Z0) / C - .5)), j1 = Math.min(NZ - 1, Math.floor((c.z1 + R - Z0) / C - .5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.block[j * NX + i] = 1;
    }
  }
  cell(x, z) { const i = Math.floor((x - X0) / C), j = Math.floor((z - Z0) / C); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i; }
  near(x, z, ok) {
    const i = Math.floor((x - X0) / C), j = Math.floor((z - Z0) / C); let best = -1, bd = 1e9;
    for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) {
      const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= NX || v >= NZ) continue;
      const k = v * NX + u, d = a * a + b * b; if (d < bd && ok(k)) { bd = d; best = k; }
    }
    return best;
  }
  flow(x, z) {
    const { dist, q, block } = this; const s = this.near(x, z, k => !block[k]); if (s < 0) return;
    dist.fill(-1); dist[s] = 0; q[0] = s; let h = 0, t = 1;
    while (h < t) { const k = q[h++], i = k % NX, d = dist[k] + 1;
      if (i + 1 < NX && !block[k + 1] && dist[k + 1] < 0) { dist[k + 1] = d; q[t++] = k + 1; }
      if (i > 0 && !block[k - 1] && dist[k - 1] < 0) { dist[k - 1] = d; q[t++] = k - 1; }
      if (k + NX < NX * NZ && !block[k + NX] && dist[k + NX] < 0) { dist[k + NX] = d; q[t++] = k + NX; }
      if (k >= NX && !block[k - NX] && dist[k - NX] < 0) { dist[k - NX] = d; q[t++] = k - NX; }
    }
  }
  distAt(x, z) { const k = this.near(x, z, k => this.dist[k] >= 0); return k < 0 ? -1 : this.dist[k] * C; }
  // Escribe en out la dirección hacia el jugador; false si no hay camino
  dir(x, z, out) {
    const { dist, block } = this; let k = this.cell(x, z);
    if (k < 0 || dist[k] < 0) { k = this.near(x, z, n => dist[n] >= 0); if (k < 0) return false; return this.to(x, z, k, out); }
    let cur = k;
    for (let s = 0; s < 3; s++) { // mira tres celdas adelante para suavizar el giro
      const i = cur % NX, j = (cur / NX) | 0; let best = cur, bd = dist[cur];
      for (const [a, b] of N8) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= NX || v >= NZ) continue; const n = v * NX + u;
        if (dist[n] < 0 || (a && b && (block[j * NX + u] || block[v * NX + i]))) continue;
        if (dist[n] < bd) { bd = dist[n]; best = n; } }
      if (best === cur) break; if (s && !this.los(x, z, X0 + (best % NX + .5) * C, Z0 + (((best / NX) | 0) + .5) * C)) break; cur = best;
    }
    return this.to(x, z, cur, out);
  }
  to(x, z, k, out) { const dx = X0 + (k % NX + .5) * C - x, dz = Z0 + (((k / NX) | 0) + .5) * C - z, l = Math.hypot(dx, dz) || 1; out.x = dx / l; out.z = dz / l; return true; }
  los(x0, z0, x1, z1) {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (C * .5));
    for (let s = 1; s < n; s++) { const k = this.cell(x0 + (x1 - x0) * s / n, z0 + (z1 - z0) * s / n); if (k < 0 || this.block[k]) return false; }
    return true;
  }
}
// Círculo contra cajas: empuja fuera. p = {x,z}
export function pushOut(p, r, cols) {
  for (let it = 0; it < 2; it++) for (const c of cols) {
    if (c.nav === false) continue;
    const qx = Math.max(c.x0, Math.min(p.x, c.x1)), qz = Math.max(c.z0, Math.min(p.z, c.z1)), dx = p.x - qx, dz = p.z - qz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
    else { const e = [[c.x0 - r - p.x, 0], [c.x1 + r - p.x, 0], [0, c.z0 - r - p.z], [0, c.z1 + r - p.z]].sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]))[0]; p.x += e[0]; p.z += e[1]; }
  }
}
export function rayBoxes(o, d, max, cols) {
  let best = max;
  for (const c of cols) {
    let t0 = 0, t1 = best;
    for (const [a, lo, hi] of [['x', c.x0, c.x1], ['y', c.y0, c.y1], ['z', c.z0, c.z1]]) {
      if (Math.abs(d[a]) < 1e-9) { if (o[a] < lo || o[a] > hi) { t0 = 1; t1 = 0; break; } continue; }
      let u = (lo - o[a]) / d[a], v = (hi - o[a]) / d[a]; if (u > v) [u, v] = [v, u];
      t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) break;
    }
    if (t0 <= t1 && t0 > 0) best = t0;
  }
  return best;
}
