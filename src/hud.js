import { PERKS, DROPS } from './rules.js';
import { ZONES, zoneAt } from './layout.js';
const $ = id => document.getElementById(id);
const KEY = 'zafra.record';
export const record = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
export class Hud {
  constructor() { this.c = {}; }
  set(id, v) { if (this.c[id] !== v) { this.c[id] = v; $(id).textContent = v; } }
  cls(id, k, on) { const q = id + k; if (this.c[q] !== on) { this.c[q] = on; $(id).classList.toggle(k, on); } }
  reset(g) { this.c = {}; $('pops').innerHTML = $('banner').innerHTML = $('fxs').innerHTML = ''; this.perks(g); this.toastT = 0; $('round').textContent = '–'; $('hurt').style.opacity = 0; }
  pop(t, neg) { const e = document.createElement('i'); e.textContent = t; if (neg) e.className = 'neg'; e.style.setProperty('--x', (Math.random() * 90 | 0) + 'px'); e.style.setProperty('--y', (Math.random() * 44 | 0) + 'px'); const p = $('pops'); p.append(e); while (p.children.length > 8) p.firstChild.remove(); setTimeout(() => e.remove(), 900); }
  toast(t, s = 2.2) { $('toast').textContent = t; $('toast').classList.add('on'); this.toastT = s; }
  banner(t, c) { const e = document.createElement('b'); e.textContent = t; e.style.color = c; $('banner').replaceChildren(e); setTimeout(() => e.remove(), 2600); }
  round(n, brute) { const r = $('round'); r.textContent = n; r.classList.remove('stamp'); void r.offsetWidth; r.classList.add('stamp'); this.banner(brute ? `Turno ${n}: llega el Capataz` : `Turno ${n}`, '#e2492f'); }
  cleared() { this.banner('Turno terminado', '#f0e2bd'); }
  hit(kill, head) { const h = $('hit'); h.className = ''; void h.offsetWidth; h.className = kill ? 'kill' : head ? 'on head' : 'on'; }
  hurt(a) { if (a !== null) { const d = $('dir'); d.style.setProperty('--a', (Math.PI - a) + 'rad'); d.classList.remove('on'); void d.offsetWidth; d.classList.add('on'); } }
  white() { const w = $('white'); w.classList.remove('on'); void w.offsetWidth; w.classList.add('on'); }
  perks(g) { $('perks').replaceChildren(...[...g.perks].map(k => { const e = document.createElement('span'); e.style.setProperty('--c', PERKS[k].color); e.textContent = PERKS[k].name.split(' ').map(w => w[0]).filter(c => c !== 'd').join(''); e.title = PERKS[k].name; return e; })); }
  update(g, dt) {
    const s = g.slot, w = g.st, p = g.player; this.set('money', '$' + g.money.toLocaleString('es-MX')); this.set('gun', w.name); this.set('mag', String(s.mag)); this.set('res', String(s.res)); this.cls('ammo', 'low', s.mag <= w.mag * .25); this.cls('ammo', 'up', s.up); this.set('nades', '▮'.repeat(g.nadeN));
    const h = 1 - Math.max(0, p.hp) / g.maxHp; $('hurt').style.opacity = Math.min(1, h * 1.15 + (p.hurtT < .3 ? .25 : 0)); $('stam').style.transform = `scaleX(${p.stam})`; $('stam').style.opacity = p.stam < .99 ? 1 : 0;
    const a = g.target, t = a ? a.text + '|' + (a.cost ?? '') + a.off + (g.money < a.cost) : ''; if (this.c.pr !== t) { this.c.pr = t; const q = $('prompt'); q.hidden = !a; if (a) { q.replaceChildren(); if (!a.off) { const k = document.createElement('kbd'); k.textContent = 'F'; q.append(k); } q.append(a.text); if (a.cost) { const c = document.createElement('em'); c.textContent = '$' + a.cost.toLocaleString('es-MX'); if (g.money < a.cost) c.className = 'no'; q.append(c); } } }
    if ((this.toastT -= dt) <= 0) this.cls2('toast'); const z = zoneAt(p.x, p.z); if (z && z !== g.zone) { g.zone = z; this.set('zone', ZONES[z].name); const e = $('zone'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
    const fx = ['insta', 'double'].filter(k => g.effect(k)).map(k => `${DROPS[k].name} ${Math.ceil(g.effects[k])}`).join('   '); this.set('fxs', fx); this.cls('scope', 'on', g.scoped); const gap = 7 + g.vm.ads * -4 + g.rec * 3 + g.moving * 4; const c = $('cross'); c.style.setProperty('--g', gap + 'px'); c.style.opacity = g.scoped || g.sprint || p.down ? 0 : 1; this.cls('cross', 'ads', g.vm.ads > .6);
  }
  cls2(id) { $(id).classList.remove('on'); }
  over(g) { const r = record(), best = !r || g.round > r.round || (g.round === r.round && g.kills > r.kills); if (best) try { localStorage.setItem(KEY, JSON.stringify({ round: g.round, kills: g.kills })); } catch {} setTimeout(() => { if (g.state !== 'over') return; document.exitPointerLock?.(); $('o-round').textContent = g.round; $('o-kills').textContent = g.kills; $('o-heads').textContent = g.heads; $('o-money').textContent = '$' + g.earned.toLocaleString('es-MX'); $('o-best').textContent = best ? 'Es tu mejor turno hasta ahora.' : `Tu récord: turno ${r.round}, ${r.kills} bajas.`; document.body.dataset.ui = 'over'; }, 3200); }
}
