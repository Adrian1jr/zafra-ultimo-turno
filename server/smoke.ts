import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { PROTOCOL } from '../shared/protocol.js';

const platform = process.platform === 'win32' ? 'windows' : process.platform;
const binary = resolve(import.meta.dir, '../release/zafra-' + platform + '-' + process.arch + (platform === 'windows' ? '.exe' : ''));
const port = 31000 + Math.floor(Math.random() * 20000);
const base = 'http://127.0.0.1:' + port;
const child = Bun.spawn([binary, '--port', String(port)], { cwd: tmpdir(), stdout: 'inherit', stderr: 'inherit' });
const sockets: WebSocket[] = [];
async function until(ok: () => boolean | Promise<boolean>, name: string) {
  for (let i = 0; i < 200; i++) {
    if (child.exitCode != null) throw Error('El servidor terminó antes de tiempo');
    if (await ok()) return;
    await Bun.sleep(50);
  }
  throw Error('Tiempo agotado: ' + name);
}

try {
  await until(async () => {
    try { return (await fetch(base + '/status')).ok; } catch { return false; }
  }, 'arranque');
  const index = await (await fetch(base)).text();
  assert.ok(index.includes('name="zafra-lan" content="' + PROTOCOL + '"'));
  const { build } = await (await fetch(base + '/status')).json() as { build: string };
  assert.ok(build && index.includes('name="zafra-build" content="' + build + '"'));
  const dist = resolve(import.meta.dir, '../dist');
  for (const path of new Bun.Glob('**/*').scanSync({ cwd: dist, onlyFiles: true })) {
    if (path === 'index.html') continue;
    const response = await fetch(base + '/' + path.replaceAll('\\', '/'));
    assert.equal(response.status, 200, path);
    if (path.endsWith('.js')) assert.match(response.headers.get('content-type') || '', /javascript/);
    assert.ok(Buffer.from(await response.arrayBuffer()).equals(await Bun.file(resolve(dist, path)).bytes()), path);
  }
  assert.equal((await fetch(base + '/package.json')).status, 404);
  const ids: number[] = [], ready: boolean[] = [], rounds: number[] = [];
  for (let i = 0; i < 4; i++) {
    const ws = new WebSocket(base.replace('http:', 'ws:') + '/lan', PROTOCOL);
    sockets.push(ws);
    ws.onmessage = event => {
      const msg = JSON.parse(event.data);
      if (msg.t === 'welcome') ids[i] = msg.id;
      if (msg.t === 'lobby') ready[i] = msg.players.length === 4 && msg.players.every((p: {ready: boolean}) => p.ready);
      if (msg.t === 'state') rounds[i] = msg.round;
    };
    await until(() => !!ids[i], 'conexión');
  }
  const send = (ws: WebSocket, msg: object) => ws.send(JSON.stringify(msg));
  sockets.forEach(ws => send(ws, { t: 'ready', map: 'ingenio', ready: true }));
  await until(() => ready.filter(Boolean).length === 4, 'confirmación');
  send(sockets[0], { t: 'start' });
  await until(() => rounds.filter(n => n === 1).length === 4, 'primer turno');
  sockets[0].close();
  await until(async () => {
    const result = await (await fetch(base + '/status')).json() as { running: boolean, players: number };
    return result.running && result.players === 3;
  }, 'salida del anfitrión');
  console.log('OK · archivos integrados, cuatro jugadores, primer turno y desconexión');
} finally {
  for (const ws of sockets) ws.close();
  child.kill();
  await child.exited;
}
