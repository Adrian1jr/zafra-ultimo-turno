import { menus } from './menus.js';
import { setLang, t, translateTree } from './i18n.js';
import { LanNet } from './net.js';
import { MAX_PLAYERS, PROTOCOL } from '../shared/protocol.js';
const servedByLan = !!document.querySelector('meta[name="zafra-lan"]');
import '@fontsource/big-shoulders-stencil-display/latin-700'; import '@fontsource/big-shoulders-stencil-display/latin-800'; import '@fontsource/barlow-condensed/latin-500'; import '@fontsource/barlow-condensed/latin-600'; import './style.css'; import './menus.css';
import * as THREE from 'three'; import { Post } from './post.js'; import { tex } from './luz.js'; import { FX } from './fx.js'; import { Arsenal } from './arsenal.js'; import { Horde } from './zombies.js'; import { Tienda } from './tienda.js'; import { Sound } from './audio.js'; import { Hud, records } from './hud.js'; import { Game } from './game.js'; import { Mando } from './mando.js'; import { getPadMap } from './xbox/bindings.js'; import { MAPS } from './maps/index.js';
const $ = id => document.getElementById(id), ui = s => { document.body.dataset.ui = s; }, opt = { lang: 0, players: 1, shake: 1, clicks: 1, deadL: .16, deadR: .13, inv: 0, sens: 1, vol: .8, fov: 74, bri: 1, q: 'alta', mapa: 'ingenio', sensM: 1, invM: 0, ayuda: 1, vibra: 1 }, q = new URLSearchParams(location.search); try { Object.assign(opt, JSON.parse(localStorage.getItem('zafra.opt'))); } catch {} if (!MAPS[opt.mapa]) opt.mapa = 'ingenio'; if (!['alta', 'media', 'baja'].includes(opt.q)) opt.q = 'alta'; opt.lang = opt.lang === 1 ? 1 : 0; opt.players = opt.players === 2 ? 2 : opt.players === 'lan' ? 'lan' : 1; setLang(opt.lang);
const noLock = import.meta.env.DEV && q.has('test'), guarda = () => { try { localStorage.setItem('zafra.opt', JSON.stringify(opt)); } catch {} }; if (noLock && q.get('mapa')) opt.mapa = q.get('mapa'); if (noLock && q.get('q')) opt.q = q.get('q');
if (servedByLan) opt.players = 'lan';
async function boot() {
  let R; try { R = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); if (!R.extensions.has('EXT_color_buffer_float') && !R.extensions.has('EXT_color_buffer_half_float')) throw 0; } catch { $('load').textContent = 'Tu navegador no pudo iniciar WebGL. Activa la aceleración por hardware y recarga.'; return; }
  R.toneMapping = THREE.NoToneMapping; R.shadowMap.enabled = false; tex.chico = opt.q !== 'alta'; tex.aniso = opt.q === 'baja' ? 2 : 8; const post = new Post(R); post.cal(opt.q);
  // carga con avance: cada parte pesa distinto
  const P = {}, peso = { armas: 2, zombies: 3, sonido: 2.2, efectos: .8, mapa: 5, final: .8 }, tot = Object.values(peso).reduce((a, b) => a + b), av = (k, v) => { P[k] = Math.max(P[k] || 0, Math.min(1, v)); const s = Object.keys(peso).reduce((a, n) => a + (P[n] || 0) * peso[n], 0) / tot; $('barra').style.transform = `scaleX(${s})`; $('load').textContent = t(`Cargando ${Math.round(s * 100)} %`); }, pasos = (k, n) => { let i = 0; return () => av(k, ++i / n); };
  const snd = new Sound(), hud = new Hud(); snd.vol = opt.vol; const letras = Promise.all([document.fonts.load('800 40px "Big Shoulders Stencil Display"'), document.fonts.load('700 40px "Big Shoulders Stencil Display"')]), [arms] = await Promise.all([Arsenal.carga(pasos('armas', 2)), Horde.carga(pasos('zombies', 7)), FX.texturas().then(t => { av('efectos', 1); hud.sangre(t.c.image, FX.calcas); }), snd.carga(k => av('sonido', k)).catch(() => av('sonido', 1)), Tienda.carga(), letras]);
  const G = new Game({ post, arms, sound: snd, hud }), mando = new Mando(G, { pausa: () => pausa(), salta: () => salta(), dice: (t, s) => dice(t, s), suena: () => suena(), conecta: () => { if (tactil && !cargando) { updateLobby(); aviso(''); } } }); let scale = 1; if (noLock) Object.assign(window, { G, R, post, snd, THREE, mando });
  const size = () => {
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio, { alta: 1.5, media: 1.1, baja: .8 }[opt.q]) * scale;
    const W = Math.round(w * pr), H = Math.round(h * pr);
    const split = opt.players === 2 && G.state === 'play';
    R.setPixelRatio(1); R.setSize(W, H, false);
    post.size(split ? (W >> 1) : W, H);
    const aspect = (split ? w / 2 : w) / h;
    G.cam.aspect = aspect; G.cam.updateProjectionMatrix();
    G.cam2.aspect = aspect; G.cam2.updateProjectionMatrix();
  };
  // Resolución adaptable: baja solo si con eso gana cuadros. Si no (navegador limitado a 30 por ahorro de batería), regresa a la nitidez de antes
  let prueba = null, piso = 48; const adapta = f => { if (prueba) { if (f > prueba.f * 1.08) prueba = null; else if (prueba.n > 2 || scale <= .5) { scale = prueba.s; piso = prueba.f * .85; prueba = null; size(); return; } } if (f < piso && scale > .5) { prueba ||= { f, s: scale, n: 0 }; prueba.n++; scale *= .86; size(); } };
  const isSplit = () => opt.players === 2;
  const apply = key => {
    G.coop = isSplit();
    document.body.toggleAttribute('data-coop', isSplit());
    G.shake = opt.shake; G.sens = opt.sens; G.fov = opt.fov; G.brillo = opt.bri; snd.setVol(opt.vol);
    Object.assign(mando, { deadL: opt.deadL, deadR: opt.deadR, sens: opt.sensM, invierte: !!opt.invM, conAyuda: !!opt.ayuda, conVibra: !!opt.vibra, padMap: getPadMap(opt.padMap) });
    snd.hrtf = opt.q !== 'baja';
    if (!key || key === 'q' || key === 'players') { post.cal(opt.q); scale = 1; prueba = null; piso = 48; size(); }
    guarda();
  };
  addEventListener('resize', size); apply();
  const modeBtns = [...document.querySelectorAll('[data-players]')];
  const lanPanel = $('lan-panel');
  let message = '', starting = false, buscando = false, entrando = false; // entrando: la partida en red ya empezó y falta el clic que captura el ratón
  const lan = new LanNet(handleLan);
  if (noLock) window.lan = lan;

  function updateLobby(status = message) {
    message = status;
    const network = opt.players === 'lan';
    const lobby = lan.lobby;
    const me = lobby?.players.find(p => p.id === lan.id);
    const loaded = !cargando && opt.mapa === lobby?.map;
    const allReady = lobby?.players.length >= 2 && lobby.players.every(p => p.ready);
    $('lan-help').hidden = servedByLan;
    $('lan-lobby').hidden = !me;
    $('lan-retry').hidden = !servedByLan || !!lan.ws;
    $('lan-ready').disabled = !loaded || solo() || lobby?.running;
    $('lan-ready').textContent = t(me?.ready ? 'Cancelar listo' : 'Estoy listo');
    $('b-play').hidden = network && !lan.host;
    $('b-play').disabled = solo() || cargando || !opt.mapa || (network && !(lan.host && loaded && allReady));
    $('b-restart').hidden = network && !lan.host;
    $('b-salir').hidden = network;
    $('b-salir2').textContent = t(network ? 'Menú principal' : 'Cambiar de mapa');
    $('b-again').textContent = t(network ? 'Volver al grupo' : 'Otro turno');
    document.querySelector('.dev-link')?.toggleAttribute('hidden', network);
    for (const b of MP) b.disabled = cargando || (network && !lan.host);
    if (me) {
      $('lan-title').textContent = t('Conectados') + ' · ' + lobby.players.length + ' / ' + MAX_PLAYERS;
      $('lan-roster').replaceChildren(...lobby.players.map(p => {
        const row = document.createElement('li'), state = document.createElement('small');
        row.setAttribute('aria-current', String(p.id === lan.id));
        row.toggleAttribute('data-ready', p.ready);
        const label = ['P' + p.id];
        if (p.id === lobby.host) label.push(t('Anfitrión'));
        if (p.id === lan.id) label.push(t('Tú'));
        state.textContent = t(p.ready ? 'Listo' : 'Esperando');
        row.append(label.join(' · '), state);
        return row;
      }));
      status = !loaded ? 'Esperando a que cargue el mapa…' : !me.ready ? 'Confirma cuando estés listo.'
        : lobby.players.length < 2 ? 'Esperando a otro jugador…'
        : !lan.host ? 'Marcado como listo. Esperando al anfitrión…'
        : allReady ? 'Todos listos. Pulsa Entrar al turno.' : 'Faltan jugadores por confirmar.';
    }
    $('lan-status').textContent = t(status);
    $('lan-status').hidden = !status;
  }

  function disconnect(status = '') {
    lan.close();
    G.red = null;
    G.coop = isSplit();
    updateLobby(status);
  }

  async function handleLan(msg) {
    if (msg.t === 'lobby') {
      updateLobby('');
      if (msg.running && lan.running) G.hud.toast(t('Un jugador se desconectó.'), 3);
      if (!msg.running && G.state === 'menu' && !cargando && opt.mapa !== msg.map) await elige(msg.map);
    } else if (msg.t === 'disconnect') {
      const active = G.lanGuest;
      disconnect(msg.code === 4001 ? 'Servidor lleno. Máximo cuatro jugadores.'
        : msg.code === 4002 ? 'Partida en curso. Vuelve a intentarlo al terminar.'
        : lan.id ? 'Conexión perdida. Comprueba la red y el servidor.' : 'No se pudo conectar al servidor LAN.');
      if (active && !starting) await salir(false, true);
    } else if (msg.t === 'pause') {
      if (G.state === 'pause') avisoPausa();
    } else if (msg.t === 'start' && !starting) {
      await startNetwork();
    } else if (msg.t === 'end') {
      if (!G.red || starting) { lan.running = false; return; }
      for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
      ui('play');
      snd.duck(false);
      last = performance.now();
      lan.termina(G, msg);
    }
  }

  async function startNetwork() {
    starting = true;
    entrando = false;
    lan.resetMatch();
    lan.running = true;
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    ui('load');
    $('load').textContent = t('Preparando el turno');
    snd.calla(mus, .3);
    snd.calla(G.musT, .3);
    G.red = lan;
    lan.G = G;
    G.coop = false;
    try {
      await G.start();
      if (!lan.ws) return salir(false, true);
      if (!lan.running) return;
      G.target = null;
      last = performance.now();
      size();
      if (!noLock && !mando.activo && !document.pointerLockElement) {
        entrando = true;
        G.mira(1); // que detrás del menú se vea desde el jugador y no la toma del inicio
        pausa();
      } else {
        ui('play');
        snd.duck(false);
      }
    } catch (error) {
      console.error(error);
      disconnect('No se pudo cargar la partida.');
      await salir(false, true);
    } finally { starting = false; }
  }

  async function connect() {
    if (!servedByLan || lan.ws || buscando || opt.players !== 'lan') return;
    updateLobby('Conectando…');
    // Si el servidor se actualizó con esta pestaña abierta, se recarga para no jugar con el código viejo
    buscando = true;
    try {
      const { build } = await (await fetch('/status', { cache: 'no-store', signal: AbortSignal.timeout(5000) })).json();
      if (build !== document.querySelector('meta[name="zafra-build"]')?.content) return location.reload();
    } catch { /* sin respuesta: lo explica la conexión */ }
    finally { buscando = false; }
    if (lan.ws || opt.players !== 'lan') return;
    lan.connect();
    updateLobby('Conectando…');
  }
  $('lan-ready').onclick = () => {
    snd.start();
    const me = lan.lobby?.players.find(p => p.id === lan.id);
    if (me) lan.send({ t: 'ready', ready: !me.ready, map: opt.mapa });
  };
  $('lan-retry').onclick = connect;
  $('lan-leave').onclick = () => disconnect();
  const paintMode = () => {
    for (const b of modeBtns) {
      const val = b.dataset.players === 'lan' ? 'lan' : +b.dataset.players;
      const on = val === opt.players;
      b.setAttribute('aria-checked', on);
      b.tabIndex = on ? 0 : -1;
    }
    lanPanel.hidden = opt.players !== 'lan';

  };
  for (const b of modeBtns) b.onclick = () => {
    opt.players = b.dataset.players === 'lan' ? 'lan' : (+b.dataset.players === 2 ? 2 : 1);
    paintMode();
    if (opt.players !== 'lan') disconnect();
    else connect();
    updateLobby();
    apply('players');
  };
  paintMode();
  const confirmar = menus({opt,apply,mando,snd});
  translateTree(document.body);
  const pieza = k => av('mapa', k); await G.carga(opt.mapa, pieza); av('final', 1);
  // ---- menú ----
  const MP = [...document.querySelectorAll('[data-mapa]')], pinta = () => { const r = records(); for (const b of MP) { const k = r[b.dataset.mapa]; b.setAttribute('aria-checked', b.dataset.mapa === opt.mapa); b.tabIndex = b.dataset.mapa === opt.mapa ? 0 : -1; b.lastElementChild.textContent = k ? t(`Récord: turno ${k.round}`) : ''; } }, tactil = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches, solo = () => tactil && mando.gp?.mapping !== 'standard', aviso = t_ => { $('aviso').textContent = solo() ? t('Para jugar necesitas teclado y ratón o un mando conectado por USB o Bluetooth.') : t_; };
  document.addEventListener('zafra:lang', () => { pinta(); updateLobby(); });
  // Un mensaje donde se vea: encima de la partida, en el menú o en la pausa
  const dice = (t, s = 3) => { if (G.state === 'play') { if (t) hud.toast(t, s); } else if (G.state === 'menu') aviso(t); else if (G.state === 'pause') $('lockmsg').textContent = t; };
  let cargando = false; const elige = async id => { if (id === opt.mapa || cargando) return; cargando = true; opt.mapa = id; guarda(); pinta(); updateLobby(); aviso(t(`Cargando ${MAPS[id].name}`)); try { await G.carga(id, k => aviso(t(`Cargando ${MAPS[id].name}: ${Math.round(k * 100)} %`))); aviso(''); } catch (e) { console.error(e); aviso(t('No se pudo cargar el mapa. Revisa tu conexión y vuelve a elegirlo.')); opt.mapa = ''; } cargando = false; updateLobby(); last = performance.now();
    if (opt.mapa && lan.lobby && lan.lobby.map !== id && G.state === 'menu') await elige(lan.lobby.map);
  };
  const chooseMap = id => {
    if (opt.players !== 'lan') return elige(id);
    if (lan.host) lan.send({ t: 'map', map: id });
  };
  MP.forEach((b, i) => {
    b.onclick = () => chooseMap(b.dataset.mapa);
    b.onkeydown = e => {
      const next = MP[i + (e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0)];
      if (next && next !== b) {
        e.preventDefault();
        next.focus();
        chooseMap(next.dataset.mapa);
      }
    };
  }); $('b-cred').onclick = () => { hud.creditos(); $('creditos').showModal(); }; $('b-cerrar').onclick = () => $('creditos').close();
  const musica = () => { if (G.state === 'menu' && snd.ctx && !(mus && !mus.fin && snd.voces.includes(mus))) mus = snd.play('cajaLenta', null, { mus: 1, v: .8 }); }; let mus = null, callado = 0; addEventListener('pointerdown', () => { if (G.state === 'pause') return; snd.start(); setTimeout(musica, 300); });
  // Chrome deja sonar al presionar un botón del control. Safari no: ahí hace falta un clic o una tecla, y se avisa
  const suena = () => { if (G.state === 'pause') return; if (G.state === 'menu') setTimeout(musica, 300); if (snd.ctx?.state === 'running') return; snd.start(); setTimeout(() => { if (snd.ctx?.state === 'running' || G.state === 'pause' || performance.now() < callado) return; callado = performance.now() + 9000; dice('Para que haya sonido, haz clic una vez o presiona una tecla', 6); }, 700); };
  // La música del final suena completa; cuando acaba entra la cajita
  G.alMorir = () => { const f = G.musT, sigue = () => { if (G.state !== 'over' || G.musT !== f) return; if (f && !f.fin && snd.voces.includes(f)) setTimeout(sigue, 500); else mus = snd.play('cajaLenta', null, { mus: 1, v: .7 }); }; setTimeout(sigue, 1500); };
  // ---- ratón ---- (con el control no hace falta capturarlo)
  let want = 'play'; const lock = async () => { if (noLock || mando.activo) return go(); // Tras Esc el navegador rechaza la captura durante poco más de un segundo: se reintenta solo
    for (let i = 0; i < 4; i++) { try { await $('view').requestPointerLock(); return; } catch { $('lockmsg').textContent = 'Volviendo al turno…'; await new Promise(r => setTimeout(r, 500)); if (document.pointerLockElement) return; } }
    if (G.state === 'play') pausa(); $('lockmsg').textContent = 'El navegador no capturó el ratón. Haz clic otra vez en el botón.'; if (G.state === 'menu') aviso($('lockmsg').textContent); };
  async function go() {
    if (starting) return;
    entrando = false;
    const con = mando.activo;
    $('lockmsg').textContent = '';
    aviso('');
    snd.duck(false);
    if (want === 'new') {
      want = 'play';
      starting = true;
      G.coop = isSplit();
      snd.calla(mus, .3);
      snd.calla(G.musT, .3);
      if (G.usado) {
        $('load').textContent = t('Preparando el turno');
        ui('load');
        await new Promise(r => setTimeout(r, 30));
      }
      try { await G.start(); }
      catch (error) {
        console.error(error);
        disconnect('No se pudo cargar la partida.');
        return salir(false, true);
      } finally { starting = false; }
      last = performance.now();
    } else if (G.state === 'pause') G.state = 'play';
    ui('play');
    size();
    if (!noLock && !con && !document.pointerLockElement && G.state === 'play') pausa();
  }
  // En red la partida sólo se detiene cuando todos están en pausa
  function avisoPausa() {
    const { paused = 0, total = 0 } = lan.pausas || {};
    document.body.toggleAttribute('data-viva', lan.detras); // más claro el fondo mientras se mueve
    const a = !paused ? 'La partida sigue en marcha mientras estás en pausa.' : paused === total ? 'Todos en pausa. La partida está detenida.' : `La partida sigue en marcha. En pausa: ${paused} de ${total}.`;
    $('lockmsg').textContent = (entrando ? t('Pulsa Seguir jugando para entrar a la partida.') + ' ' : '') + t(a);
  }
  function pausa() {
    G.state = 'pause';
    if (lan.running) lan.pausa();
    G.keys = {};
    G.mouse.l = G.mouse.r = false;
    Object.assign(G.eje, { x: 0, y: 0, corre: false });
    snd.duck(true);
    document.body.removeAttribute('data-viva');
    ui('pause');
    if (lan.running) avisoPausa();
    if (document.pointerLockElement) document.exitPointerLock();
  }
  const libre = () => !noLock && !document.pointerLockElement;
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) go(); else if (G.state === 'play') pausa(); else if (G.state === 'over') G.resumen(); });
  const fresh = () => { snd.start(); want = 'new'; lock(); }, salir = async (mapas = false, disconnected = false) => {
    const lobby = G.state === 'over' && !mapas && lan.ws;
    if (lobby) { lan.resetMatch(); G.red = null; }
    else if (!disconnected && lan.ws) disconnect();
    G.state = 'carga';
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    if (document.pointerLockElement) document.exitPointerLock();
    G.p1Mesh.visible = G.p2Mesh.visible = false;
    G.linterna2.intensity = 0;
    G.p2 = null;
    snd.duck(false);
    snd.calla(mus, .3);
    snd.calla(G.musT, .3);
    $('load').textContent = t('Volviendo al menú');
    ui('load');
    await new Promise(r => setTimeout(r, 30));
    await G.monta();
    G.usado = false;
    G.toma = G.tomaT = 0;
    G.state = 'menu';
    last = performance.now();
    pinta();
    ui('menu');
    if (lan.lobby && opt.mapa !== lan.lobby.map) await elige(lan.lobby.map);
    updateLobby();
    const focus = opt.players === 'lan' ? $(lan.ws ? 'lan-ready' : 'lan-retry') : mapas ? MP.find(b => !b.tabIndex) : $('b-play');
    focus?.focus();
    mando.inicial = mando.activo ? focus : null;
    musica();
  };
  $('b-play').onclick = () => opt.players === 'lan' ? lan.send({ t: 'start' }) : fresh();
  $('b-again').onclick = () => G.lanGuest ? salir() : fresh();
  $('b-salir2').onclick = () => { if (G.lanGuest) { disconnect(); opt.players = 1; paintMode(); apply('players'); } return salir(true); };
  confirmar('b-restart','¿Reiniciar partida?',() => G.lanGuest ? lan.send({ t: 'restart' }) : fresh());
  confirmar('b-salir','¿Cambiar de mapa?',() => salir(true));
  confirmar('b-home','¿Volver al menú principal?',() => {
    if (G.lanGuest) { disconnect(); opt.players = 1; paintMode(); apply('players'); }
    return salir();
  });
  $('b-resume').onclick = () => { want = 'play'; lock(); };
  // Las tomas del final se saltan con un clic, una tecla o un botón, pero no con los que ya venías dando al caer
  const salta = () => { if (G.state === 'over' && G.cine === 1 && G.overT > 4.2) G.resumen(); };
  addEventListener('keydown', e => { if (snd.ctx?.state === 'suspended' && G.state !== 'pause') snd.start(); if (G.state !== 'play') { if (!e.repeat) salta(); return; } if (e.code === 'Escape' && !document.pointerLockElement) { pausa(); return; } if (['Space', 'Tab', 'KeyF'].includes(e.code)) e.preventDefault(); if (!e.repeat) { G.keys[e.code] = true; G.key(e.code); } }); addEventListener('keyup', e => { G.keys[e.code] = false; }); addEventListener('blur', () => { G.keys = {}; G.mouse.l = G.mouse.r = false; if (G.state === 'play' && libre()) pausa(); });
  // Si jugabas con el control y agarras el ratón, un clic lo captura (ese clic no dispara)
  let movido = 0, cuando = 0; addEventListener('mousemove', e => { if (e.timeStamp - cuando > 400) movido = 0; cuando = e.timeStamp; if (G.state === 'play' && libre() && (movido += Math.abs(e.movementX) + Math.abs(e.movementY)) > 160) { movido = 0; hud.toast(t('Haz clic para jugar con el ratón')); } if (document.pointerLockElement && Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) { G.mouse.dx += e.movementX; G.mouse.dy += e.movementY * (opt.inv ? -1 : 1); } }); addEventListener('mousedown', e => { if (G.state !== 'play') { salta(); return; } if (libre()) { want = 'play'; lock(); return; } if (e.button === 0) { G.mouse.l = true; G.mouse.held = false; } if (e.button === 2) G.mouse.r = true; }); addEventListener('mouseup', e => { if (e.button === 0) G.mouse.l = false; if (e.button === 2) G.mouse.r = false; }); addEventListener('contextmenu', e => e.preventDefault()); addEventListener('wheel', () => { if (G.state === 'play' && G.tiro.cool <= 0 && G.slots.length > 1) G.cambia(1 - G.cur); }, { passive: true });
  pinta(); aviso(''); updateLobby(); ui('menu'); let last = performance.now(), acc = 0, n = 0, calma = 0, falla = '';
  if (opt.players === 'lan') connect();
  const draw = () => {
    if (!G.world) return;
    if (isSplit() && G.p2 && G.state === 'play') {
      const sz = R.getSize(new THREE.Vector2());
      const half = sz.x >> 1;
      G.p1Mesh.visible = false; G.p2Mesh.visible = true;
      post.render(G.scene, G.cam, G.scoped ? null : arms.vm, { viewport: [0, 0, half, sz.y] });
      G.p1Mesh.visible = true; G.p2Mesh.visible = false;
      post.render(G.scene, G.cam2, null, { viewport: [half, 0, sz.x - half, sz.y] });
      G.p1Mesh.visible = G.p2Mesh.visible = true;

    } else {
      post.render(G.scene, G.cam, G.state === 'menu' || G.cine || G.scoped ? null : arms.vm);
    }
  }; if (noLock) { window.draw = draw; window.sim = (s, f) => { for (let i = 0; i < Math.round(s * 60); i++) { f?.(i); G.update(1 / 60); } draw(); }; if (q.get('test') === 'manual') { G.update(.016); draw(); window.listo = 1; return; } } window.listo = 1;
  // Menú de desarrollo (tecla M): sólo con npm run dev, no entra en la versión publicada
  if (import.meta.env.DEV) import('./dev.js').then(m => m.monta({ G, snd, ui, mando, seguir: () => { want = 'play'; return lock(); } })).catch(e => console.error(e));
  R.setAnimationLoop(() => {
    const now = performance.now(), raw = (now - last) / 1000; last = now;
    try { mando.lee(now, Math.min(.05, raw)); } catch (e) { if (falla !== e.message) { falla = e.message; (window.reportError || console.error)(e); } }
    if (!G.listo || G.state === 'carga') return;
    if (G.state === 'pause' && !G.red?.detras) {
      if (calma++ < 3) draw();
      return;
    }
    calma = 0;
    // Un solo bucle para todos. En LAN, antes entra lo que dijo el servidor y después sale lo que hiciste
    const red = G.state === 'play' || G.state === 'pause' ? G.red : null;
    if (red && (!lan.running || starting)) return;
    const dt = Math.min(.05, raw), v = red ? 1 : G.vel || 1, m = Math.ceil(v);
    red?.recibe(G, dt);
    for (let i = 0; i < m; i++) G.update(dt * v / m);
    red?.envia(G, dt);
    draw();
    if (G.state === 'play' && document.visibilityState === 'visible' && raw < .4 && G.time > 3) { acc += raw; if (++n >= 100) { adapta(n / acc); acc = n = 0; } }
  });
}
boot().catch(e => { console.error(e); $('load').textContent = 'No se pudo cargar el juego. Recarga la página para intentarlo otra vez.'; });
