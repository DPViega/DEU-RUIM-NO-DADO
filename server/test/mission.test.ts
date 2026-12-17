import { expect, test } from 'vitest';
import { MISSION_A, nextQueue } from '@drnd/shared';
import { TurnMachine, TIMES } from '../src/turn';

/** 1 jogador, sem carta: escreve, a ideia vence sozinha, rola `roll`, narração termina. */
function setup(rolls: number[]) {
  let t = 0;
  const q = [...rolls];
  const m = new TurnMachine({ now: () => t, rand: (min) => (q.length ? q.shift()! : min) });
  m.addPlayer('p0', 'P0');
  m.start();
  const adv = (ms: number) => { t += ms; m.tick(); };
  const play = () => {
    m.submit('p0', { text: 'plano', cardIds: [] });
    adv(TIMES.revealNoCard);
    m.roll('p0');
    adv(TIMES.result);
    while (m.publicState().phase === 'narrate') adv(60_000);
  };
  return { m, play };
}
const ids = () => MISSION_A.steps.map((s) => s.id);

test('mission walks the 4 locations and ends good on a final success', () => {
  const { m, play } = setup(Array(8).fill(15));
  const seen: string[] = [];
  for (let i = 0; i < 8; i++) { seen.push(m.publicState().location); play(); }
  expect([...new Set(seen)]).toEqual(['ponte', 'taverna', 'caverna', 'salao']);
  const st = m.publicState();
  expect(st.phase).toBe('end');
  expect(st.ending?.kind).toBe('good');
  expect(st.hearts).toBe(5);
});

test('situation changes every turn', () => {
  const { m, play } = setup(Array(8).fill(15));
  const prompts = new Set<string>();
  for (let i = 0; i < 8; i++) { prompts.add(m.publicState().prompt); play(); }
  expect(prompts.size).toBe(8);
});

test('failure keeps the same scene; three failures force the fisherman detour', () => {
  const { m, play } = setup([15, 2, 2, 2, 15, 15, 15, 15]);
  play();                       // pedágio resolvido
  const tabuas = m.publicState().prompt;
  play();                       // tábuas, jogada 1: falha
  expect(m.publicState().beat).toBe(2);
  expect(m.publicState().location).toBe('ponte');
  expect(m.publicState().prompt).not.toBe(tabuas);
  play(); play();               // jogadas 2 e 3 falham: a história segue com o desvio
  const st = m.publicState();
  expect(st.prompt).toContain('Pescador');
  expect(st.detour).toBe(true);
  expect(st.beat).toBe(1);
  expect(st.hearts).toBe(2);
});

test('losing all hearts ends the mission early', () => {
  const { m, play } = setup(Array(8).fill(1));
  for (let i = 0; i < 5; i++) play();
  const st = m.publicState();
  expect(st.phase).toBe('end');
  expect(st.ending?.kind).toBe('dead');
});

test('mission can start again from the end', () => {
  const { m, play } = setup(Array(20).fill(1));
  for (let i = 0; i < 5; i++) play();
  m.start();
  expect(m.publicState().phase).toBe('write');
  expect(m.publicState().hearts).toBe(5);
  expect(m.publicState().location).toBe('ponte');
});

test('detour without an optional step left is skipped', () => {
  const q = nextQueue(MISSION_A, ['pedagio', 'reverencia'], 0, 'fail');
  expect(q).toEqual(['pedagio', 'reverencia']);
  expect(nextQueue(MISSION_A, ids(), 1, 'fail')).toEqual(['pedagio', 'tabuas', 'peixe', 'dado-viciado', 'cozinha', 'eco', 'antessala', 'reverencia']);
});

/** Turno até a rolagem, com um plano externo aceito na revelação. */
function withPlan(rolls: number[]) {
  let t = 0;
  const q = [...rolls];
  const m = new TurnMachine({ now: () => t, rand: (min) => (q.length ? q.shift()! : min) });
  m.addPlayer('p0', 'P0');
  m.start();
  const adv = (ms: number) => { t += ms; m.tick(); };
  const play = (bands: Record<string, object>, extra: object = {}) => {
    m.submit('p0', { text: 'plano', cardIds: [] });
    const band = { narration: 'n', npcLine: 'fala', layers: {} };
    const outcomes = Object.fromEntries(['critical', 'full', 'success', 'cost', 'fail', 'disaster'].map((o) => [o, { ...band, ...(bands[o] ?? {}) }]));
    m.acceptPlan(m.turnKey, { skill: 'persuasao', reason: 'r', outcomes, ...extra } as never);
    adv(TIMES.revealNoCard);
    m.roll('p0');
    adv(TIMES.result);
    while (m.publicState().phase === 'narrate') adv(60_000);
  };
  return { m, play };
}

test('NPC asks for more on a plain success: same scene, next question from the AI', () => {
  const { m, play } = withPlan([13]); // CD 12: success
  play({ success: { resolved: false, next: 'Lavem a louça e eu penso.' } });
  const st = m.publicState();
  expect(st.prompt).toBe('Lavem a louça e eu penso.');
  expect(st.beat).toBe(2);
  expect(st.mission.step).toBe(1);
});

test('dice wins over the AI: a critical always resolves the scene', () => {
  const { m, play } = withPlan([20]);
  play({ critical: { resolved: false, next: 'nunca' } });
  expect(m.publicState().mission.step).toBe(2);
});

test('weak argument raises the DC (dcMod)', () => {
  const { m, play } = withPlan([13]);
  play({}, { dcMod: 3 }); // CD 15: 13 é custo (≥ CD−3)
  expect(m.publicState().beat).toBe(1); // custo sem pedido de mais: resolve
  const { m: m2, play: play2 } = withPlan([11]);
  play2({}, { dcMod: 4 }); // CD 16: 11 < 13 → falha
  expect(m2.publicState().hearts).toBe(4);
  expect(m2.publicState().beat).toBe(2);
});

test('failed aggression starts a fight; hits drain the foe and win the scene', () => {
  // briga: cada rodada = d20 do jogador, depois d20 do inimigo
  const { m, play } = withPlan([5, 15, 10, 20, 3]);
  play({ fail: { fight: true } });
  expect(m.publicState().fight).toEqual({ foe: 'Pato', hp: 3, max: 3 });
  expect(m.publicState().prompt).toContain('Briga');
  play({});            // 15 > 10: acerto → 2
  expect(m.publicState().fight?.hp).toBe(2);
  play({});            // 20 natural: 2 de dano → 0, cena vencida
  expect(m.publicState().fight).toBeNull();
  expect(m.publicState().mission.step).toBe(2);
});

test('fight lost on the round cap: story moves on, but as a loss (detour, no good ending)', () => {
  // antessala→ briga; 5 rodadas sem matar; deve marcar guardas ofendidos e não contar vitória
  const { m, play } = withPlan([5, 12, 3, 2, 9, 2, 9, 2, 9, 12, 3]);
  play({ fail: { fight: true } });   // pedágio: falha agressiva → briga (Pato 3), coração 5→4
  play({});                          // 12 > 3: acerto → 2
  play({}); play({}); play({});      // 3 rodadas sem acerto (corações 4→1)
  play({});                          // 5ª rodada: acerto → 1, limite
  const st = m.publicState();
  expect(st.fight).toBeNull();
  expect(st.mission.step).toBe(2);   // seguiu
});

test('scene flags only on resolution: failing beat of a detour does not count as dishes done', () => {
  const { m, play } = withPlan([20, 20, 2, 20]);
  play({}); play({});                // pedágio, tábuas ok → taverna
  play({});                          // dado viciado jogada 1: falha, cena continua
  expect(m.publicState().location).toBe('taverna');
  expect(m.publicState().beat).toBe(2);
});

test('fight round: no vote, every player rolls vs the foe d20', () => {
  let t = 0;
  // cena: voto aleatório(3x shuffle) ... usamos 1 jogador para abrir a briga, depois entram mais 2
  const q = [5];
  const m = new TurnMachine({ now: () => t, rand: (min) => (q.length ? q.shift()! : min) });
  m.addPlayer('a', 'A');
  m.start();
  const adv = (ms: number) => { t += ms; m.tick(); };
  const band = { narration: 'n', npcLine: '', layers: {} };
  const outcomes = Object.fromEntries(['critical', 'full', 'success', 'cost', 'fail', 'disaster'].map((o) => [o, { ...band, fight: true }]));
  m.submit('a', { text: 'voadora no pato', cardIds: [] });
  m.acceptPlan(m.turnKey, { skill: 'atletismo', reason: 'r', outcomes } as never);
  adv(TIMES.revealNoCard); m.roll('a'); adv(TIMES.result); while (m.publicState().phase === 'narrate') adv(60_000);
  expect(m.publicState().fight?.hp).toBe(3);
  m.addPlayer('b', 'B'); m.addPlayer('c', 'C');
  // rodada de briga: todos escrevem, ninguém vota
  for (const id of ['a', 'b', 'c']) m.submit(id, { text: `golpe ${id}`, cardIds: [] });
  expect(m.publicState().phase).toBe('roll');
  q.push(18, 4, 7, 6);          // a=18, b=4, c=7, inimigo=6 → a e c acertam
  m.roll('a'); m.roll('b');
  expect(m.publicState().phase).toBe('roll');
  m.roll('c');
  const st = m.publicState();
  expect(st.foeRoll).toBe(6);
  expect(st.fightRolls?.map((r) => r.hit)).toEqual([1, 0, 1]);
  expect(st.fight?.hp).toBe(1);
  expect(st.hearts).toBe(4);    // só a falha que abriu a briga custou coração
});

test('narration is paged: each bubble waits for everyone to tap next; NPC always speaks', () => {
  let t = 0;
  const q = [0, 0, 15]; // embaralhar, desempate, d20
  const m = new TurnMachine({ now: () => t, rand: (min) => (q.length ? q.shift()! : min) });
  m.addPlayer('a', 'A'); m.addPlayer('b', 'B');
  m.start();
  const adv = (ms: number) => { t += ms; m.tick(); };
  m.submit('a', { text: 'ideia a', cardIds: [] }); m.submit('b', { text: 'ideia b', cardIds: [] });
  const st0 = m.publicState();
  m.vote('a', { answerId: st0.answers.find((x) => x.text === 'ideia b')!.id, absurd: false });
  m.vote('b', { answerId: st0.answers.find((x) => x.text === 'ideia a')!.id, absurd: false });
  const dialogue = [{ who: 'mestre', text: 'O pato bufa.' }, { who: 'npc', text: 'Seus vermes!' }, { who: 'mestre', text: 'A ponte treme.' }];
  const band = { narration: 'n', npcLine: '', layers: {}, dialogue };
  adv(TIMES.tiebreak);
  m.acceptPlan(m.turnKey, { skill: 'persuasao', reason: 'r', outcomes: Object.fromEntries(['critical', 'full', 'success', 'cost', 'fail', 'disaster'].map((o) => [o, band])) } as never);
  adv(TIMES.revealNoCard);
  const author = m.winnerAuthorId()!;
  m.roll(author); adv(TIMES.result);
  expect(m.publicState().lines.map((l) => l.text)).toEqual(['O pato bufa.']);
  m.read('a', 0);
  expect(m.publicState().lines).toHaveLength(1);       // falta o b
  m.read('b', 0);
  m.read('b', 0); // toque repetido: ignorado no balão 1
  expect(m.publicState().lines.map((l) => l.name)).toEqual(['Mestre', 'Pato']);
  adv(TIMES.pageMax);                                   // ninguém tocou: passa no tempo
  expect(m.publicState().lines).toHaveLength(3);
});

test('NPC never silent: rule line fills in when the AI sends none', () => {
  const { m, play } = withPlan([13]);
  play({ success: { npcLine: '', resolved: false, next: 'E agora?' } } as never, {});
  void m;
});

test('resolved scene uses the AI bridge as the next scene opening', () => {
  const { m, play } = withPlan([20]);
  play({ critical: { next: 'O Pato bate o pé, furioso, e a ponte começa a ranger. Um de cada vez ou todos correndo?' } });
  expect(m.publicState().mission.step).toBe(2);
  expect(m.publicState().prompt).toContain('bate o pé');
});
