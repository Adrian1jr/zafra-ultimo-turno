import { networkInterfaces } from 'node:os';
import { Session, type Peer } from './session.ts';
import { MAX_PLAYERS, PROTOCOL, TICK_RATE } from '../shared/protocol.js';

export function portFrom(args: string[], env = process.env.PORT) {
  const flag = args.indexOf('--port');
  const raw = flag >= 0 ? args[flag + 1] : args.find(s => s.startsWith('--port='))?.slice(7) ?? env ?? '3000';
  if (!raw || !/^\d+$/.test(raw) || +raw < 1 || +raw > 65535) throw Error('Puerto inválido. Usa --port 3000 (1–65535).');
  return +raw;
}

export function start(assets: Map<string, string>) {
  const port = portFrom(process.argv.slice(2));
  const index = assets.get('/index.html');
  if (!index) throw Error('Falta dist/index.html. Ejecuta npm run build.');
  // build cambia con cada compilación. Una pestaña abierta antes de actualizar el servidor lo compara al reconectar y se recarga sola
  const html = Bun.file(index).text(), build = html.then(text => Bun.hash(text).toString(36));
  const page = Promise.all([html, build]).then(([text, id]) => text.replace('<head>', '<head><meta name="zafra-lan" content="' + PROTOCOL + '"><meta name="zafra-build" content="' + id + '">'));
  const session = new Session();
  const urls = [...new Set(Object.values(networkInterfaces()).flatMap(list =>
    (list ?? []).filter(i => !i.internal && i.family === 'IPv4').map(i => 'http://' + i.address + ':' + port)))];
  const status = () => session.players.size + '/' + MAX_PLAYERS + ' jugadores';
  type Connection = { peer: Peer, count: number, since: number };
  const server = Bun.serve<Connection>({
    port, hostname: '0.0.0.0',
    async fetch(req, server) {
      const url = new URL(req.url);
      if (url.pathname === '/lan') {
        const origin = req.headers.get('origin');
        if (origin && origin !== url.origin) return new Response('Origen inválido', { status: 403 });
        if (req.headers.get('sec-websocket-protocol') !== PROTOCOL) return new Response('Actualiza la página', { status: 426 });
        if (server.upgrade(req, {
          headers: { 'Sec-WebSocket-Protocol': PROTOCOL },
          data: { peer: { id: 0, ready: false, send() {} }, count: 0, since: Date.now() },
        })) return;
        return new Response('WebSocket requerido', { status: 400 });
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405 });
      if (url.pathname === '/status') return Response.json({ protocol: PROTOCOL, build: await build, players: session.players.size, running: !!session.match, map: session.map });
      if (url.pathname === '/' || url.pathname === '/index.html') {
        return new Response(await page, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
      }
      let path: string;
      try { path = decodeURIComponent(url.pathname); } catch { return new Response(null, { status: 400 }); }
      const asset = assets.get(path);
      if (!asset) return new Response('No encontrado', { status: 404 });
      return new Response(Bun.file(asset), { headers: { 'Cache-Control': 'no-cache' } });
    },
    websocket: {
      maxPayloadLength: 16384, idleTimeout: 60, sendPings: true,
      backpressureLimit: 512 * 1024, closeOnBackpressureLimit: true,
      open(ws) {
        const peer = ws.data.peer;
        peer.send = data => { ws.send(data); };
        if (!session.join(peer)) {
          ws.close(session.unavailable === 'busy' ? 4002 : 4001, session.unavailable ?? '');
          return;
        }
        console.log('+ J' + peer.id, ws.remoteAddress, status());
      },
      message(ws, data) {
        if (typeof data !== 'string') return;
        if (Date.now() - ws.data.since >= 1000) { ws.data.count = 0; ws.data.since = Date.now(); }
        if (++ws.data.count > 360) return;
        let packet: unknown;
        try { packet = JSON.parse(data); } catch { return; }
        const previous = session.match;
        session.receive(ws.data.peer, packet);
        if (session.match && previous !== session.match) console.log('Turno iniciado', session.map, status());
      },
      close(ws) {
        if (!ws.data.peer.id) return;
        session.leave(ws.data.peer);
        console.log('− J' + ws.data.peer.id, status());
      },
    },
  });
  console.log('ZAFRA · Servidor LAN · ' + status() + '\nAbre http://localhost:' + port);
  console.log(urls.length ? 'Comparte en tu red local\n' + urls.join('\n') : 'Sin dirección LAN. Comprueba la conexión de red.');
  console.log('Ctrl+C para detener el servidor.');
  let last = performance.now();
  const interval = setInterval(() => {
    const now = performance.now();
    last = Math.max(last, now - 150);
    while (now - last >= 1000 / TICK_RATE) {
      const active = session.match;
      session.step();
      if (active && !session.match) console.log('Turno terminado', status());
      last += 1000 / TICK_RATE;
    }
  }, 1000 / TICK_RATE);
  const stop = async () => {
    clearInterval(interval);
    console.log('Cerrando servidor…');
    await server.stop(true);
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}

export function launch(assets: Map<string, string>) {
  try { start(assets); }
  catch (error) {
    console.error('ZAFRA · No se pudo iniciar el servidor.', error instanceof Error ? error.message : error);
    console.error('Si el puerto está ocupado, prueba --port 3001.');
    process.exitCode = 1;
  }
}
