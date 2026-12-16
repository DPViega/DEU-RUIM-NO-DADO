import {
  OUTCOMES, SKILLS,
  type Master, type MasterBand, type MasterResult, type MasterInput, type MasterOutput, type Outcome, type Skill,
} from '@drnd/shared';
import { SKILL_STEMS, TEMPLATES } from './rule-data';

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Pontua palavra-chave (×2 nas sugeridas) e carta (+1). Empate: ordem das sugeridas, depois SKILLS. Sem sorteio. */
export function pickSkill(text: string, suggested: Skill[], cardSkills: Skill[]): Skill {
  const words = norm(text).split(/[^a-z0-9]+/).filter(Boolean);
  const order = [...suggested, ...SKILLS.filter((s) => !suggested.includes(s))];
  let best = order[0], bestScore = 0;
  for (const s of order) {
    const hits = SKILL_STEMS[s].filter((stem) => words.some((w) => w.startsWith(stem))).length;
    const score = hits * (suggested.includes(s) ? 2 : 1) + cardSkills.filter((c) => c === s).length;
    if (score > bestScore) { best = s; bestScore = score; }
  }
  return best;
}

export function ruleBand(input: MasterInput, outcome: Outcome): MasterBand {
  const lines = (TEMPLATES[input.turn.sceneId] ?? TEMPLATES.ponte)[outcome];
  const line = lines[(input.turn.n - 1) % lines.length];
  return {
    narration: line.replaceAll('{hero}', input.winner.hero).replaceAll('{npc}', input.scene.npc.name),
    npcLine: '',
    layers: {},
  };
}

/** Mestre de regras: nunca falha, nunca espera. Fallback de qualquer outro mestre. */
export class RuleMaster implements Master {
  name = 'rules';
  plan(input: MasterInput, _signal?: AbortSignal): Promise<MasterResult> {
    return Promise.resolve({ output: this.planSync(input), tokensIn: 0, tokensOut: 0 });
  }
  planSync(input: MasterInput, cardSkills: Skill[] = []): MasterOutput {
    const skill = pickSkill(input.winner.text, input.turn.suggestedSkills, cardSkills);
    const outcomes = Object.fromEntries(OUTCOMES.map((o) => [o, ruleBand(input, o)])) as MasterOutput['outcomes'];
    return { skill, reason: `Pela ideia de ${input.winner.hero}`.slice(0, 80), outcomes };
  }
}
