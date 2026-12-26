// Turnos, bajas y premios. Los usan la partida de un jugador (src/game.js) y el servidor (server/match.js).
import * as X from '../src/rules.js';
const { RULES } = X;
export class Rounds {
  // Cayó un zombie: se le cuenta y se le paga a quien lo tumbó, y a veces suelta un premio
  onKill(z, head, kind, quien = this) {
    if (this.red || (this.state && this.state !== 'play')) return;
    quien.kills++; if (head) quien.heads++;
    if (kind !== 'boom' && kind !== 'rayo') this.reward(quien, z.brute ? 500 : kind === 'melee' ? RULES.points.melee : kind === 'blast' ? RULES.points.blast : head ? RULES.points.head : RULES.points.body);
    const in_ = z.d === undefined || !z.fuera && this.zonaDe(z.x, z.z, z.y);
    if (z.brute) this.tienda.premio('ammo', z.x, z.y, z.z); else if (kind !== 'boom' && this.dropsLeft > 0 && in_ && Math.random() < .035) { this.dropsLeft--; const k = Object.keys(X.DROPS); this.tienda.premio(k[Math.random() * k.length | 0], z.x, z.y, z.z); }
  }
  // ---------- rondas ----------
  rounds(dt) {
    const S = this.sound; if (this.phase === 'break') {
      // La música entra un segundo antes: su golpe cae justo cuando aparece el número
      this.phaseT -= dt; if (!this.aviso && this.phaseT <= 1) { this.aviso = true; S.calla(this.musT, .4); this.musT = S.play('turnoIni', null, { mus: 1 }); } if (this.phaseT > 0) return; this.aviso = false; this.round++; this.phase = 'fight'; this.toSpawn = X.roundCount(this.round); this.brutes = X.bruteCount(this.round); this.spT = 2.2; this.dropsLeft = 4; for (const q of this.equipo()) { q.plankPay = 0; if (this.round > 1) q.nadeN = Math.min(4, q.nadeN + 2); }
      this.hud.round(this.round, this.brutes > 0); if (this.brutes) this.luego(3.4, () => S.play('jefeLlega')); return;
    }
    if ((this.spT -= dt) <= 0 && this.horde.alive < RULES.maxAlive && this.stun <= 0 && !this.vacio) { if (this.brutes > 0 && this.toSpawn < X.roundCount(this.round) * .7) { if (this.horde.spawn(this.pickWindow(), this.round, true)) { this.brutes--; this.hud.toast('El Capataz viene por ti', 4); this.tiembla(.4); } } else if (this.toSpawn > 0 && this.horde.spawn(this.pickWindow(), this.round)) this.toSpawn--; this.spT = X.spawnGap(this.round) * (.7 + Math.random() * .6); }
    if (!this.toSpawn && !this.brutes && !this.horde.alive) { this.phase = 'break'; this.phaseT = RULES.breakTime; S.calla(this.musT, .4); this.musT = S.play('turnoFin', null, { mus: 1 }); this.hud.cleared(); }
  }
  pickWindow() { const a = this.world.windows.filter(w => this.open.has(w.zone)).map(w => ({ w, d: this.nav.distAt(w.inside.x, w.inside.z, w.y) })).map(o => ({ ...o, k: 1 / (6 + Math.max(0, o.d < 0 ? 60 : o.d)) ** 1.7 })); let s = a.reduce((q, o) => q + o.k, 0) * Math.random(); for (const o of a) if ((s -= o.k) <= 0) return o.w; return a[0]?.w; }
}
