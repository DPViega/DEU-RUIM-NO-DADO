import { expect, test } from 'vitest';
import { TurnMachine, TIMES } from '../src/turn';

function setup(n = 3, rolls: number[] = []) {
  let t = 0;
  const queue = [...rolls];
  const m = new TurnMachine({
    now: () => t,
    rand: (min, max) => (queue.length ? queue.shift()! : min),
  });
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  ids.forEach((id) => m.addPlayer(id, id.toUpperCase()));
  m.start();
  return { m, ids, adv: (ms: number) => { t += ms; m.tick(); } };
}
const say = (m: TurnMachine, id: string, text = `ideia de ${id}`, cardIds: string[] = []) => m.submit(id, { text, cardIds });
const answerOf = (m: TurnMachine, text: string) => m.publicState().answers.find((a) => a.text === text)!.id;

test('write phase lasts 60s', () => {
  const { m, adv } = setup();
  expect(m.publicState().phase).toBe('write');
  adv(TIMES.write - 1);
  expect(m.publicState().phase).toBe('write');
  adv(1);
  expect(m.publicState().phase).not.toBe('write');
});

test('all submitted ends write early', () => {
  const { m, ids } = setup();
  ids.forEach((id) => say(m, id));
  expect(m.publicState().phase).toBe('vote');
});

test('answers hidden during write', () => {
  const { m, ids } = setup();
  say(m, ids[0]);
  expect(m.publicState().answers).toEqual([]);
  expect(m.publicState().doneIds).toEqual([ids[0]]);
});

test('cannot vote for own answer', () => {
  const { m, ids } = setup();
  ids.forEach((id) => say(m, id));
  expect(() => m.vote('p0', { answerId: answerOf(m, 'ideia de p0'), absurd: false })).toThrow('SELF_VOTE');
});

test('vote phase lasts 45s', () => {
  const { m, ids, adv } = setup();
  ids.forEach((id) => say(m, id));
  adv(TIMES.vote - 1);
  expect(m.publicState().phase).toBe('vote');
  adv(1);
  expect(m.publicState().phase).not.toBe('vote');
});

test('closes vote when remaining connected players voted', () => {
  const { m, ids } = setup();
  ids.forEach((id) => say(m, id));
  m.setConnected('p2', false);
  const a2 = answerOf(m, 'ideia de p2');
  m.vote('p0', { answerId: a2, absurd: false });
  m.vote('p1', { answerId: a2, absurd: false });
  expect(m.publicState().phase).toBe('reveal');
});

test('zero answers skips', () => {
  const { m, adv } = setup();
  adv(TIMES.write);
  const s = m.publicState();
  expect(s.phase).toBe('result');
  expect(s.winnerId).toBeNull();
  expect(s.layers).toEqual({ bridge: 'inteira', weather: 'limpo', npc: 'pato_calmo' });
});

test('single answer wins without vote', () => {
  const { m, adv } = setup();
  say(m, 'p1');
  adv(TIMES.write);
  const s = m.publicState();
  expect(s.phase).toBe('reveal');
  expect(s.answers.find((a) => a.id === s.winnerId)!.authorId).toBe('p1');
});

test('authors hidden until reveal', () => {
  const { m, ids } = setup();
  ids.forEach((id) => say(m, id));
  expect(m.publicState().answers.every((a) => a.authorId === undefined && a.votes === undefined)).toBe(true);
});

test('answers shuffled with random ids', () => {
  const { m, ids } = setup(3, [0, 0]);
  ids.forEach((id) => say(m, id));
  const s = m.publicState();
  expect(s.answers.map((a) => a.text)).not.toEqual(['ideia de p0', 'ideia de p1', 'ideia de p2']);
  for (const a of s.answers) expect(['0', '1', '2', '3']).not.toContain(a.id);
});

test('tie goes through tiebreak phase', () => {
  const { m, ids, adv } = setup(4);
  ids.forEach((id) => say(m, id));
  const a0 = answerOf(m, 'ideia de p0'), a1 = answerOf(m, 'ideia de p1');
  m.vote('p0', { answerId: a1, absurd: false });
  m.vote('p1', { answerId: a0, absurd: false });
  m.vote('p2', { answerId: a0, absurd: false });
  m.vote('p3', { answerId: a1, absurd: false });
  let s = m.publicState();
  expect(s.phase).toBe('tiebreak');
  expect([...s.tiedIds].sort()).toEqual([a0, a1].sort());
  adv(TIMES.tiebreak);
  s = m.publicState();
  expect(s.phase).toBe('reveal');
  expect([a0, a1]).toContain(s.winnerId);
});

test('tie broken among tied only', () => {
  const { m, ids, adv } = setup(4, [0, 0, 0, 1]);
  ids.forEach((id) => say(m, id));
  const a0 = answerOf(m, 'ideia de p0'), a1 = answerOf(m, 'ideia de p1'), a2 = answerOf(m, 'ideia de p2');
  m.vote('p0', { answerId: a1, absurd: false });
  m.vote('p1', { answerId: a0, absurd: false });
  m.vote('p2', { answerId: a0, absurd: false });
  m.vote('p3', { answerId: a1, absurd: false });
  adv(TIMES.tiebreak);
  const s = m.publicState();
  expect(s.winnerId).not.toBe(a2);
  expect([a0, a1]).toContain(s.winnerId);
});

function toRoll(opts: { absurdVotes: number; totalVotes: number; others?: number; cards?: string[]; thumbs?: boolean[]; text?: string }) {
  const n = 1 + opts.totalVotes + (opts.others ?? 0);
  const env = setup(n);
  const { m, ids } = env;
  say(m, 'p0', opts.text ?? 'vencedora', opts.cards ?? []);
  say(m, 'p1', 'outra');
  ids.slice(2).forEach((id) => say(m, id));
  const w = answerOf(m, opts.text ?? 'vencedora'), o = answerOf(m, 'outra');
  const voters = ids.slice(1);
  voters.forEach((id, i) => {
    if (i < opts.totalVotes) m.vote(id, { answerId: w, absurd: i < opts.absurdVotes });
    else m.vote(id, { answerId: answerOf(m, `ideia de p${Number(id.slice(1)) - 1}`), absurd: false });
  });
  m.vote('p0', { answerId: o, absurd: false });
  (opts.thumbs ?? []).forEach((used, i) => m.cardUsedVote(voters[i], used));
  env.adv(TIMES.reveal);
  return env;
}

test('absurd majority adds 4 to dc', () => {
  expect(toRoll({ absurdVotes: 2, totalVotes: 3 }).m.publicState().dc).toBe(16);
  expect(toRoll({ absurdVotes: 1, totalVotes: 3 }).m.publicState().dc).toBe(12);
});

test('absurd denominator is winner votes only', () => {
  expect(toRoll({ absurdVotes: 2, totalVotes: 2, others: 3 }).m.publicState().dc).toBe(16);
});

test('card bonus needs thumbs up majority', () => {
  const c = ['machado-cego'];
  expect(toRoll({ absurdVotes: 0, totalVotes: 3, cards: c, thumbs: [true, true, false] }).m.publicState().dc).toBe(10);
  expect(toRoll({ absurdVotes: 0, totalVotes: 3, cards: c, thumbs: [true, false, false] }).m.publicState().dc).toBe(12);
  expect(toRoll({ absurdVotes: 0, totalVotes: 3, cards: c, thumbs: [true, true, true], text: 'curamos o ferido' }).m.publicState().dc).toBe(12);
});

test('author cannot vote card used', () => {
  const { m } = toRoll({ absurdVotes: 0, totalVotes: 2 });
  expect(m.publicState().phase).toBe('roll');
  const env = setup(3);
  say(env.m, 'p0', 'x', ['machado-cego']); say(env.m, 'p1', 'y'); say(env.m, 'p2', 'z');
  const w = answerOf(env.m, 'x');
  env.m.vote('p1', { answerId: w, absurd: false });
  env.m.vote('p2', { answerId: w, absurd: false });
  env.m.vote('p0', { answerId: answerOf(env.m, 'y'), absurd: false });
  expect(env.m.publicState().phase).toBe('reveal');
  expect(() => env.m.cardUsedVote('p0', true)).toThrow('NOT_ALLOWED');
});

test('only winner can roll', () => {
  const { m } = toRoll({ absurdVotes: 0, totalVotes: 2 });
  expect(() => m.roll('p1')).toThrow('NOT_YOUR_ROLL');
});

test('roll 1 is disaster', () => {
  const { m } = toRoll({ absurdVotes: 0, totalVotes: 2 });
  (m as unknown as { opts: { rand: () => number } }).opts.rand = () => 1;
  m.roll('p0');
  const s = m.publicState();
  expect(s.roll).toBe(1);
  expect(s.outcome).toBe('disaster');
  expect(s.layers.bridge).toBe('quebrada');
});

test('winner scores 1 point per vote', () => {
  const { m } = toRoll({ absurdVotes: 0, totalVotes: 3 });
  expect(m.publicState().players.find((p) => p.id === 'p0')!.score).toBe(3);
});

test('narrate advances on its own, no gm', () => {
  const env = toRoll({ absurdVotes: 0, totalVotes: 2 });
  env.m.roll('p0');
  expect(env.m.publicState().phase).toBe('result');
  expect(env.m.publicState().narration).toBeTruthy();
  env.adv(TIMES.result);
  expect(env.m.publicState().phase).toBe('narrate');
  expect(env.m.publicState().lines.length).toBe(1); // um balão por vez
  while (env.m.publicState().phase === 'narrate') env.adv(60_000);
  expect(env.m.publicState().phase).toBe('write');
  expect(env.m.publicState().turn).toBe(2);
});

test('hand refills to 4 each turn', () => {
  const env = setup(3);
  say(env.m, 'p0', 'x', ['machado-cego', 'nuvem-em-pote']);
  expect(env.m.handOf('p0')).toHaveLength(2);
  env.adv(TIMES.write);          // 1 resposta: vence direto
  env.adv(TIMES.reveal);         // ninguém votou a carta
  env.m.roll('p0');
  env.adv(TIMES.result);
  env.m.skip();
  expect(env.m.handOf('p0')).toHaveLength(4);
});

test('skip only from narrate', () => {
  const env = setup(3);
  expect(() => env.m.skip()).toThrow('WRONG_PHASE');
});

test('roll auto-resolves when author does not roll', () => {
  const env = toRoll({ absurdVotes: 0, totalVotes: 2 });
  env.m.setConnected('p0', false);
  env.adv(TIMES.roll);
  expect(env.m.publicState().phase).toBe('result');
  expect(env.m.publicState().roll).not.toBeNull();
});

test('score hidden during tiebreak', () => {
  const { m, ids, adv } = setup(4);
  ids.forEach((id) => say(m, id));
  const a0 = answerOf(m, 'ideia de p0'), a1 = answerOf(m, 'ideia de p1');
  m.vote('p0', { answerId: a1, absurd: false });
  m.vote('p1', { answerId: a0, absurd: false });
  m.vote('p2', { answerId: a0, absurd: false });
  m.vote('p3', { answerId: a1, absurd: false });
  expect(m.publicState().players.every((p) => p.score === 0)).toBe(true);
  adv(TIMES.tiebreak);
  expect(m.publicState().players.some((p) => p.score === 2)).toBe(true);
});

test('reveal is short when winner has no card', () => {
  const env = toRollNoSkill();
  env.adv(TIMES.revealNoCard);
  expect(env.m.publicState().phase).toBe('roll');
  expect(() => env.m.cardUsedVote('p1', true)).toThrow('WRONG_PHASE');
});

function toRollNoSkill() {
  const env = setup(3);
  say(env.m, 'p0', 'x'); say(env.m, 'p1', 'y'); say(env.m, 'p2', 'z');
  const w = answerOf(env.m, 'x');
  env.m.vote('p1', { answerId: w, absurd: false });
  env.m.vote('p2', { answerId: w, absurd: false });
  env.m.vote('p0', { answerId: answerOf(env.m, 'y'), absurd: false });
  return env;
}

test('cannot play a card not in hand', () => {
  const env = setup(3);
  expect(() => say(env.m, 'p0', 'x', ['nao-existe'])).toThrow('CARD_NOT_IN_HAND');
});

test('cannot submit twice', () => {
  const env = setup(3);
  say(env.m, 'p0');
  expect(() => say(env.m, 'p0')).toThrow('ALREADY_DONE');
});

test('metrics emitted on next turn', () => {
  let t = 0; const got: unknown[] = [];
  const m = new TurnMachine({ now: () => t, rand: (min, max) => (max - min === 20 ? 15 : min), onMetrics: (x) => got.push(x) });
  ['p0', 'p1', 'p2'].forEach((id) => m.addPlayer(id, id));
  m.start();
  t = 5_000; say(m, 'p0', 'x', ['machado-cego']); say(m, 'p1', 'y'); say(m, 'p2', 'z');
  const w = answerOf(m, 'x');
  t = 9_000; m.vote('p1', { answerId: w, absurd: false }); m.vote('p2', { answerId: w, absurd: false });
  m.vote('p0', { answerId: answerOf(m, 'y'), absurd: false });
  m.cardUsedVote('p1', true); m.cardUsedVote('p2', true);
  t = 14_000; m.roll('p0');
  t = 16_000; m.tick();
  t = 30_000; m.skip();
  expect(got).toEqual([{ writeMs: 5_000, voteMs: 4_000, rollThinkMs: 5_000, systemWaitMs: 2_000, narrateMs: 14_000, cardUsed: true, master: 'rules', voice: false }]);
});

test('each turn has a situation', () => {
  const env = setup(3);
  const s1 = env.m.publicState();
  expect(s1.turn).toBe(1);
  expect(s1.prompt).toMatch(/Pato/);
});
