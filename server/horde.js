import anims from '../public/z/anims.json' with { type: 'json' };
import { ZombieAI, TIPOS } from '../shared/zombie-ai.js';
import { capsula } from '../shared/hit.js';
import { sinCuerpo } from './shooter.js';

// El reloj de los clips, con el mismo trato que Rig (src/anim.js) pero sin huesos. Las poses las hace cada navegador
class Clip {
  constructor() { this.n = 0; this.over = null; }
  play(name, fade, rate = 1, t = 0) {
    if (this.name === name && anims.clips[name].loop) { this.rate = rate; return; }
    Object.assign(this, { name, rate, t });
  }
  upper(name, fade, rate = 1) { this.over = { n: ++this.n, name, t: 0, rate }; }
  dura(name) { const c = anims.clips[name]; return (c.n - 1.01) / anims.fps; }
  done() { return !anims.clips[this.name].loop && this.t >= this.dura(this.name); }
  tick(dt) {
    this.t += dt * this.rate;
    const o = this.over;
    if (o && (o.t += dt * o.rate) >= this.dura(o.name)) this.over = null;
  }
}

export class Horde extends ZombieAI {
  constructor(game) {
    super();
    this.G = game;
    this.alive = 0;
    this.list = [];
  }

  spawn(w, round, brute = false) {
    if (!w) return null;
    const z = this.nace(w, round, brute);
    z.netId = ++this.G.serial;
    z.c = { rig: new Clip(), ...sinCuerpo() };
    this.empieza(z);
    this.list.push(z);
    this.alive++;
    if (brute) this.G.sound.play('jefe', z);
    return z;
  }

  tick(dt) {
    this.queueWindows();
    for (const z of [...this.list]) {
      if (z.state === 'muere') continue;
      z.t += dt;
      z.cd -= dt;
      if (z.que > 0) this.quema(z, dt);
      if (z.state === 'muere') continue;
      this.piensa(z, dt);
      if (z.at) this.golpe(z, dt);
      z.c.rig.tick(z.elec ? dt * .1 : dt);
    }
    this.list = this.list.filter(z => z.state !== 'muere');
  }

  // Cabeza y torso en metros. Sólo para las míticas: los balazos llegan con el cuerpo que tocaron
  ray(o, d, max) {
    const hits = [];
    for (const z of this.list) {
      if (z.state === 'muere') continue;
      const h = z.gatea ? .5 : z.scale * (z.brute ? 2 : TIPOS[z.id].s[0]);
      const at = y => ({ x: z.x, y: z.y + y * h, z: z.z });
      const head = capsula(o, d, at(.9), at(1), .155);
      const body = capsula(o, d, at(.16), at(.74), z.brute ? .38 : .27);
      const t = Math.min(head, body);
      if (t > 0 && t < max) hits.push({ z, t, head: head <= body, part: head <= body ? 'cabeza' : 'torso', bone: 0 });
    }
    return hits.sort((a, b) => a.t - b.t);
  }

  // Cada navegador tumba el cuerpo con esto: cómo murió, de dónde vino el golpe y qué tan fuerte
  mata(z, o, dmg) {
    this.apaga(z);
    const n = v => v === undefined ? undefined : Math.round(v * 1000) / 1000;
    this.G.events.push({
      a: 'muere', z: z.netId, x: n(z.x), y: n(z.y), q: n(z.z), yaw: n(z.yaw), kind: o.kind, head: !!o.head, part: o.part, dx: n(o.dx), dz: n(o.dz), f: n(o.f),
      p: o.p && [n(o.p.x), n(o.p.y), n(o.p.z)], dmg: Math.round(Math.min(dmg, 9999)), up: !!o.quien?.slots[o.quien.cur]?.up,
    });
    this.G.onKill(z, !!o.head, o.kind, o.quien);
  }
}
