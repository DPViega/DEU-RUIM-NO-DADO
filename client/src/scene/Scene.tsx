import type { Layers, LocationId, PublicRoomState } from '@drnd/shared';

/** Coordenadas da arte (cena 400×224, topo das tábuas em y=166). Gerado por art/scripts/export-ponte.py. */
const W = 400, H = 224, DECK = 166;
const SPR: Record<string, { w: number; h: number }> = {
  'pato-calmo': { w: 96, h: 110 }, 'pato-curioso': { w: 96, h: 110 }, 'pato-furioso': { w: 95, h: 110 },
  pescador: { w: 48, h: 56 }, dona_marmita: { w: 80, h: 110 }, eco: { w: 68, h: 110 }, pato_rei: { w: 86, h: 110 },
  grik: { w: 46, h: 52 }, bramble: { w: 49, h: 66 }, pipsqueak: { w: 37, h: 52 }, bloop: { w: 40, h: 52 },
};
const HERO_FILE: Record<string, string> = { Grik: 'grik', Bramble: 'bramble', 'Sir Pipsqueak': 'pipsqueak', Bloop: 'bloop' };
const DUCK = { pato_calmo: 'pato-calmo', pato_curioso: 'pato-curioso', pato_furioso: 'pato-furioso' } as Record<string, string>;

/** Posição dos heróis na ponte (x em px da cena). Exportado para as placas de nome ficarem embaixo de cada um. */
export function heroSlots(n: number) {
  const start = 150, gap = 58;
  return Array.from({ length: Math.min(n, 8) }, (_, i) => start + (i % 4) * gap + (i >= 4 ? 22 : 0));
}
const pct = (x: number, total: number) => `${(x / total) * 100}%`;

/**
 * Palco em tela cheia: a cena cobre a tela toda (corta as bordas se a proporção for outra).
 * Todo mundo em pé na ponte. Camadas viram data-attributes (testes e e2e leem por eles).
 */
/** NPC de outro local: sprite em /art/<local>/<npc>.png. Pescador (desvio do rio) usa a arte da ponte. */
const NPC_FILE: Record<string, string> = { pescador: '/art/ponte/pescador.png' };

export function Scene({ layers, players = [], location = 'ponte', npc = 'pato' }:
  { layers: Layers; players?: PublicRoomState['players']; location?: LocationId; npc?: string }) {
  if (location !== 'ponte' || npc !== 'pato') return <Place location={location} npc={npc} players={players} />;
  const duck = DUCK[layers.npc] ?? 'pato-calmo';
  const slots = heroSlots(players.length);
  return (
    <div className="absolute inset-0 overflow-hidden bg-navy" role="img"
      aria-label={`Ponte ${layers.bridge}, tempo ${layers.weather}, pato ${layers.npc === 'pato_furioso' ? 'furioso' : 'calmo'}`}>
      <div className="stage absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <img src="/art/ponte/fundo.png" alt="" className="pixel absolute inset-0 w-full h-full" draggable={false} />
        <div data-layer-bridge={layers.bridge} aria-hidden
          className={`absolute bg-navy transition-opacity duration-300 ${layers.bridge === 'inteira' ? 'opacity-0' : 'opacity-100'}`}
          style={{ left: pct(250, W), width: pct(layers.bridge === 'quebrada' ? 44 : 6, W), top: pct(DECK - 2, H), height: pct(16, H) }} />
        <div data-layer-weather={layers.weather} aria-hidden
          className={`absolute inset-0 transition-opacity duration-300 ${layers.weather === 'chuva' ? 'opacity-100' : 'opacity-0'}`}
          style={{ backgroundImage: 'repeating-linear-gradient(105deg, #9fd8ff40 0 2px, transparent 2px 14px)' }} />
        <img data-layer-npc={layers.npc} src={`/art/ponte/${duck}.png`} alt="" draggable={false}
          className={`pixel absolute transition-transform duration-300 ${layers.npc === 'pato_furioso' ? 'shake' : ''}`}
          style={sprite(duck, 6)} />
        {players.slice(0, 8).map((p, i) => {
          const f = HERO_FILE[p.hero.replace(/ \d+$/, '')] ?? 'grik';
          return <img key={p.id} src={`/art/ponte/${f}.png`} alt="" draggable={false} data-hero={p.hero}
            className={`pixel absolute ${p.connected ? '' : 'opacity-40 grayscale'}`} style={sprite(f, slots[i])} />;
        })}
      </div>
    </div>
  );
}

/** Locais sem camadas (ainda): fundo, NPC à esquerda e os heróis no chão. */
function Place({ location, npc, players }: { location: LocationId; npc: string; players: PublicRoomState['players'] }) {
  const slots = heroSlots(players.length);
  return (
    <div className="absolute inset-0 overflow-hidden bg-navy" role="img" aria-label={`Local: ${location}`} data-location={location}>
      <div className="stage absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <img src={`/art/${location}/fundo.png`} alt="" className="pixel absolute inset-0 w-full h-full" draggable={false} />
        {SPR[npc] && <img data-npc={npc} src={NPC_FILE[npc] ?? `/art/${location}/${npc}.png`} alt="" draggable={false}
          className="pixel absolute npc-idle" style={sprite(npc, 14)} />}
        {players.slice(0, 8).map((p, i) => {
          const f = HERO_FILE[p.hero.replace(/ \d+$/, '')] ?? 'grik';
          return <img key={p.id} src={`/art/ponte/${f}.png`} alt="" draggable={false} data-hero={p.hero}
            className={`pixel absolute ${p.connected ? '' : 'opacity-40 grayscale'}`} style={sprite(f, slots[i])} />;
        })}
      </div>
    </div>
  );
}

function sprite(name: string, x: number): React.CSSProperties {
  const s = SPR[name];
  return { left: pct(x, W), top: pct(DECK - s.h + 2, H), width: pct(s.w, W), height: pct(s.h, H) };
}
