// Geometría lógica de un mapa: todo son cajas {x0,x1,y0,y1,z0,z1}. La usan el juego, las pruebas y el constructor de escenarios.
export const DOOR_W = 2.6, DOOR_H = 2.8, WIN_W = 1.7, SILL = .95, WIN_H = 2.45, STEP = .5, TALL = 1.75;
export const box = (x, z, w, d, h, y = 0, o = {}) => ({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: y, y1: y + h, ...o });
const line = (wl, a, b, y0, y1, T, o = {}) => wl.axis === 'x' ? { x0: a, x1: b, z0: wl.c - T / 2, z1: wl.c + T / 2, y0, y1, ...o } : { x0: wl.c - T / 2, x1: wl.c + T / 2, z0: a, z1: b, y0, y1, ...o };
export const wallH = (m, w) => w.h ?? m.H;
// Perfil roto de los muros en ruinas: alto en cada punto, en hiladas de ladrillo. Alrededor de las ventanas queda entero.
const h1 = n => { n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); n = Math.imul(n ^ n >>> 12, 0x297a2d39); return ((n ^ n >>> 15) >>> 0) / 4294967296; }, vn = x => { const i = Math.floor(x), f = x - i; return h1(i) * (1 - f) + h1(i + 1) * f; };
export function ruin(m, wl, s) { const k = Math.round(wl.c * 7) + (wl.axis === 'x' ? 100 : 300), H = wallH(m, wl); let t = 1.15 + (H - 1.1) * Math.min(1, Math.max(0, vn(s * .42 + k) * 1.7 - .25)) + (vn(s * 2.3 + k * 3) - .5) * .5; for (const w of m.windows) if (w.axis === wl.axis && w.c === wl.c && (w.y || 0) === (wl.y || 0)) { const d = Math.abs(s - w.at); if (d < 2) t = Math.max(t, 2.85 - Math.max(0, d - 1.15) * 1.6); } return Math.round(Math.min(H, Math.max(1.1, t)) / .075) * .075; }
export function windows(m) {
  return m.windows.map((w, i) => { const y = w.y || 0, p = (d, h = y) => w.axis === 'x' ? { x: w.at, y: h, z: w.c + w.n * d } : { x: w.c + w.n * d, y: h, z: w.at }; return { ...w, y, id: i, mid: p(0), inside: p(1), outside: p(-.95), spawn: p(w.ramp ? -8.5 : -7.5, 0) }; });
}
export const doorBox = (m, d) => d.box ? { ...d.box, door: d.id } : line(d, d.at - DOOR_W / 2, d.at + DOOR_W / 2, 0, DOOR_H, m.T, { door: d.id });
export const doorPos = d => d.pos || (d.axis === 'x' ? { x: d.at, z: d.c } : { x: d.c, z: d.at });
export function openings(m, wl) {
  const y = wl.y || 0, on = o => o.axis === wl.axis && o.c === wl.c && o.at > wl.a && o.at < wl.b && (o.y || 0) === y;
  return [...m.doors.filter(on).map(d => ({ d, a: d.at - DOOR_W / 2, b: d.at + DOOR_W / 2 })), ...m.windows.filter(on).map(w => ({ w, a: w.at - WIN_W / 2, b: w.at + WIN_W / 2 }))].sort((p, q) => p.a - q.a);
}
export function wallPieces(m) {
  const out = [], T = m.T; for (const wl of m.walls) { const y = wl.y || 0, H = wallH(m, wl), e = wl.axis === 'x' ? T / 2 : 0; let p = wl.a - e; if (wl.ruin) { const op = openings(m, wl), cut = new Set([wl.a - e, wl.b + e]); for (const o of op) { cut.add(o.a); cut.add(o.b); } for (let s = Math.ceil(wl.a); s < wl.b; s++) if (!op.some(o => s > o.a - .3 && s < o.b + .3)) cut.add(s); const c = [...cut].sort((a, b) => a - b); for (let i = 0; i < c.length - 1; i++) { const a = c[i], b = c[i + 1], o = op.find(o => (a + b) / 2 > o.a && (a + b) / 2 < o.b); let t = 9; for (let s = a + .125; s < b; s += .25) t = Math.min(t, ruin(m, wl, s)); if (o) { out.push(line(wl, a, b, y, y + SILL, T)); out.push(line(wl, a, b, y + WIN_H, y + t, T)); } else out.push(line(wl, a, b, y, y + t, T)); } continue; } for (const o of openings(m, wl)) { out.push(line(wl, p, o.a, y, y + H, T)); if (o.d) out.push(line(wl, o.a, o.b, y + DOOR_H, y + H, T)); else { out.push(line(wl, o.a, o.b, y, y + SILL, T)); out.push(line(wl, o.a, o.b, y + WIN_H, y + H, T)); } p = o.b; } out.push(line(wl, p, wl.b + e, y, y + H, T)); } return out;
}
// Resta huecos rectangulares a una losa
export function slabPieces(s) {
  let r = [{ x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1 }]; for (const h of s.holes || []) r = r.flatMap(q => { if (h.x0 >= q.x1 || h.x1 <= q.x0 || h.z0 >= q.z1 || h.z1 <= q.z0) return [q]; const o = [], x0 = Math.max(q.x0, h.x0), x1 = Math.min(q.x1, h.x1); if (q.x0 < x0) o.push({ ...q, x1: x0 }); if (q.x1 > x1) o.push({ ...q, x0: x1 }); if (q.z0 < h.z0) o.push({ x0, x1, z0: q.z0, z1: h.z0 }); if (q.z1 > h.z1) o.push({ x0, x1, z0: h.z1, z1: q.z1 }); return o; });
  return r.map(q => ({ ...q, y0: s.y0, y1: s.y1, floor: 1 }));
}
export function steps(s) { const o = [], [dx, dz] = s.dir, d = s.run / s.n, r = s.rise / s.n; for (let i = 0; i < s.n; i++) { const a = i * d, b = a + d; o.push(dx ? { x0: Math.min(s.x + dx * a, s.x + dx * b), x1: Math.max(s.x + dx * a, s.x + dx * b), z0: s.z - s.w / 2, z1: s.z + s.w / 2, y0: s.grate ? Math.max(0, r * (i + 1) - .5) : 0, y1: r * (i + 1), floor: 1, step: 1 } : { x0: s.x - s.w / 2, x1: s.x + s.w / 2, z0: Math.min(s.z + dz * a, s.z + dz * b), z1: Math.max(s.z + dz * a, s.z + dz * b), y0: s.grate ? Math.max(0, r * (i + 1) - .5) : 0, y1: r * (i + 1), floor: 1, step: 1 }); } return o; }
export function colliders(m) {
  const c = [...wallPieces(m), ...m.slabs.flatMap(slabPieces), ...m.stairs.flatMap(steps)];
  for (const [x0, z0, x1, z1, y = 3.2] of m.rails || []) c.push({ x0: Math.min(x0, x1) - .04, x1: Math.max(x0, x1) + .04, z0: Math.min(z0, z1) - .04, z1: Math.max(z0, z1) + .04, y0: y, y1: y + 1.05, thin: 1 });
  for (const p of m.props) c.push(box(p.x, p.z, p.w, p.d, p.h, p.y || 0, { prop: p.k })); if (m.trapiche) { const t = m.trapiche; c.push(box(t.x, t.z, t.w, t.d, t.h)); }
  for (const p of m.perks) c.push(box(p.x, p.z, 1, 1, 2)); for (const t of m.misterio) { const s = Math.abs(Math.sin(t.face)) > .5; c.push(box(t.x, t.z, s ? .64 : 1.96, s ? 1.96 : .64, .6, t.y || 0, { prop: 'misterio' })); } return c;
}
export const zoneAt = (m, x, z, y = 0) => { for (const k in m.zones) { const a = m.zones[k]; if (x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1 && y >= (a.y0 ?? -1) && y <= (a.y1 ?? 99)) return k; } };
// De qué es el piso en un punto, para el sonido de los pasos y el polvo de la barrida
export function superficie(m, x, z, y) { const casa = m.id === 'casa', k = zoneAt(m, x, z, y); if (!k) return 'pasto'; if (casa) return y > .25 ? 'madera' : 'concreto'; if (y > .25) return 'metal'; return k === 'patio' || k === 'canaveral' ? 'tierra' : 'concreto'; }
