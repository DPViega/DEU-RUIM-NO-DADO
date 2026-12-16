import { expect, test } from 'vitest';
import { RoomStore } from '../src/rooms';
import { hashToken, newToken } from '../src/tokens';

const clock = () => { let t = 0; return { now: () => t, add: (ms: number) => { t += ms; } }; };
const MIN = 60_000;

test('tokens are 43-char base64url and hash is sha256 hex', () => {
  const t = newToken();
  expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(hashToken(t)).toMatch(/^[0-9a-f]{64}$/);
});

test('token is stored hashed', () => {
  const s = new RoomStore(clock().now);
  const { code, hostToken } = s.create();
  const { token } = s.join(code, 'Ana');
  const dump = JSON.stringify(s.get(code));
  expect(dump).not.toContain(token);
  expect(dump).not.toContain(hostToken);
});

test('join with same token returns same player', () => {
  const s = new RoomStore(clock().now);
  const { code } = s.create();
  const a = s.join(code, 'Ana');
  const b = s.join(code, 'Outro nome', a.token);
  expect(b.playerId).toBe(a.playerId);
  expect(s.get(code)!.players).toHaveLength(1);
});

test('same token replaces old socket', () => {
  const s = new RoomStore(clock().now);
  const { code } = s.create();
  const { token } = s.join(code, 'Ana');
  expect(s.attach(code, token, 's1').kickedSocketId).toBeUndefined();
  expect(s.attach(code, token, 's2').kickedSocketId).toBe('s1');
});

test('max 6 players', () => {
  const s = new RoomStore(clock().now);
  const { code } = s.create();
  for (let i = 0; i < 6; i++) s.join(code, `P${i}`);
  expect(() => s.join(code, 'P7')).toThrow('ROOM_FULL');
});

test('unknown room', () => {
  const s = new RoomStore(clock().now);
  expect(() => s.join('ZZZZ', 'Ana')).toThrow('ROOM_NOT_FOUND');
});

test('room code is 4 letters without I or O', () => {
  const s = new RoomStore(clock().now);
  for (let i = 0; i < 50; i++) expect(s.create().code).toMatch(/^[A-HJ-NP-Z]{4}$/);
});

test('host token check', () => {
  const s = new RoomStore(clock().now);
  const { code, hostToken } = s.create();
  expect(s.isHost(code, hostToken)).toBe(true);
  expect(s.isHost(code, newToken())).toBe(false);
});

test('inactivity sweep', () => {
  const c = clock();
  const s = new RoomStore(c.now);
  const { code } = s.create();
  c.add(59 * MIN);
  expect(s.sweep()).toEqual([]);
  c.add(1 * MIN);
  expect(s.sweep()).toEqual([code]);

  const r2 = s.create().code;
  c.add(30 * MIN); s.touch(r2);
  c.add(59 * MIN); expect(s.sweep()).toEqual([]);
  c.add(1 * MIN); expect(s.sweep()).toEqual([r2]);
});

test('sweep keeps rooms with connected players', () => {
  const c = clock();
  const s = new RoomStore(c.now);
  const { code } = s.create();
  const { token } = s.join(code, 'Ana');
  s.attach(code, token, 's1');
  c.add(2 * 60 * MIN);
  expect(s.sweep()).toEqual([]);
  s.detach('s1');
  expect(s.sweep()).toEqual([code]);
});

test('detach frees every seat of a socket', () => {
  const s = new RoomStore(clock().now);
  const a = s.create().code, b = s.create().code;
  s.attach(a, s.join(a, 'Ana').token, 'x');
  s.attach(b, s.join(b, 'Ana').token, 'x');
  expect(s.detach('x')).toHaveLength(2);
});
