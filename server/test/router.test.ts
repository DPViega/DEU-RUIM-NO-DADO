import { expect, test } from 'vitest';
import type { Master, MasterInput, MasterOutput, Voice } from '@drnd/shared';
import { createRouter } from '../src/master/router';

const out: MasterOutput = { skill: 'persuasao', reason: 'x', outcomes: { success: { narration: 'ok', npcLine: '', layers: {} } } };
const input = { winner: { text: 'SEGREDO-DA-RESPOSTA' } } as unknown as MasterInput;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function setup(master: Partial<Master>, voice?: Partial<Voice>, caps = { tokens: 60_000, chars: 20_000 }) {
  const logs: Record<string, unknown>[] = [];
  const r = createRouter({
    room: 'ABCD',
    master: { name: 'fake', ...master } as Master,
    voice: voice ? ({ name: 'fakevoice', ...voice } as Voice) : null,
    log: (o) => logs.push(o),
    caps,
  });
  return { r, logs };
}

test('valid plan is accepted', async () => {
  const { r } = setup({ plan: async () => ({ output: out, tokensIn: 10, tokensOut: 5 }) });
  const got: MasterOutput[] = [];
  await r.plan(1, input, 1000, (_k, o) => got.push(o));
  expect(got[0].skill).toBe('persuasao');
  expect(r.stats().tokensIn).toBe(10);
});

test('timeout → accept never called, no throw', async () => {
  const { r, logs } = setup({ plan: async (_i, signal) => { await sleep(200); signal.throwIfAborted(); return { output: out, tokensIn: 0, tokensOut: 0 }; } });
  let called = false;
  await r.plan(1, input, 20, () => { called = true; });
  expect(called).toBe(false);
  expect(logs.at(-1)).toMatchObject({ msg: 'master_call', ok: false, reason: 'timeout' });
});

test('Zod-invalid output counts as failure', async () => {
  const { r, logs } = setup({ plan: async () => ({ output: { skill: 'voar' }, tokensIn: 1, tokensOut: 1 }) });
  let called = false;
  await r.plan(1, input, 1000, () => { called = true; });
  expect(called).toBe(false);
  expect(logs.at(-1)).toMatchObject({ ok: false, reason: 'invalid' });
});

test('3 failures → breaker, 4th call not made', async () => {
  let calls = 0;
  const { r } = setup({ plan: async () => { calls++; throw new Error('HTTP 429'); } });
  for (let i = 1; i <= 4; i++) await r.plan(i, input, 1000, () => {});
  expect(calls).toBe(3);
  expect(r.stats().degraded).toBe('breaker');
});

test('success resets the failure streak', async () => {
  let n = 0;
  const { r } = setup({ plan: async () => { n++; if (n % 3 === 0) return { output: out, tokensIn: 0, tokensOut: 0 }; throw new Error('x'); } });
  for (let i = 1; i <= 6; i++) await r.plan(i, input, 1000, () => {});
  expect(r.stats().degraded).toBe('none');
});

test('token cap reached → degraded cap, no more calls', async () => {
  let calls = 0;
  const { r } = setup({ plan: async () => { calls++; return { output: out, tokensIn: 40, tokensOut: 20 }; } }, undefined, { tokens: 100, chars: 100 });
  for (let i = 1; i <= 3; i++) await r.plan(i, input, 1000, () => {});
  expect(calls).toBe(2);
  expect(r.stats().degraded).toBe('cap');
});

test('voice chars count toward cap; over cap voice not called', async () => {
  let calls = 0;
  const { r } = setup({ plan: async () => ({ output: out, tokensIn: 0, tokensOut: 0 }) },
    { speak: async () => { calls++; return { clip: { hash: 'a'.repeat(64), ms: 1000 }, chars: 80 }; } }, { tokens: 1000, chars: 100 });
  const got: unknown[] = [];
  await r.speak(1, [{ speaker: 'narrador', text: 'x' }], (_k, c) => got.push(c));
  await r.speak(2, [{ speaker: 'narrador', text: 'x' }], (_k, c) => got.push(c));
  await r.speak(3, [{ speaker: 'narrador', text: 'x' }], (_k, c) => got.push(c));
  expect(calls).toBe(2);
  expect(got.at(-1)).toBeNull();
});

test('voice failure delivers null, never throws', async () => {
  const { r } = setup({ plan: async () => ({ output: out, tokensIn: 0, tokensOut: 0 }) }, { speak: async () => { throw new Error('down'); } });
  const got: unknown[] = [];
  await r.speak(1, [{ speaker: 'narrador', text: 'x' }], (_k, c) => got.push(c));
  expect(got).toEqual([null]);
});

test('log has no winner text', async () => {
  const { r, logs } = setup({ plan: async () => ({ output: out, tokensIn: 1, tokensOut: 1 }) });
  await r.plan(1, input, 1000, () => {});
  r.finish();
  expect(JSON.stringify(logs)).not.toContain('SEGREDO-DA-RESPOSTA');
  expect(logs.at(-1)).toMatchObject({ msg: 'match_cost' });
});

test('voice failures do not turn off text', async () => {
  let textCalls = 0;
  const { r } = setup({ plan: async () => { textCalls++; return { output: out, tokensIn: 0, tokensOut: 0 }; } },
    { speak: async () => { throw new Error('down'); } });
  for (let i = 1; i <= 4; i++) await r.speak(i, [{ speaker: 'narrador', text: 'x' }], () => {});
  await r.plan(5, input, 1000, () => {});
  expect(textCalls).toBe(1);
});

test('accept throwing is not a master failure and never escapes', async () => {
  const { r, logs } = setup({ plan: async () => ({ output: out, tokensIn: 0, tokensOut: 0 }) },
    { speak: async () => ({ clip: null, chars: 1 }) });
  await r.plan(1, input, 1000, () => { throw new Error('boom'); });
  await r.speak(1, [{ speaker: 'narrador', text: 'x' }], () => { throw new Error('boom'); });
  expect(logs.filter((l) => l.ok === false)).toHaveLength(0);
  expect(r.stats().degraded).toBe('none');
});
