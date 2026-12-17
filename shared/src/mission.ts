import type { Skill } from './skills';
import type { Outcome } from './rules';

/** Locais reutilizáveis entre missões. A arte de cada um mora em /art/<local>/. */
export type LocationId = 'ponte' | 'taverna' | 'caverna' | 'salao';
export type Flag = 'fish_sold' | 'dishes_done' | 'echo_friend' | 'guards_offended';

export type MissionStep = {
  id: string;
  location: LocationId;
  npc: { id: string; name: string };
  /** Situação de abertura da cena, mostrada na TV e no celular. */
  prompt: string;
  /** O que resolve a cena (para o mestre IA julgar e conduzir o diálogo). */
  goal: string;
  /** Quem briga se a conversa virar pancadaria (padrão: o próprio NPC). */
  foe?: { name: string; hp: number };
  skills: Skill[];
  dc: number;
  /** Na missão curta, um desvio ocupa o lugar do próximo passo opcional. */
  optional?: boolean;
  /** Falha (fail ou disaster) neste passo: desvio a jogar em seguida e/ou marca para depois. */
  onFail?: { detour?: string; flag?: Flag };
  /** Marca gravada ao jogar o passo, qualquer resultado (consequência de desvio). */
  flag?: Flag;
  /** Ajuste de CD quando uma marca está ligada. */
  dcIf?: Partial<Record<Flag, number>>;
  /** Com esta marca, o autor rola 2 d20 e fica com o maior. */
  advantageIf?: Flag;
  final?: boolean;
};

export type Mission = {
  id: string;
  title: string;
  goal: string;
  intro: string;
  hearts: number;
  steps: MissionStep[];
  detours: Record<string, MissionStep>;
  ending: { good: string; bad: string; dead: string };
};

const PATO = { id: 'pato', name: 'Pato' };
const MARMITA = { id: 'dona_marmita', name: 'Dona Marmita' };
const ECO = { id: 'eco', name: 'Eco' };
const REI = { id: 'pato_rei', name: 'Pato Rei' };

/** Missão A, conteúdo aprovado em docs/missoes/A-pato-cobrou-pedagio.md (versão curta, 8 turnos). */
export const MISSION_A: Mission = {
  id: 'A',
  title: 'O Pato Cobrou Pedágio',
  goal: 'Atravessar a ponte, conseguir o carimbo real e fazer a reverência ao Pato Rei sem perder os 5 corações.',
  intro: 'Uma ponte de madeira velha sobre um rio gelado. No meio dela, um pato de olhar perigoso cobra pedágio. Do outro lado: a taverna, a caverna do Eco e o salão do Pato Rei.',
  hearts: 5,
  steps: [
    { id: 'pedagio', foe: { name: 'Pato', hp: 3 }, goal: 'O Pato só deixa passar quem o convence ou o impressiona de verdade; desculpa vazia não basta.', location: 'ponte', npc: PATO, dc: 12, skills: ['persuasao', 'enganacao'],
      prompt: 'O Pato cobra pedágio: "Só passa quem me der algo que eu nunca vi." O que vocês fazem?' },
    { id: 'tabuas', goal: 'Atravessar a ponte podre inteira sem cair no rio.', location: 'ponte', npc: PATO, dc: 12, skills: ['atletismo', 'acrobacia'], onFail: { detour: 'peixe' },
      prompt: 'A ponte range. Atravessar um de cada vez ou todos de uma vez gritando?' },
    { id: 'dado-viciado', goal: 'Ganhar da Dona Marmita no dado viciado ou provar que o dado é viciado, para ela carimbar o passe.', location: 'taverna', npc: MARMITA, dc: 13, skills: ['percepcao', 'performance'], onFail: { detour: 'louca' }, dcIf: { fish_sold: -2 },
      prompt: 'Dona Marmita só carimba o passe de quem ganhar dela no dado viciado, ou provar que ele é viciado. Como vocês fazem?' },
    { id: 'cozinha', goal: 'Pegar a chave com o cachorro da taverna e sair pelos fundos.', location: 'taverna', npc: MARMITA, dc: 11, skills: ['furtividade', 'sobrevivencia'], dcIf: { dishes_done: -2 },
      prompt: 'A saída dos fundos está trancada e o cachorro da taverna guarda a chave, dormindo. O que vocês fazem?' },
    { id: 'eco', goal: 'Atravessar a caverna sem o Eco gritar e derrubar o teto.', location: 'caverna', npc: ECO, dc: 13, skills: ['furtividade', 'arcanismo'], onFail: { detour: 'coral' },
      prompt: 'O Eco repete tudo que vocês falam, cada vez mais alto. Como passar sem acordar o teto da caverna?' },
    { id: 'bau', goal: 'Decidir o que fazer com o baú do Pato Rei e lidar com o que sair dele.', location: 'caverna', npc: ECO, dc: 12, skills: ['percepcao', 'engenhoca'], optional: true,
      prompt: 'Um baú antigo com o brasão do Pato Rei. Abrir, ignorar ou sentar em cima?' },
    { id: 'antessala', foe: { name: 'Guardas-pato', hp: 3 }, goal: 'Convencer os guardas-pato de que a reverência é digna da audiência.', location: 'salao', npc: REI, dc: 12, skills: ['performance', 'persuasao'], optional: true, onFail: { flag: 'guards_offended' },
      prompt: 'Guardas-pato exigem a reverência perfeita antes da audiência. Mostrem a de vocês.' },
    { id: 'reverencia', foe: { name: 'Pato Rei e os capangas', hp: 4 }, goal: 'Fazer o Pato Rei aceitar a reverência e o discurso e carimbar o passe real.', location: 'salao', npc: REI, dc: 14, skills: ['performance', 'persuasao'], final: true,
      dcIf: { guards_offended: 2 }, advantageIf: 'echo_friend',
      prompt: 'O rei exige uma reverência de respeito. É agora: o discurso e a reverência do grupo inteiro.' },
  ],
  detours: {
    peixe: { id: 'peixe', goal: 'Vender o peixe do Pescador na feirinha para ele levar o grupo até a margem.', location: 'ponte', npc: { id: 'pescador', name: 'Pescador' }, dc: 11, skills: ['persuasao', 'performance'], flag: 'fish_sold',
      prompt: 'Vocês caíram no rio! O Pescador resgata o grupo, mas só leva até a margem se venderem o peixe dele na feirinha. Como vendem?' },
    louca: { id: 'louca', goal: 'Lavar a pilha de louça sem quebrar nada e quitar a dívida com a Dona Marmita.', location: 'taverna', npc: MARMITA, dc: 12, skills: ['acrobacia', 'engenhoca'], flag: 'dishes_done',
      prompt: 'Dívida na taverna! Paguem lavando a pilha gigante de louça sem quebrar nada. Como?' },
    coral: { id: 'coral', goal: 'Acalmar o Eco cantando junto com ele até virar amigo do grupo.', location: 'caverna', npc: ECO, dc: 13, skills: ['performance', 'persuasao'], flag: 'echo_friend',
      prompt: 'O Eco virou um coral gritando! Acalmem a caverna cantando junto com ele. O que vocês cantam?' },
  },
  ending: {
    good: 'O Pato Rei se emociona, carimba o passe e declara o grupo Amigos Oficiais do Reino dos Patos. Missão cumprida!',
    bad: 'O Pato Rei fica ofendidíssimo, mas ri tanto da reverência que deixa o grupo passar mesmo assim. Missão cumprida... mais ou menos.',
    dead: 'Os corações acabaram. O grupo volta para casa todo molhado, com penas no cabelo. Missão falhou!',
  },
};

/** Máximo de jogadas numa cena antes de a história seguir de qualquer jeito. Briga tem mais. */
export const MAX_BEATS = 3;
export const MAX_FIGHT_BEATS = 5;

export const SUCCESS: Outcome[] = ['critical', 'full', 'success', 'cost'];
/** Coração: −1 em 1 natural ou falha abaixo de CD−3 (resolveRoll já separa: 'disaster' e 'fail'). */
export const losesHeart = (o: Outcome) => o === 'fail' || o === 'disaster';

/**
 * Próxima fila de passos depois de jogar `steps[i]`. Falha com desvio: o desvio entra logo depois
 * e tira o próximo passo opcional (missão curta). Sem opcional sobrando, o desvio não entra.
 */
export function nextQueue(mission: Mission, queue: string[], i: number, outcome: Outcome): string[] {
  const step = stepById(mission, queue[i]);
  const detour = !SUCCESS.includes(outcome) ? step?.onFail?.detour : undefined;
  if (!detour) return queue;
  const optIdx = queue.findIndex((id, k) => k > i && stepById(mission, id)?.optional);
  if (optIdx < 0) return queue;
  const q = queue.filter((_, k) => k !== optIdx);
  q.splice(i + 1, 0, detour);
  return q;
}

export function stepById(mission: Mission, id: string): MissionStep | undefined {
  return mission.steps.find((s) => s.id === id) ?? mission.detours[id];
}
