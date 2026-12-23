import * as THREE from 'three';
// Texturas dibujadas en canvas: nada descargado.
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export { rnd };
const S = 512;
function make(draw, bump = 1) {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); draw(g);
  const im = g.getImageData(0, 0, S, S), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - .5) * 22; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { bump };
  return t;
}
const fill = (g, c) => { g.fillStyle = c; g.fillRect(0, 0, S, S); };
function blots(g, n, col, r0, r1, a) {
  for (let i = 0; i < n; i++) { const x = rnd() * S, y = rnd() * S, r = r0 + rnd() * (r1 - r0);
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { if (x + ox + r < 0 || x + ox - r > S || y + oy + r < 0 || y + oy - r > S) continue;
      const k = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); k.addColorStop(0, `rgba(${col},${a})`); k.addColorStop(1, `rgba(${col},0)`); g.fillStyle = k; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } }
}
function cracks(g, n, col) { g.strokeStyle = col; for (let i = 0; i < n; i++) { let x = rnd() * S, y = rnd() * S, a = rnd() * 6.3; g.lineWidth = .6 + rnd(); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 14; k++) { a += (rnd() - .5) * 1.1; x += Math.cos(a) * 12; y += Math.sin(a) * 12; g.lineTo(x, y); } g.stroke(); } }
export function makeTextures() {
  return {
    concrete: make(g => { fill(g, '#8b8a80'); blots(g, 60, '40,42,38', 20, 90, .22); blots(g, 40, '190,185,165', 20, 70, .15); blots(g, 8, '60,28,12', 20, 60, .35); cracks(g, 12, 'rgba(20,20,18,.55)'); g.strokeStyle = 'rgba(25,25,22,.6)'; g.lineWidth = 3; g.strokeRect(0, 0, S, S); }),
    brick: make(g => { fill(g, '#5d5449'); const h = 32, w = 85.33; for (let r = 0; r < 16; r++) for (let c = -1; c < 7; c++) { const v = rnd(); g.fillStyle = `hsl(${12 + v * 12},${28 + v * 18}%,${27 + rnd() * 13}%)`; g.fillRect(c * w + (r % 2) * w / 2 + 2, r * h + 2, w - 4, h - 4); } blots(g, 26, '20,18,14', 50, 130, .15); blots(g, 10, '200,190,160', 20, 60, .2); }, 2),
    plaster: make(g => { fill(g, '#b9ad8d'); g.fillStyle = '#4f7468'; g.fillRect(0, S * .62, S, S * .38); g.fillStyle = '#a33a22'; g.fillRect(0, S * .605, S, 9); blots(g, 30, '70,55,35', 30, 110, .28);
      for (let i = 0; i < 9; i++) { const x = rnd() * S, y = rnd() * S; g.fillStyle = `hsl(18,20%,${24 + rnd() * 10}%)`; g.beginPath(); const R0 = 10 + rnd() * 26, ph = rnd() * 6; for (let k = 0; k < 40; k++) { const a = k / 40 * 6.283, r = R0 * (1 + .28 * Math.sin(a * 2 + ph) + .16 * Math.sin(a * 5 + ph * 2) + rnd() * .1); g.lineTo(x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r); } g.fill(); g.strokeStyle = 'rgba(225,215,185,.5)'; g.lineWidth = 2; g.stroke(); } cracks(g, 16, 'rgba(40,30,20,.6)'); }, 1.5),
    wood: make(g => { for (let i = 0; i < 6; i++) { const y = i * S / 6; g.fillStyle = `hsl(${26 + rnd() * 8},${26 + rnd() * 12}%,${26 + rnd() * 12}%)`; g.fillRect(0, y, S, S / 6 + 1); for (let k = 0; k < 22; k++) { g.strokeStyle = `rgba(20,12,5,${.1 + rnd() * .25})`; const yy = y + rnd() * S / 6; g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(S * .3, yy + rnd() * 8 - 4, S * .6, yy + rnd() * 8 - 4, S, yy); g.stroke(); } g.fillStyle = 'rgba(8,5,2,.85)'; g.fillRect(0, y, S, 3); } blots(g, 16, '10,8,5', 20, 70, .3); }, 1.5),
    metal: make(g => { fill(g, '#5c6262'); blots(g, 60, '120,58,22', 10, 80, .45); blots(g, 40, '25,28,30', 20, 80, .35); g.fillStyle = 'rgba(15,15,15,.6)'; g.fillRect(0, 0, S, 4); g.fillRect(0, 0, 4, S); for (let i = 0; i < 8; i++) for (const [x, y] of [[i * 64 + 32, 20], [20, i * 64 + 32]]) { g.fillStyle = 'rgba(15,12,10,.7)'; g.beginPath(); g.arc(x + 2, y + 2, 7, 0, 7); g.fill(); g.fillStyle = '#7d8280'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } }),
    sheet: make(g => { for (let x = 0; x < S; x++) { const l = 30 + Math.sin(x / S * Math.PI * 2 * 12) * 13; g.fillStyle = `hsl(28,16%,${l}%)`; g.fillRect(x, 0, 1, S); } blots(g, 50, '105,48,18', 20, 90, .4); blots(g, 20, '15,14,14', 20, 80, .35); }, 2),
    sack: make(g => { fill(g, '#a8966b'); g.lineWidth = 1; for (let i = 0; i < S; i += 5) { g.strokeStyle = `rgba(60,45,20,${.15 + rnd() * .2})`; g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.moveTo(0, i); g.lineTo(S, i); g.stroke(); } blots(g, 14, '70,45,20', 20, 80, .25); g.fillStyle = 'rgba(140,34,20,.75)'; g.font = '700 74px "Big Shoulders Stencil Display"'; g.textAlign = 'center'; g.fillText('ZAFRA', S / 2, S * .48); g.font = '700 34px "Big Shoulders Stencil Display"'; g.fillText('50 KG', S / 2, S * .6); }),
    dirt: make(g => { fill(g, '#4b4030'); blots(g, 120, '25,20,12', 10, 60, .3); blots(g, 80, '120,100,65', 6, 34, .22); g.strokeStyle = 'rgba(170,150,90,.4)'; for (let i = 0; i < 260; i++) { const x = rnd() * S, y = rnd() * S, a = rnd() * 6.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); g.stroke(); } }, 2),
    stalk: make(g => { for (let x = 0; x < S; x++) { g.fillStyle = `hsl(${62 + Math.sin(x * .05) * 14},38%,${46 + Math.sin(x * .13) * 7}%)`; g.fillRect(x, 0, 1, S); } for (let y = 0; y < S; y += 64) { g.fillStyle = '#e0d79a'; g.fillRect(0, y, S, 7); g.fillStyle = '#4c3a1c'; g.fillRect(0, y + 7, S, 5); } blots(g, 30, '90,40,30', 14, 60, .3); }),
    copper: make(g => { fill(g, '#a4623a'); blots(g, 50, '60,120,100', 10, 60, .35); blots(g, 40, '50,24,12', 20, 90, .4); for (let y = 0; y < S; y += 128) { g.fillStyle = 'rgba(40,18,8,.6)'; g.fillRect(0, y, S, 5); } }),
  };
}
export function sign(lines, { w = 512, h = 256, bg = '#1a1410', fg = '#f0e2bd', size = 90, font = 'Big Shoulders Stencil Display', border = true, weight = 800 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } if (border) { g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = [].concat(lines);
  L.forEach((s, i) => { let z = i ? size * .62 : size; do { g.font = `${weight} ${z}px "${font}"`; z -= 3; } while (g.measureText(s).width > w - 60); g.fillText(s, w / 2, h / 2 + (i - (L.length - 1) / 2) * size * .95); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), k = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(.25, 'rgba(255,255,255,.45)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}
