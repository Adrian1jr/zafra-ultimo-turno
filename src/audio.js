// Todo el sonido se sintetiza aquí con WebAudio.
export class Sound {
  constructor() { this.ctx = null; this.vol = .8; this.ear = { x: 0, z: 0, yaw: 0 }; this.last = {}; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const c = this.ctx = new AudioContext(); this.master = c.createGain(); this.master.gain.value = this.vol;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; this.master.connect(comp).connect(c.destination);
    const n = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 1.6, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.4); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .22; this.rev.connect(rg).connect(this.master);
    this.ambience();
  }
  setVol(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  duck(on) { if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); }
  ambience() {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 320; f.Q.value = .6;
    const g = c.createGain(); g.gain.value = .05; const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = .07; lg.gain.value = 170; l.connect(lg).connect(f.frequency); l.start(); s.connect(f).connect(g).connect(this.master); s.start();
    for (const [hz, v] of [[41.2, .06], [41.7, .06], [61.9, .025]]) { const o = c.createOscillator(), og = c.createGain(); o.type = 'triangle'; o.frequency.value = hz; og.gain.value = v; o.connect(og).connect(this.master); o.start(); }
  }
  // Salida con volumen y paneo según la posición en el mapa
  out(vol, at, wet = 1) {
    const c = this.ctx, g = c.createGain(); let pan = 0;
    if (at) { const dx = at.x - this.ear.x, dz = at.z - this.ear.z, d = Math.hypot(dx, dz); vol *= 1 / (1 + d * d * .025); if (d > .5) pan = (dx * Math.cos(this.ear.yaw) - dz * Math.sin(this.ear.yaw)) / d * .8; }
    g.gain.value = vol; const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(this.master); if (wet) p.connect(this.rev); return g;
  }
  hiss(o, dur, type, f0, f1, v, dly = 0, q = .8) { const c = this.ctx, t = c.currentTime + dly, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(o); s.start(t, Math.random()); s.stop(t + dur); }
  tone(o, dur, type, f0, f1, v, dly = 0) { const c = this.ctx, t = c.currentTime + dly, s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(g).connect(o); s.start(t); s.stop(t + dur); }
  play(name, at, arg) {
    if (!this.ctx || this.ctx.state !== 'running') return; const now = this.ctx.currentTime;
    if (now - (this.last[name] || 0) < .03) return; this.last[name] = now; const o = v => this.out(v, at); let g;
    switch (name) {
      case 'shot': { const k = { pistol: [.16, 2600, 170], smg: [.12, 3200, 190], rifle: [.2, 2300, 140], lmg: [.2, 1900, 120], shotgun: [.38, 1700, 95], bolt: [.5, 2400, 90], sniper: [.6, 1700, 70] }[arg] || [.2, 2300, 140]; g = o(.5); this.hiss(g, k[0], 'lowpass', k[1] * 2, 180, 1); this.hiss(g, .03, 'highpass', 3000, 5000, .5); this.tone(g, k[0] * .8, 'sine', k[2], 38, 1); break; }
      case 'empty': g = o(.3); this.hiss(g, .03, 'bandpass', 2600, 1800, .8); break;
      case 'mag': g = o(.35); this.hiss(g, .05, 'bandpass', 1500, 700, 1); this.tone(g, .05, 'square', 220, 120, .15); break;
      case 'bolt': g = o(.35); this.hiss(g, .05, 'bandpass', 2400, 1200, 1); this.hiss(g, .06, 'bandpass', 1500, 2400, 1, .11); break;
      case 'hit': g = o(.4); this.hiss(g, .08, 'lowpass', 1500, 260, .9); this.tone(g, .07, 'sine', 170, 70, .5); break;
      case 'headshot': g = o(.55); this.hiss(g, .16, 'bandpass', 900, 260, 1.3, 0, 1.6); this.tone(g, .1, 'sine', 320, 60, .7); break;
      case 'swing': g = o(.3); this.hiss(g, .18, 'bandpass', 700, 2200, .8, 0, 2); break;
      case 'hurt': g = o(.6); this.tone(g, .22, 'sawtooth', 150, 62, .5); this.hiss(g, .16, 'lowpass', 900, 150, .9); break;
      case 'wood': g = o(.6); this.hiss(g, .12, 'bandpass', 700, 240, 1.4, 0, 2.4); this.tone(g, .09, 'triangle', 190, 90, .6); break;
      case 'crack': g = o(.65); for (let i = 0; i < 4; i++) this.hiss(g, .05, 'bandpass', 1300 - i * 180, 500, 1.2, i * .035, 3); break;
      case 'boom': g = o(1.1); this.hiss(g, 1.1, 'lowpass', 1500, 50, 1.4); this.tone(g, .8, 'sine', 95, 24, 1.4); break;
      case 'fuse': g = o(.2); this.hiss(g, .8, 'highpass', 4000, 6000, .5); break;
      case 'buy': g = o(.35); [660, 990, 1320].forEach((f, i) => this.tone(g, .16, 'triangle', f, f, .6, i * .06)); break;
      case 'deny': g = o(.3); this.tone(g, .12, 'square', 150, 140, .4); this.tone(g, .16, 'square', 112, 105, .4, .12); break;
      case 'coin': g = o(.06); this.tone(g, .06, 'triangle', 1500, 1900, .8); break;
      case 'door': g = o(.8); this.hiss(g, .9, 'bandpass', 240, 700, 1.3, 0, 3); this.tone(g, .9, 'sawtooth', 62, 96, .25); break;
      case 'power': g = o(.8); this.tone(g, 2.4, 'sawtooth', 28, 118, .35); this.hiss(g, 2.2, 'bandpass', 300, 2400, .5); [220, 277, 330].forEach(f => this.tone(g, 1.6, 'triangle', f, f, .25, 1.7)); break;
      case 'tick': g = o(.4); this.hiss(g, .035, 'bandpass', 1900, 1300, 1.2, 0, 3); break;
      case 'win': g = o(.4); [392, 494, 587, 784, 988].forEach((f, i) => this.tone(g, .26, 'triangle', f, f, .5, i * .08)); break;
      case 'lose': g = o(.45); [392, 370, 349, 262].forEach((f, i) => this.tone(g, .3, 'sawtooth', f, f * .97, .25, i * .17)); break;
      case 'drink': g = o(.5); for (let i = 0; i < 3; i++) this.tone(g, .12, 'sine', 210 + i * 40, 420, .6, i * .2); [523, 659, 880].forEach((f, i) => this.tone(g, .3, 'triangle', f, f, .35, .65 + i * .08)); break;
      case 'press': g = o(.7); this.tone(g, 2.6, 'sawtooth', 52, 84, .3); for (let i = 0; i < 7; i++) this.hiss(g, .12, 'bandpass', 420, 210, 1.2, i * .36, 3); break;
      case 'drop': g = o(.45); [784, 988, 1175].forEach((f, i) => this.tone(g, .3, 'sine', f, f, .5, i * .07)); break;
      case 'round': g = o(.6); [[98, 0], [116.5, .5], [87.3, 1], [73.4, 1.5]].forEach(([f, t]) => { this.tone(g, 1.5, 'sawtooth', f, f * .995, .28, t); this.tone(g, 1.5, 'triangle', f * 2.01, f * 2, .22, t); }); this.tone(g, 1, 'sine', 60, 30, 1); break;
      case 'clear': g = o(.45); [[146.8, 0], [174.6, .3], [220, .6]].forEach(([f, t]) => this.tone(g, 1.6, 'triangle', f, f, .5, t)); break;
      case 'over': g = o(.7); [110, 103.8, 82.4, 55].forEach((f, i) => { this.tone(g, 2.4, 'sawtooth', f, f * .97, .3, i * .55); }); break;
      case 'step': g = o(.09); this.hiss(g, .07, 'lowpass', 700, 180, 1); break;
      case 'groan': case 'attack': case 'die': case 'roar': this.voice(at, name); break;
    }
  }
  voice(at, kind) {
    const c = this.ctx, t = c.currentTime, big = kind === 'roar', dur = { groan: .9 + Math.random() * .9, attack: .45, die: .8, roar: 1.7 }[kind], base = big ? 48 : 68 + Math.random() * 48;
    const g = this.out(big ? 1.1 : kind === 'groan' ? .42 : .6, at), s = c.createOscillator(), m = c.createOscillator(), mg = c.createGain(), e = c.createGain(); s.type = 'sawtooth';
    s.frequency.setValueAtTime(base, t); s.frequency.linearRampToValueAtTime(base * (kind === 'attack' ? 1.9 : 1.3), t + dur * .35); s.frequency.linearRampToValueAtTime(base * .65, t + dur);
    m.frequency.value = 23 + Math.random() * 16; mg.gain.value = base * .35; m.connect(mg).connect(s.frequency); e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(.8, t + dur * .2); e.gain.exponentialRampToValueAtTime(.001, t + dur);
    for (const [f, q, v] of [[420 + Math.random() * 250, 5, 1], [1050 + Math.random() * 400, 7, .6]]) { const b = c.createBiquadFilter(), bg = c.createGain(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.linearRampToValueAtTime(f * .7, t + dur); bg.gain.value = v; s.connect(b).connect(bg).connect(e); }
    e.connect(g); s.start(t); m.start(t); s.stop(t + dur); m.stop(t + dur); this.hiss(g, dur, 'bandpass', 900, 480, .22, 0, 2);
  }
}
