import type { Outcome, Skill } from '@drnd/shared';

/** Radicais por perícia, já sem acento e em minúsculas. Casam no início de cada palavra. */
export const SKILL_STEMS: Record<Skill, string[]> = {
  atletismo: ['pul', 'corr', 'empurr', 'nadar', 'nadand', 'nadamos', 'escal', 'carreg', 'levant', 'forca'],
  furtividade: ['escond', 'silenc', 'sorrat', 'devag', 'esgueir', 'disfarcadamente'],
  acrobacia: ['equilibr', 'cambalhot', 'piruet', 'rol', 'salt', 'malabar'],
  arcanismo: ['magi', 'poca', 'feitic', 'runa', 'encant', 'conjur'],
  medicina: ['cur', 'ferid', 'curativ', 'remedi', 'enfaix'],
  percepcao: ['olh', 'procur', 'observ', 'examin', 'repar', 'escut', 'investig'],
  persuasao: ['sedu', 'convenc', 'elogi', 'negoci', 'charm', 'pedi', 'implor', 'suborn', 'oferec'],
  intimidacao: ['ameac', 'grit', 'assust', 'intimid', 'rosn'],
  enganacao: ['fing', 'disfarc', 'ment', 'engan', 'blef', 'fals'],
  performance: ['cant', 'danc', 'serenat', 'discurs', 'poema', 'teatr', 'reverenc', 'tocar'],
  sobrevivencia: ['cachorr', 'animal', 'rastr', 'pesc', 'caca', 'fogueir', 'peix'],
  engenhoca: ['constru', 'consert', 'gambiarr', 'cord', 'armadilh', 'ferrament', 'amarr'],
};

/** Frases-modelo por local e faixa. Só {hero} e {npc}: nunca nome de jogador. */
export const TEMPLATES: Record<string, Record<Outcome, string[]>> = {
  ponte: {
    critical: [
      '{hero} executa o plano com perfeição absurda. {npc} fica sem palavras e até bate palminha.',
      'Nem os deuses do dado acreditaram: {hero} acerta em cheio e a ponte inteira aplaude.',
      '{hero} faz história. {npc} vai contar isso para os netos.',
    ],
    full: [
      '{hero} resolve com estilo. {npc} abre caminho, impressionado.',
      'Funciona melhor do que o esperado: {hero} deixa {npc} de bico aberto.',
      '{hero} manda bem, e o grupo avança sem nenhum arranhão.',
    ],
    success: [
      '{hero} consegue, por pouco. {npc} resmunga, mas deixa passar.',
      'Deu certo. Não foi bonito, mas {hero} fez dar certo.',
      '{npc} desconfia, mas aceita. O plano de {hero} funcionou.',
    ],
    cost: [
      '{hero} consegue, mas a que preço: {npc} ficou furioso.',
      'Funcionou, só que alguma coisa vai cobrar a conta depois. {npc} anotou tudo.',
      '{hero} chega lá, com a dignidade bem amassada.',
    ],
    fail: [
      'Não deu. {npc} olha para {hero} com uma pena enorme.',
      'O plano de {hero} desmorona na frente de todo mundo.',
      '{npc} ri tanto que quase cai da ponte. O grupo, não tão sortudo, fica onde estava.',
    ],
    disaster: [
      'Deu ruim no dado! {hero} tropeça, a ponte racha e {npc} fica possesso.',
      'Catástrofe completa: tudo que podia dar errado com {hero} deu.',
      'O dado falou e falou feio. {npc} declara guerra ao grupo.',
    ],
  },
};

/** Outros locais: as mesmas falas, sem citar a ponte. */
const neutral = (lines: string[]) => lines.map((l) => l
  .replace('a ponte inteira aplaude', 'todo mundo em volta aplaude')
  .replace('quase cai da ponte', 'quase cai sentado')
  .replace('a ponte racha', 'tudo em volta desaba'));
for (const loc of ['taverna', 'caverna', 'salao']) {
  TEMPLATES[loc] = Object.fromEntries(Object.entries(TEMPLATES.ponte).map(([o, l]) => [o, neutral(l)])) as Record<Outcome, string[]>;
}
