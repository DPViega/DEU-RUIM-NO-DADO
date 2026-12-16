import type { Card, CardType } from '@drnd/shared';
import { CARDS } from '@drnd/shared';

export const CARD_COLOR: Record<CardType, string> = { acao: '#3A6FD8', item: '#D9A53A', emocao: '#C8343B', reviravolta: '#7B45C4' };
export const CARD_LABEL: Record<CardType, string> = { acao: 'Ação', item: 'Item', emocao: 'Emoção', reviravolta: 'Reviravolta' };
export const cardById = (id: string) => CARDS.find((c) => c.id === id);

export function CardChip({ card, big = false }: { card: Card; big?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-bold text-white ${big ? 'text-[1.125em]' : 'text-[0.75em]'}`}
      style={{ background: CARD_COLOR[card.type] }}>
      <span className="opacity-80">{CARD_LABEL[card.type]}</span> · {card.title}
    </span>
  );
}

export function Timer({ s }: { s: number | null }) {
  if (s === null) return null;
  return <span className={`display tabular-nums ${s <= 10 ? 'text-red' : 'text-orange'}`} aria-live="off">{s}s</span>;
}

export const OUTCOME_TEXT: Record<string, string> = {
  critical: 'CRÍTICO!', full: 'Sucesso total', success: 'Sucesso', cost: 'Sucesso com custo', fail: 'Falhou', disaster: 'DEU RUIM!',
};

/** Narração pronta até a IA mestre (fase 3). {ideia} = texto vencedor. */
export const NARRATION: Record<string, string> = {
  critical: 'Ninguém acreditou, mas funcionou de um jeito lindo: "{ideia}". Até o Pato aplaudiu.',
  full: 'Plano perfeito: "{ideia}". A ponte inteira ficou em silêncio de respeito.',
  success: 'Deu certo, meio torto, mas deu: "{ideia}".',
  cost: 'Funcionou... mais ou menos. "{ideia}" — e o Pato ficou bem irritado com isso.',
  fail: 'Tentaram "{ideia}". Não rolou. A história segue, com vergonha.',
  disaster: 'DEU RUIM! "{ideia}" virou tragédia. A ponte cedeu e o Pato não perdoa.',
};
export const narrate = (outcome: string | null, ideia = '') => (NARRATION[outcome ?? ''] ?? 'A cena segue…').replace('{ideia}', ideia);

export const SKILL_LABEL: Record<string, string> = {
  atletismo: 'Atletismo', furtividade: 'Furtividade', acrobacia: 'Acrobacia', arcanismo: 'Arcanismo', medicina: 'Medicina',
  percepcao: 'Percepção', persuasao: 'Persuasão', intimidacao: 'Intimidação', enganacao: 'Enganação', performance: 'Performance',
  sobrevivencia: 'Sobrevivência', engenhoca: 'Engenhoca',
};
