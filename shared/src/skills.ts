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
  baseDC: 12,
  layers: { bridge: 'inteira', weather: 'limpo', npc: 'pato_calmo' } as Layers,
} as const;

export const CARDS: Card[] = [
  { id: 'machado-cego', type: 'acao', title: 'Machado cego', skills: ['atletismo', 'intimidacao'], effect: { bridge: 'rachada' } },
  { id: 'nuvem-em-pote', type: 'item', title: 'Nuvem num pote', skills: ['arcanismo', 'engenhoca'], effect: { weather: 'chuva' } },
  { id: 'elogio-exagerado', type: 'emocao', title: 'Elogio exagerado', skills: ['persuasao', 'performance'], effect: { npc: 'pato_calmo' } },
  { id: 'ponte-tem-dono', type: 'reviravolta', title: 'A ponte tem dono', skills: ['enganacao', 'percepcao'], effect: { npc: 'pato_furioso' } },
];
