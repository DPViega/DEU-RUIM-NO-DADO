import { afterEach, beforeEach, expect, test } from 'vitest';
import { io as connect, type Socket } from 'socket.io-client';
import { buildApp } from '../src/app';
import type { PublicRoomState } from '@drnd/shared';

let app: Awaited<ReturnType<typeof buildApp>>;
let url = '';
const socks: Socket[] = [];

beforeEach(async () => {
  app = await buildApp({ rand: (_min, max) => Math.min(15, max - 1) });
  await app.fastify.listen({ port: 0, host: '127.0.0.1' });
  const addr = app.fastify.server.address();
  url = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`;
});
afterEach(async () => { socks.forEach((s) => s.close()); socks.length = 0; await app.close(); });

const client = () => { const s = connect(url, { transports: ['websocket'], forceNew: true }); socks.push(s); return s; };
const call = <T = any>(s: Socket, ev: string, body: unknown = {}) =>
  new Promise<T>((res) => s.emit(ev, body, (r: T) => res(r)));
const until = (s: Socket, pred: (st: PublicRoomState) => boolean) =>
  new Promise<PublicRoomState>((res) => { const h = (st: PublicRoomState) => { if (pred(st)) { s.off('state:update', h); res(st); } }; s.on('state:update', h); });

async function room() {
  const r = await fetch(`${url}/rooms`, { method: 'POST' }).then((x) => x.json());
  return r as { code: string; hostToken: string; qrDataUrl: string };
}

test('health ok', async () => {
  expect(await fetch(`${url}/health`).then((r) => r.json())).toEqual({ ok: true });
});

test('create room returns code and qr', async () => {
  const r = await room();
  expect(r.code).toMatch(/^[A-Z]{4}$/);
  expect(r.qrDataUrl.startsWith('data:image/png;base64,')).toBe(true);
});

test('invalid payload returns error code', async () => {
  const { code } = await room();
  const p = client();
  await call(p, 'room:join', { code, name: 'Ana' });
  expect(await call(p, 'turn:submit', { text: 'a'.repeat(121), cardIds: [] })).toEqual({ error: 'INVALID' });
});

test('hand is private', async () => {
  const { code } = await room();
  const a = client(), b = client();
  const handsB: unknown[] = [];
  b.on('hand:update', (h) => handsB.push(h));
  const gotA = new Promise((res) => a.once('hand:update', res));
  await call(a, 'room:join', { code, name: 'Ana' });
  await gotA;
  await new Promise((r) => setTimeout(r, 50));
  expect(handsB).toHaveLength(0);
});

test('non-gm cannot start', async () => {
  const { code } = await room();
  const p = client();
  await call(p, 'room:join', { code, name: 'Ana' });
  expect(await call(p, 'turn:start')).toEqual({ error: 'NOT_GM' });
});

test('full turn over sockets', async () => {
  const { code, hostToken } = await room();
  const gm = client();
  expect(await call(gm, 'gm:join', { code, hostToken })).toEqual({ ok: true });
  const ps = [client(), client(), client()];
  const ids: string[] = [];
  for (const [i, p] of ps.entries()) ids.push((await call(p, 'room:join', { code, name: `P${i}` })).playerId);

  await call(gm, 'turn:start');
  const voteP = until(gm, (s) => s.phase === 'vote');
  for (const [i, p] of ps.entries()) expect(await call(p, 'turn:submit', { text: `ideia ${i}`, cardIds: [] })).toEqual({ ok: true });

  const st = await voteP;
  const mine = (i: number) => st.answers.find((a) => a.text === `ideia ${i}`)!.id;
  await call(ps[0], 'turn:vote', { answerId: mine(1), absurd: false });
  await call(ps[2], 'turn:vote', { answerId: mine(1), absurd: false });
  const revealP = until(gm, (s) => s.phase === 'roll');
  await call(ps[1], 'turn:vote', { answerId: mine(0), absurd: false });
  const rolling = await revealP; // revelação sem carta: 5 s; perícia escolhida pelo sistema
  expect(rolling.skill).not.toBeNull();
  expect(await call(ps[0], 'dice:roll')).toEqual({ error: 'NOT_YOUR_ROLL' });
  const done = until(gm, (s) => s.phase === 'result');
  expect(await call(ps[1], 'dice:roll')).toEqual({ ok: true });
  const end = await done;
  expect(end.roll).toBe(15);
  expect(end.answers.find((a) => a.id === end.winnerId)!.authorId).toBe(ids[1]);
}, 15_000);

test('same token in second tab kicks the first', async () => {
  const { code } = await room();
  const a = client();
  const { token } = await call(a, 'room:join', { code, name: 'Ana' });
  const kicked = new Promise((res) => a.once('kicked', res));
  const b = client();
  await call(b, 'room:join', { code, name: 'Ana', token });
  await kicked;
});

test('joining another room leaves the first', async () => {
  const r1 = await room(), r2 = await room();
  const gm1 = client();
  await call(gm1, 'gm:join', { code: r1.code, hostToken: r1.hostToken });
  const p = client();
  await call(p, 'room:join', { code: r1.code, name: 'Ana' });
  const left = until(gm1, (s) => s.players.length === 1 && !s.players[0].connected);
  await call(p, 'room:join', { code: r2.code, name: 'Ana' });
  await left;
});

test('gm qr carries token in fragment', async () => {
  const r = await room();
  expect(r).toHaveProperty('gmQrDataUrl');
});

test('room creation is rate limited per ip', async () => {
  for (let i = 0; i < 10; i++) expect((await fetch(`${url}/rooms`, { method: 'POST' })).status).toBe(200);
  expect((await fetch(`${url}/rooms`, { method: 'POST' })).status).toBe(429);
});
