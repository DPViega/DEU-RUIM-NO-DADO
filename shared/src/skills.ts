export const SKILLS = [
  'atletismo', 'furtividade', 'acrobacia', 'arcanismo', 'medicina', 'percepcao',
  'persuasao', 'intimidacao', 'enganacao', 'performance', 'sobrevivencia', 'engenhoca',
] as const;
export type Skill = (typeof SKILLS)[number];

export type Layers = {
  bridge: 'inteira' | 'rachada' | 'quebrada';
  weather: 'limpo' | 'chuva';
  npc: 'pato_calmo' | 'pato_furioso';
};
export type LayerPatch = Partial<Layers>;

export type CardType = 'acao' | 'item' | 'emocao' | 'reviravolta';
export type Card = { id: string; type: CardType; title: string; skills: Skill[]; effect: LayerPatch };

export const SCENE_BRIDGE = {
  id: 'ponte',
  title: 'A Ponte do Pato',
  intro: 'Uma ponte de madeira velha sobre um rio gelado. No meio dela, um pato de olhar perigoso cobra pedágio de quem quer passar. Vocês precisam chegar ao outro lado.',
  baseDC: 12,
  layers: { bridge: 'inteira', weather: 'limpo', npc: 'pato_calmo' } as Layers,
} as const;

/** Uma situação por turno (o mestre/IA pode improvisar por cima). */
export const SITUATIONS: string[] = [
  'O Pato bloqueia a entrada da ponte e exige um pedágio. O que vocês fazem?',
  'Uma tábua range sob os pés de vocês. O Pato sorri. O que vocês fazem?',
  'Começa a ventar forte e a ponte balança. Como vocês seguram o grupo?',
  'O Pato chama a família dele: mais três patos, todos furiosos. E agora?',
  'Alguém deixou cair a mochila no rio. Ela está boiando para longe. O que vocês fazem?',
  'O Pato propõe um desafio: quem perder volta para o começo da ponte. Qual é o plano?',
  'Uma corda da ponte arrebenta. Metade do grupo fica pendurada. O que vocês fazem?',
  'Final: o Pato se revela o dono da ponte e ataca com tudo. Como vocês terminam isso?',
];

export const CARDS: Card[] = [
  { id: 'machado-cego', type: 'acao', title: 'Machado cego', skills: ['atletismo', 'intimidacao'], effect: { bridge: 'rachada' } },
  { id: 'nuvem-em-pote', type: 'item', title: 'Nuvem num pote', skills: ['arcanismo', 'engenhoca'], effect: { weather: 'chuva' } },
  { id: 'elogio-exagerado', type: 'emocao', title: 'Elogio exagerado', skills: ['persuasao', 'performance'], effect: { npc: 'pato_calmo' } },
  { id: 'ponte-tem-dono', type: 'reviravolta', title: 'A ponte tem dono', skills: ['enganacao', 'percepcao'], effect: { npc: 'pato_furioso' } },
];

/** Perícias sugeridas por situação (mesma ordem de SITUATIONS). O mestre escolhe entre elas primeiro. */
export const SITUATION_SKILLS: Skill[][] = [
  ['persuasao', 'enganacao'],
  ['atletismo', 'acrobacia'],
  ['atletismo', 'sobrevivencia'],
  ['intimidacao', 'persuasao'],
  ['atletismo', 'engenhoca'],
  ['performance', 'enganacao'],
  ['acrobacia', 'engenhoca'],
  ['performance', 'intimidacao'],
];

/** Catálogo de camadas da ponte: tudo que a arte sabe desenhar. Camada fora daqui é descartada. */
export const SCENE_BRIDGE_CATALOG: Record<keyof Layers, string[]> = {
  bridge: ['inteira', 'rachada', 'quebrada'],
  weather: ['limpo', 'chuva'],
  npc: ['pato_calmo', 'pato_furioso'],
};

/** Heróis canônicos. A IA só recebe estes nomes, nunca o nome real do jogador. */
export const HEROES = ['Grik', 'Bramble', 'Sir Pipsqueak', 'Bloop'] as const;
