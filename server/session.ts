import { MAX_PLAYERS, SNAPSHOT_RATE, TICK_RATE } from '../shared/protocol.js';
import { Match } from './match.js';

export interface Peer {
  id: number;
  ready: boolean;
  send: (message: string) => void;
}
export class Session {
  readonly players = new Map<number, Peer>();
  map: 'ingenio' | 'casa' = 'ingenio';
  match: Match | null = null;
  private tick = 0;
  private pausa = '';

  get host() { return this.players.keys().next().value; }
  get unavailable() { return this.match ? 'busy' : this.players.size >= MAX_PLAYERS ? 'full' : null; }
  private broadcast(message: object) {
    const data = JSON.stringify(message);
    for (const peer of this.players.values()) peer.send(data);
  }
  private roster() {
    this.broadcast({ t: 'lobby', host: this.host, map: this.map, running: !!this.match,
      players: [...this.players.values()].map(({ id, ready }) => ({ id, ready })) });
  }
  join(peer: Peer) {
    if (this.unavailable) return false;
    let id = 1;
    while (this.players.has(id)) id++;
    peer.id = id;
    peer.ready = false;
    this.players.set(id, peer);
    peer.send(JSON.stringify({ t: 'welcome', id }));
    this.roster();
    return true;
  }
  leave(peer: Peer) {
    if (this.players.get(peer.id) !== peer) return;
    this.players.delete(peer.id);
    this.match?.remove(peer.id);
    if (!this.players.size) {
      this.match = null;
      this.map = 'ingenio';
    }
    this.roster();
  }
  receive(peer: Peer, packet: unknown) {
    if (this.players.get(peer.id) !== peer || !packet || typeof packet !== 'object') return;
    const msg = packet as Record<string, unknown>;
    if (this.match) {
      if (msg.t === 'input') this.match.input(peer.id, msg.d);
      if (msg.t === 'pause') this.match.pause(peer.id, msg.orders);
      if (msg.t === 'restart' && peer.id === this.host) this.begin();
      return;
    }
    if (msg.t === 'ready' && typeof msg.ready === 'boolean' && msg.map === this.map) {
      peer.ready = msg.ready;
      this.roster();
    }
    if (peer.id !== this.host) return;
    if (msg.t === 'map' && (msg.map === 'casa' || msg.map === 'ingenio') && msg.map !== this.map) {
      this.map = msg.map;
      for (const p of this.players.values()) p.ready = false;
      this.roster();
    }
    if (msg.t === 'start' && this.players.size >= 2 && [...this.players.values()].every(p => p.ready)) this.begin();
  }
  private begin() {
    this.match = new Match(this.map, this.players.keys());
    this.tick = 0;
    this.pausa = '';
    this.broadcast({ t: 'start', map: this.map });
  }
  step() {
    const game = this.match;
    if (!game) return;
    // Con todos en pausa no corre nada: ni zombies ni relojes. Sigue en cuanto alguien vuelva
    const paused = game.pausados, total = game.players.size;
    if (this.pausa !== `${paused}/${total}`) {
      if (paused || this.pausa) this.broadcast({ t: 'pause', paused, total });
      this.pausa = `${paused}/${total}`;
    }
    if (paused === total) return;
    game.tick(1 / TICK_RATE);
    if (++this.tick % (TICK_RATE / SNAPSHOT_RATE) === 0) this.broadcast(game.snapshot());
    if (!game.over) return;
    this.broadcast({ t: 'end', round: game.round, results: [...game.players.values()].map(
      ({ id, kills, earned, heads }) => ({ id, kills, earned, heads })) });
    this.match = null;
    for (const peer of this.players.values()) peer.ready = false;
    this.roster();
  }
}
