import type { Card, Layers } from './skills';

export type Outcome = 'critical' | 'full' | 'success' | 'cost' | 'fail' | 'disaster';

export function computeDC(base: number, votedAbsurd: boolean, cardMatchesSkill: boolean): number {
  const dc = base + (votedAbsurd ? 4 : 0) - (cardMatchesSkill ? 2 : 0);
  return Math.min(20, Math.max(8, dc));
}

export function resolveRoll(roll: number, dc: number): Outcome {
  if (roll === 1) return 'disaster';
  if (roll === 20) return 'critical';
  if (roll >= dc + 5) return 'full';
  if (roll >= dc) return 'success';
  if (roll >= dc - 3) return 'cost';
  return 'fail';
}

export function applyOutcome(layers: Layers, card: Card | null, outcome: Outcome): Layers {
  const fx = card?.effect ?? {};
  switch (outcome) {
    case 'critical': case 'full': case 'success': return { ...layers, ...fx };
    case 'cost': return { ...layers, ...fx, npc: 'pato_furioso' };
    case 'fail': return { ...layers };
    case 'disaster': return { ...layers, bridge: 'quebrada', npc: 'pato_furioso' };
  }
}
