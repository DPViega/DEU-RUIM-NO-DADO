import { describe, expect, it } from 'vitest';
import { MasterOutputSchema, OUTCOMES, type MasterInput, type MasterOutput } from '@drnd/shared';
import { pickSkill, RuleMaster } from '../src/master/rule-master';

const input = (text: string): MasterInput => ({
  v: 1, lang: 'pt-BR', rating: 'livre',
  turn: { n: 2, total: 8, sceneId: 'ponte', prompt: 'O Pato cobra pedágio.', goal: 'passar', beat: 1, maxBeats: 3, suggestedSkills: ['persuasao', 'enganacao'] },
  scene: { catalog: { bridge: ['inteira'] }, current: { bridge: 'inteira' }, npc: { id: 'pato', name: 'Pato', mood: 'pato_calmo' }, fight: null },
  party: { hearts: 5, heroes: ['Grik', 'Bloop'] },
  winner: { hero: 'Grik', text, card: null, absurd: false },
  recent: [], nextScene: null,
});

describe('pickSkill', () => {
  it('olho sedutor → persuasao', () => expect(pickSkill('olho sedutor', ['persuasao', 'enganacao'], [])).toBe('persuasao'));
  it('fingimos ser fiscais → enganacao', () => expect(pickSkill('fingimos ser fiscais', ['persuasao', 'enganacao'], [])).toBe('enganacao'));
  it('serenata → performance (fora da sugerida, mais pontos)', () =>
    expect(pickSkill('Cantamos uma serenata', ['persuasao', 'enganacao'], [])).toBe('performance'));
  it('sem acerto → primeira sugerida', () => expect(pickSkill('nada a ver', ['atletismo', 'acrobacia'], [])).toBe('atletismo'));
  it('acentos e maiúsculas', () => expect(pickSkill('SEDUÇÃO', ['persuasao'], [])).toBe('persuasao'));
  it('carta soma ponto', () => expect(pickSkill('nada a ver', ['atletismo', 'acrobacia'], ['acrobacia'])).toBe('acrobacia'));
});

describe('RuleMaster', () => {
  it('devolve as 6 faixas e passa no schema', async () => {
    const out = (await new RuleMaster().plan(input('olho sedutor'), new AbortController().signal)).output as MasterOutput;
    expect(MasterOutputSchema.parse(out)).toBeTruthy();
    expect(Object.keys(out.outcomes).sort()).toEqual([...OUTCOMES].sort());
    expect(out.skill).toBe('persuasao');
  });
  it('narração só com nome de herói', async () => {
    const out = (await new RuleMaster().plan(input('olho sedutor'), new AbortController().signal)).output as MasterOutput;
    const text = JSON.stringify(out.outcomes);
    expect(text).not.toContain('{hero}');
    expect(text).toContain('Grik');
  });
});
