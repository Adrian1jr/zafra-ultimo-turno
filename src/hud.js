import { PERKS, DROPS, stats } from './rules.js'; import { MODELOS, SONIDOS } from './creditos.js'; import { ENERGIA } from './mecanismos.js'; import { t as tr } from './i18n.js';
const $ = id => document.getElementById(id), KEY = 'zafra.record', mx = n => n.toLocaleString('es-MX');
// Récord por mapa. El formato viejo {round, kills} era del ingenio
export const records = () => { try { const r = JSON.parse(localStorage.getItem(KEY)) || {}; return 'round' in r ? { ingenio: r } : r; } catch { return {}; } };
export class Hud {
  constructor() { this.c = {}; }
  set(id, v) { if (this.c[id] !== v) { this.c[id] = v; $(id).textContent = v; } }
  cls(id, k, on) { const q = id + k; if (this.c[q] !== on) { this.c[q] = on; $(id).classList.toggle(k, on); } }
  reset(g) { $('revive').hidden = true; this.c = {}; for (const k of ['pops', 'banner', 'fxs', 'toast']) $(k).replaceChildren(); this.perks(g); this.toastT = 0; $('round').textContent = '–'; $('turno').classList.remove('fin'); $('hud').classList.remove('muere'); $('hurt').style.opacity = 0; $('scope').classList.remove('on'); this.c.pr = null; }
  // Manchas de sangre en la orilla de la pantalla, hechas con las mismas calcas del mapa
  sangre(img, K) {
    const c = document.createElement('canvas'), W = c.width = 1280, H = c.height = 720, x = c.getContext('2d'), T = ['sangre1', 'sangre2', 'sangre3'], r = (a, b) => a + Math.random() * (b - a); for (let i = 0; i < 46; i++) { const [sx, sy, sw, sh] = K[T[i % 3]], a = i / 46 * 6.283 + r(-.1, .1), s = r(170, 430), e = r(.46, .6); x.save(); x.translate(W / 2 + Math.cos(a) * W * e, H / 2 + Math.sin(a) * H * e); x.rotate(r(0, 6.3)); x.globalAlpha = r(.45, .95); x.drawImage(img, sx, sy, sw, sh, -s / 2, -s / 2, s, s); x.restore(); }
    x.globalCompositeOperation = 'destination-in'; x.setTransform(W / 2, 0, 0, H / 2, W / 2, H / 2); const g = x.createRadialGradient(0, 0, .55, 0, 0, 1.25); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.45, 'rgba(0,0,0,.65)'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); c.toBlob(b => b && $('hurt').style.setProperty('--sangre', `url(${URL.createObjectURL(b)})`));
  }
  // Cuatro carriles: cada número espera a que se despegue el anterior, para que nunca se encimen
  pop(v) { const n = performance.now(), L = this.carril ||= [0, 0, 0, 0], i = L.indexOf(Math.min(...L)), s = Math.max(n, L[i]), t = (v < 0 ? '−$' : '+') + mx(Math.abs(v)); if (s - n > 800) return; L[i] = s + 90 + t.length * 105; const e = document.createElement('i'); e.textContent = t; if (v < 0) e.className = 'neg'; e.style.bottom = [22, 0, 44, -22][i] + 'px'; e.style.animationDelay = s - n + 'ms'; $('pops').append(e); setTimeout(() => e.remove(), 900 + s - n); }
  toast(t, s = 2.2) { $('toast').textContent = t; $('toast').classList.add('on'); this.toastT = s; }
  banner(t, c) { const e = document.createElement('b'); e.textContent = t; e.style.color = c; $('banner').replaceChildren(e); setTimeout(() => e.remove(), 2600); }
  round(n, brute) { const r = $('round'); $('turno').classList.remove('fin'); r.textContent = n; r.classList.remove('stamp'); void r.offsetWidth; r.classList.add('stamp'); this.banner(tr(brute ? `Turno ${n}: llega el Capataz` : `Turno ${n}`), '#e2492f'); }
  // El número parpadea en blanco hasta que empieza el turno que sigue
  cleared() { $('turno').classList.add('fin'); this.banner(tr('Turno terminado'), '#f0e2bd'); }
  hit(kill, head) { const h = $('hit'); h.className = ''; void h.offsetWidth; h.className = kill ? 'kill' : head ? 'on head' : 'on'; }
  hurt(a) { if (a !== null) { const d = $('dir'); d.style.setProperty('--a', (Math.PI - a) + 'rad'); d.classList.remove('on'); void d.offsetWidth; d.classList.add('on'); } }
  white() { const w = $('white'); w.classList.remove('on'); void w.offsetWidth; w.classList.add('on'); }
  perks(g) { $('perks').replaceChildren(...[...g.perks].map(k => { const e = document.createElement('span'); e.style.setProperty('--c', PERKS[k].color); e.textContent = PERKS[k].name.split(' ').map(w => w[0]).filter(c => c !== 'd').join(''); e.title = PERKS[k].name; return e; })); }
  update(g, dt) {
    const s = g.slot, w = g.st, p = g.player, A = g.arms; this.set('money', '$' + mx(g.money)); this.set('gun', w.name); this.set('mag', String(s.mag)); this.set('res', String(s.res)); this.cls('ammo', 'low', s.mag <= w.mag * .25); this.cls('ammo', 'up', s.up); this.cls('ammo', 'mito', !!w.mito); if (w.mito && this.c.mt !== w.name) { this.c.mt = w.name; $('ammo').style.setProperty('--mito', '#' + ENERGIA[s.id][s.up ? 1 : 0].getHexString()); } this.set('nades', '▮'.repeat(g.nadeN));
    const h = 1 - Math.max(0, p.hp) / g.maxHp, o = Math.min(1, h * 1.2 + (p.hurtT < .3 ? .25 : 0)); if (Math.abs(o - (this.c.h ?? -1)) > .01) $('hurt').style.opacity = this.c.h = o; const st = Math.round(p.stam * 100); if (st !== this.c.st) { this.c.st = st; $('stam').style.transform = `scaleX(${p.stam})`; $('stam').style.opacity = p.stam < .99 ? 1 : 0; }
    const progress = Math.max(p.revive || 0, (g.red ? g.red.ayuda : g.p2?.revive) || 0);
    const revive = $('revive');
    revive.hidden = !progress;
    if (progress) {
      revive.firstElementChild.textContent = tr(p.down ? 'Te están reanimando' : 'Reanimando');
      revive.lastElementChild.style.transform = `scaleX(${Math.min(1, progress / 1.6)})`;
    }
    const a = g.target, t = a ? a.text + '|' + (a.cost ?? '') + a.off + (g.money < a.cost) + !!this.mando : ''; if (this.c.pr !== t) { this.c.pr = t; const q = $('prompt'); q.hidden = !a; if (a) { q.replaceChildren(); if (!a.off) { const k = document.createElement('kbd'); if (this.mando) { k.className = 'bt'; k.dataset.b = k.textContent = 'X'; q.append(tr('Mantén'), k); } else { k.textContent = 'F'; q.append(k); } } q.append(this.mando ? a.text.replace(/^Mantén /, '') : a.text); if (a.cost) { const c = document.createElement('em'); c.textContent = '$' + mx(a.cost); if (g.money < a.cost) c.className = 'no'; q.append(c); } } }
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) $('toast').classList.remove('on'); const Z = g.map.L.zones, z = g.zonaDe(p.x, p.z, p.y); if (z && z !== g.zone) { g.zone = z; this.set('zone', Z[z].name); const e = $('zone'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
    const fx = ['insta', 'double'].filter(k => g.effect(k)).map(k => `${DROPS[k].name} ${Math.ceil(g.effects[k])}`).join('   '); this.set('fxs', fx); this.cls('scope', 'on', !!g.scoped); if (g.scoped) { const M = A.manos, v = n => Math.max(-6, Math.min(6, n * 190)).toFixed(2) + 'vh', e = $('scope').style; e.setProperty('--x', v(-M.el - M.hl)); e.setProperty('--y', v(-M.es - M.hs)); } const gap = Math.round(7 + w.spread * 130 * (w.pellets > 1 ? .8 : 1) + (w.mito?.abre ? 20 : 0) + g.tiro.rec * 3 + g.moving * 4 + (p.suelo ? 0 : 8) + (p.bar ? 7 : 0)), oc = g.state === 'over' || g.scoped || g.sprint || (p.down && !g.coop && !g.lanGuest) || A.ads > .55 || A.ot ? 0 : 1; if (gap !== this.c.g) { this.c.g = gap; $('cross').style.setProperty('--g', gap + 'px'); } if (oc !== this.c.oc) { this.c.oc = oc; $('cross').style.opacity = oc; }
    if (g.coop && g.p2) {
      const p2 = g.p2, s2 = p2.slots[p2.cur], w2 = stats(s2);
      this.set('money2', '$' + mx(p2.money));
      this.set('gun2', w2.name);
      this.set('mag2', String(s2.mag));
      this.set('res2', String(s2.res));
      this.set('nades2', '▮'.repeat(p2.nadeN));
      const h2 = 1 - Math.max(0, p2.hp) / p2.maxHp;
      const o2 = Math.min(1, h2 * 1.2 + (p2.hurtT < .3 ? .25 : 0));
      if (Math.abs(o2 - (this.c.h2 ?? -1)) > .01) $('hurt2').style.opacity = this.c.h2 = o2;
      $('p2-down').hidden = !p2.down;
      if (p2.down) $('p2-down').textContent = tr('Caído · mantén para reanimar');
      if (p2.hitT > 0) $('hit2').className = p2.hitKill ? 'kill' : p2.hitHead ? 'on head' : 'on';
      else if ($('hit2').className) $('hit2').className = '';
      $('ammo2').classList.toggle('low', s2.mag <= w2.mag * .25);
    }
  }
  // Final en tres pasos: over al caer (guarda el récord y apaga el marcador), fin con las tomas del mapa y resumen con los resultados
  over(g) {
    const R = records(), id = g.map.id, r = R[id], best = !r || g.round > r.round || (g.round === r.round && g.kills > r.kills); if (best && !g.trampa) try { localStorage.setItem(KEY, JSON.stringify({ ...R, [id]: { round: g.round, kills: g.kills } })); } catch {}
    $('hud').classList.add('muere'); $('f-round').textContent = $('o-round').textContent = g.round; $('o-mapa').textContent = tr(`Te quedaste en ${id === 'casa' ? 'la Casa de Raya' : 'el ingenio'}`); $('o-kills').textContent = mx(g.kills); $('o-heads').textContent = mx(g.heads); $('o-money').textContent = '$' + mx(g.earned); $('o-best').textContent = tr(g.trampa ? 'Usaste el menú de dev: este turno no cuenta para tu récord.' : best ? 'Es tu mejor turno en este mapa.' : `Tu récord aquí: turno ${r.round}, ${mx(r.kills)} bajas.`);
  }
  fin() { document.body.dataset.ui = 'fin'; }
  resumen() { document.body.dataset.ui = 'over'; document.exitPointerLock?.(); }
  creditos() {
    const L = $('c-lista'); if (L.firstChild) return; const e = (t, x, p) => { const q = document.createElement(t); if (x) q.textContent = x; p?.append(q); return q; }, a = (t, u, p) => { const q = e('a', t, p); q.href = u; q.target = '_blank'; q.rel = 'noopener'; return q; };
    for (const g in MODELOS) { e('h3', g, L); const u = e('ul', '', L); for (const [t, b, id, l, w] of MODELOS[g]) { const li = e('li', '', u); a(t, 'https://sketchfab.com/3d-models/' + id, li); li.append(`, ${b}. ${l}. ${w[0].toUpperCase() + w.slice(1)}.`); } }
    e('h3', 'Movimiento de los zombies', L); let u = e('ul', '', L); for (const [t, l, r] of [['100STYLE', 'https://zenodo.org/records/8127870', ', Mason, Starke y Komura. CC BY 4.0.'], ['Universal Animation Library 1 y 2', 'https://opengameart.org/content/universal-animation-library', ', Quaternius. CC0.'], ['CMU Graphics Lab Motion Capture Database', 'http://mocap.cs.cmu.edu', ', creada con fondos de NSF EIA-0196217.']]) { const li = e('li', '', u); a(t, l, li); li.append(r); }
    e('h3', 'Texturas, cielo, mobiliario y fuego', L); u = e('ul', '', L); for (const [t, l, r] of [['Poly Haven', 'https://polyhaven.com', '. CC0.'], ['VFX Image Sequences', 'https://unity.com/blog/engine-platform/free-vfx-image-sequences-flipbooks', ', Unity Labs París. CC0.']]) { const li = e('li', '', u); a(t, l, li); li.append(r); }
    e('h3', 'Sonido', L); u = e('ul', '', L); let li = e('li', '', u); a('The Free Firearm Sound Library', 'https://opengameart.org/content/the-free-firearm-sound-library', li); li.append(', Jaszczak, Nelson, Heras y Nanney. CC0. Todos los disparos.'); li = e('li', '', u); a('VSCO 2: Community Edition', 'https://github.com/sgossner/VSCO-2-CE', li); li.append(' y '); a('Versilian Community Sample Library', 'https://github.com/sgossner/VCSL', li); li.append(', Versilian Studios. CC0. Instrumentos de la música de turnos y del final.'); li = e('li', 'Freesound, CC0: ', u); SONIDOS.forEach(([t, b, id], i) => { if (i) li.append(', '); a(`${t} (${b})`, `https://freesound.org/s/${id}/`, li); });
    e('h3', 'Tipografías', L); e('p', 'Big Shoulders Stencil Display y Barlow Condensed, licencia OFL 1.1.', L);
  }
}
