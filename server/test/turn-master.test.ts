import { expect, test } from 'vitest';
import type { MasterInput, MasterOutput } from '@drnd/shared';
import { TurnMachine, TIMES, type TurnMetrics } from '../src/turn';

const band = (narration: string, layers: Record<string, string> = {}) => ({ narration, npcLine: 'Quack!', layers });
const all = (n: string, layers: Record<string, string> = {}) =>
  Object.fromEntries(['critical', 'full', 'success', 'cost', 'fail', 'disaster'].map((o) => [o, band(n, layers)])) as MasterOutput['outcomes'];

function game(roll = 15) {
  let t = 0;
  const asked: { key: number; input: MasterInput }[] = [];
  const voices: { key: number; text: string }[] = [];
  const metrics: TurnMetrics[] = [];
  const m = new TurnMachine({
    now: () => t,
    rand: (min, max) => (max - min === 20 ? roll : min),
    requestPlan: (key, input) => asked.push({ key, input }),
    requestVoice: (key, text) => voices.push({ key, text }),
    onMetrics: (x) => metrics.push(x),
  });
  ['p0', 'p1', 'p2'].forEach((id, i) => m.addPlayer(id, ['Filipe', 'Ana', 'Beto'][i]));
  m.start();
  m.submit('p0', { text: 'olho sedutor', cardIds: [] });
  m.submit('p1', { text: 'y', cardIds: [] });
  m.submit('p2', { text: 'z', cardIds: [] });
  const id = (txt: string) => m.publicState().answers.find((a) => a.text === txt)!.id;
  m.vote('p1', { answerId: id('olho sedutor'), absurd: false });
  m.vote('p2', { answerId: id('olho sedutor'), absurd: false });
  m.vote('p0', { answerId: id('y'), absurd: false });
  return { m, asked, voices, metrics, adv: (ms: number) => { t += ms; m.tick(); }, at: (ms: number) => { t = ms; } };
}

test('turn runs with no GM', () => {
  const g = game();
  expect(g.m.publicState().phase).toBe('reveal');
  g.adv(TIMES.revealNoCard);
  expect(g.m.publicState().phase).toBe('roll');
  expect(g.m.publicState().skill).toBe('persuasao');
  g.m.roll('p0');
  g.adv(TIMES.result);
  while (g.m.publicState().phase === 'narrate') g.adv(60_000);
  expect(g.m.publicState().phase).toBe('write');
});

test('plan before lock changes skill', () => {
  const g = game();
  g.m.acceptPlan(g.asked[0].key, { skill: 'enganacao', reason: 'fingiu', outcomes: all('IA narra') });
  g.adv(TIMES.revealNoCard);
  expect(g.m.publicState().skill).toBe('enganacao');
  g.m.roll('p0');
  expect(g.m.publicState().narration).toBe('IA narra');
});

test('late plan keeps locked skill', () => {
  const g = game();
  g.adv(TIMES.revealNoCard);
  g.m.acceptPlan(g.asked[0].key, { skill: 'enganacao', reason: 'fingiu', outcomes: all('IA atrasada') });
  expect(g.m.publicState().skill).toBe('persuasao');
  g.m.roll('p0');
  expect(g.m.publicState().skill).toBe('persuasao');
  expect(g.m.publicState().narration).toBe('IA atrasada');
});

test('stale plan ignored', () => {
  const g = game();
  g.m.acceptPlan(g.asked[0].key - 1, { skill: 'enganacao', reason: 'x', outcomes: all('velha') });
  g.adv(TIMES.revealNoCard);
  expect(g.m.publicState().skill).toBe('persuasao');
  g.m.roll('p0');
  const before = g.m.publicState().narration;
  g.m.acceptPlan(g.asked[0].key, { skill: 'enganacao', reason: 'x', outcomes: all('depois do dado') });
  expect(g.m.publicState().narration).toBe(before);
  expect(before).not.toBe('depois do dado');
});

test('layers outside catalog dropped, server layers win', () => {
  const g = game(1); // 1 natural: desastre quebra a ponte
  g.m.acceptPlan(g.asked[0].key, { skill: 'persuasao', reason: 'x', outcomes: all('caos', { bridge: 'inteira', weather: 'arco-iris' }) });
  g.adv(TIMES.revealNoCard);
  g.m.roll('p0');
  const l = g.m.publicState().layers;
  expect(l.bridge).toBe('quebrada');
  expect(l.weather).not.toBe('arco-iris');
});

test('AI layer allowed when server did not touch it', () => {
  const g = game(15);
  g.m.acceptPlan(g.asked[0].key, { skill: 'persuasao', reason: 'x', outcomes: all('chove', { weather: 'chuva' }) });
  g.adv(TIMES.revealNoCard);
  g.m.roll('p0');
  expect(g.m.publicState().layers.weather).toBe('chuva');
});

test('requestPlan input has hero names only', () => {
  const g = game();
  const json = JSON.stringify(g.asked[0].input);
  for (const real of ['Filipe', 'Ana', 'Beto']) expect(json).not.toContain(real);
  expect(g.asked[0].input.winner.hero).toBe('Grik');
});

test('metrics split author thinking from system wait', () => {
  const g = game();
  g.at(1_000); g.adv(TIMES.revealNoCard);      // rolagem abre em 6 s
  g.at(14_000); g.m.roll('p0');                 // autor pensou 8 s
  g.at(16_000); g.m.acceptVoice(g.voices[0].key, { hash: 'a'.repeat(64), ms: 4_000 }); // voz 2 s depois do texto
  g.m.tick();                                   // resultado acaba em 16 s
  g.m.skip();
  expect(g.metrics[0].rollThinkMs).toBe(8_000);
  expect(g.metrics[0].systemWaitMs).toBe(8_000); // revelação sem carta 6 s (abriu em t=0) + resultado 2 s; voz chegou junto com a narração
  expect(g.metrics[0].voice).toBe(true);
});

test('voice never arriving counts the voice timeout and turn still advances', () => {
  const g = game();
  g.adv(TIMES.revealNoCard);
  g.m.roll('p0');
  g.adv(TIMES.result);
  while (g.m.publicState().phase === 'narrate') g.adv(60_000);
  expect(g.m.publicState().phase).toBe('write');
  expect(g.metrics[0].systemWaitMs).toBe(5_000 + 2_000 + 4_000); // voz nunca veio: conta até o prazo dela
});

test('voice audio extends narration', () => {
  const g = game();
  g.adv(TIMES.revealNoCard);
  g.m.roll('p0');
  g.adv(TIMES.result);
  g.m.acceptVoice(g.voices[0].key, { hash: 'b'.repeat(64), ms: 30_000 });
  g.adv(20_000);
  expect(g.m.publicState().phase).toBe('narrate');
  expect(g.m.publicState().audioHash).toBe('b'.repeat(64));
});

test('voice arriving during result is not cut short', () => {
  const g = game();
  g.adv(TIMES.revealNoCard);
  g.m.roll('p0');
  g.m.acceptVoice(g.voices[0].key, { hash: 'c'.repeat(64), ms: 30_000 });
  g.adv(TIMES.result);
  g.adv(25_000);
  expect(g.m.publicState().phase).toBe('narrate');
});

test('invalid external plan is dropped', () => {
  const g = game();
  g.m.acceptPlan(g.asked[0].key, { skill: 'voar', reason: 'x'.repeat(500), outcomes: {} } as never);
  g.adv(TIMES.revealNoCard);
  expect(g.m.publicState().skill).toBe('persuasao');
});
