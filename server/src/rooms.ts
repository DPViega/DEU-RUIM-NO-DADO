import { randomInt, randomUUID } from 'node:crypto';
import { hashToken, newToken } from './tokens';

export const MAX_PLAYERS = 6;
export const INACTIVITY_MS = 60 * 60_000;
export const MAX_ROOMS = 500;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export type Player = { id: string; name: string; tokenHash: string; socketId: string | null };
export type Room = { code: string; hostHash: string; players: Player[]; lastActive: number };

export class RoomError extends Error {}

export class RoomStore {
  private rooms = new Map<string, Room>();
  constructor(private now: () => number) {}

  create(): { code: string; hostToken: string } {
    if (this.rooms.size >= MAX_ROOMS) throw new RoomError('SERVER_FULL');
    let code: string;
    do code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
    while (this.rooms.has(code));
    const hostToken = newToken();
    this.rooms.set(code, { code, hostHash: hashToken(hostToken), players: [], lastActive: this.now() });
    return { code, hostToken };
  }

  get(code: string): Room | undefined { return this.rooms.get(code); }

  private must(code: string): Room {
    const r = this.rooms.get(code);
    if (!r) throw new RoomError('ROOM_NOT_FOUND');
    return r;
  }

  isHost(code: string, token: string): boolean {
    return this.rooms.get(code)?.hostHash === hashToken(token);
  }

  join(code: string, name: string, token?: string): { playerId: string; token: string } {
    const r = this.must(code);
    this.touch(code);
    if (token) {
      const p = r.players.find((x) => x.tokenHash === hashToken(token));
      if (p) return { playerId: p.id, token };
    }
    if (r.players.length >= MAX_PLAYERS) throw new RoomError('ROOM_FULL');
    const t = newToken();
    const p: Player = { id: randomUUID(), name, tokenHash: hashToken(t), socketId: null };
    r.players.push(p);
    return { playerId: p.id, token: t };
  }

  attach(code: string, token: string, socketId: string): { kickedSocketId?: string } {
    const p = this.must(code).players.find((x) => x.tokenHash === hashToken(token));
    if (!p) throw new RoomError('NOT_IN_ROOM');
    const old = p.socketId;
    p.socketId = socketId;
    this.touch(code);
    return old && old !== socketId ? { kickedSocketId: old } : {};
  }

  /** Solta o socket de todas as cadeiras que ele ocupa. */
  detach(socketId: string): { code: string; playerId: string }[] {
    const out: { code: string; playerId: string }[] = [];
    for (const r of this.rooms.values())
      for (const p of r.players)
        if (p.socketId === socketId) { p.socketId = null; out.push({ code: r.code, playerId: p.id }); }
    return out;
  }

  touch(code: string): void {
    const r = this.rooms.get(code);
    if (r) r.lastActive = this.now();
  }

  sweep(): string[] {
    const gone: string[] = [];
    for (const r of this.rooms.values()) {
      const live = r.players.some((p) => p.socketId !== null);
      if (!live && this.now() - r.lastActive >= INACTIVITY_MS) { this.rooms.delete(r.code); gone.push(r.code); }
    }
    return gone;
  }
}
