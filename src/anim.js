// Animación por captura de movimiento: clips compartidos entre todos los cuerpos (rotaciones en marcos comunes), con fundidos y capa de torso
import { Quaternion, Vector3 } from 'three';
const STRIDE = 91, UPPER = 14, q1 = new Quaternion(), q2 = new Quaternion(), hp = new Vector3();
export class Clips {
  constructor(meta, bin) { Object.assign(this, meta); this.d = new Int16Array(bin); }
  static async load(base) { const [m, b] = await Promise.all([fetch(base + '.json').then(r => r.json()), fetch(base + '.bin').then(r => r.arrayBuffer())]); return new Clips(m, b); }
  dur(n) { const c = this.clips[n]; return (c.loop ? c.n : c.n - 1) / this.fps; }
}
export class Rig {
  constructor(clips, bones, hipH) { this.c = clips; this.bones = bones; this.h = hipH; this.lay = []; this.over = null; this.q = new Float32Array(22 * 4); this.pos = new Vector3(); this.y0 = 0; }
  // capa principal: funde desde lo que hubiera
  play(name, fade = .22, rate = 1, t = 0) { const cur = this.lay[this.lay.length - 1]; if (cur?.name === name && this.c.clips[name].loop) { cur.rate = rate; return cur; } const l = { name, c: this.c.clips[name], t, rate, w: this.lay.length ? 0 : 1, fade: Math.max(fade, 1e-3) }; this.lay.push(l); if (this.lay.length > 3) this.lay.shift(); return l; }
  // capa superior: sólo torso y brazos (zarpazos al caminar)
  upper(name, fade = .12, rate = 1, t = 0) { this.over = { name, c: this.c.clips[name], t, rate, w: 0, fade, out: false }; return this.over; }
  get cur() { return this.lay[this.lay.length - 1]; }
  done(l = this.cur) { return !l.c.loop && l.t * this.c.fps >= l.c.n - 1.01; }
  sample(l, w, first, from, to) {
    const { d } = this.c, c = l.c, f = Math.max(0, l.t * this.c.fps), n = c.n; let a, b, k; if (c.loop) { const g = f % n; a = g | 0; b = (a + 1) % n; k = g - a; } else { const g = Math.min(f, n - 1); a = g | 0; b = Math.min(a + 1, n - 1); k = g - a; }
    const A = c.o + a * STRIDE, B = c.o + b * STRIDE, Q = this.q, S = 1 / 32767;
    for (let i = from; i < to; i++) { const o = i * 4, ax = d[A + o], ay = d[A + o + 1], az = d[A + o + 2], aw = d[A + o + 3], bx = d[B + o], by = d[B + o + 1], bz = d[B + o + 2], bw = d[B + o + 3], s = ax * bx + ay * by + az * bz + aw * bw < 0 ? -k : k, j = 1 - k; let x = (ax * j + bx * s) * S, y = (ay * j + by * s) * S, z = (az * j + bz * s) * S, u = (aw * j + bw * s) * S;
      if (first) { Q[o] = x; Q[o + 1] = y; Q[o + 2] = z; Q[o + 3] = u; } else { const e = Q[o] * x + Q[o + 1] * y + Q[o + 2] * z + Q[o + 3] * u < 0 ? -w : w, v = 1 - w; Q[o] = Q[o] * v + x * e; Q[o + 1] = Q[o + 1] * v + y * e; Q[o + 2] = Q[o + 2] * v + z * e; Q[o + 3] = Q[o + 3] * v + u * e; } }
    if (!from) { const R = 1 / 8192, p = A + 88, q = B + 88; hp.set((d[p] * (1 - k) + d[q] * k) * R, (d[p + 1] * (1 - k) + d[q + 1] * k) * R, (d[p + 2] * (1 - k) + d[q + 2] * k) * R); first ? this.pos.copy(hp) : this.pos.lerp(hp, w); }
  }
  update(dt) {
    const L = this.lay; for (const l of L) l.t += dt * l.rate; const top = L[L.length - 1]; if (top.w < 1) { top.w = Math.min(1, top.w + dt / top.fade); } if (top.w >= 1 && L.length > 1) L.splice(0, L.length - 1);
    L.forEach((l, i) => this.sample(l, i ? l.w * l.w * (3 - 2 * l.w) : 1, !i, 0, 22));
    const o = this.over; if (o) { o.t += dt * o.rate; const end = (o.c.n - 1) / this.c.fps - o.t; if (end < o.fade) o.out = true; o.w = Math.max(0, Math.min(1, o.w + (o.out ? -1 : 1) * dt / o.fade)); if (o.out && o.w <= 0) this.over = null; else this.sample(o, o.w, false, 1, UPPER); }
    const Q = this.q, B = this.bones; for (let i = 0; i < 22; i++) B[i].quaternion.set(Q[i * 4], Q[i * 4 + 1], Q[i * 4 + 2], Q[i * 4 + 3]).normalize(); B[0].position.set(this.pos.x * this.h, this.pos.y * this.h + this.y0, this.pos.z * this.h);
  }
  // giros extra en el marco propio del hueso: x = cabeceo, y = giro, z = ladeo
  add(i, x, y, z) { const a = Math.hypot(x, y, z); if (a < 1e-4) return; q1.set(x / a * Math.sin(a / 2), y / a * Math.sin(a / 2), z / a * Math.sin(a / 2), Math.cos(a / 2)); this.bones[i].quaternion.multiply(q1); }
}
