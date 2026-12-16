import type { Layers } from '@drnd/shared';

/** Cena provisória da ponte: uma div por camada. Arte final substitui só o visual, não os data-attributes. */
export function Scene({ layers, compact = false }: { layers: Layers; compact?: boolean }) {
  return (
    <div className={`relative w-full overflow-hidden ${compact ? 'h-[26vh]' : 'h-[44vh]'} transition-[height] duration-300 rounded-xl border-4 border-wood bg-gradient-to-b from-navy-700 to-navy`}
      role="img"
      aria-label={`Ponte ${layers.bridge}, tempo ${layers.weather}, pato ${layers.npc === 'pato_furioso' ? 'furioso' : 'calmo'}`}>
      <div data-layer-weather={layers.weather}
        className={`absolute inset-0 transition-opacity duration-300 ${layers.weather === 'chuva' ? 'opacity-100' : 'opacity-0'}`}
        style={{ backgroundImage: 'repeating-linear-gradient(105deg, #1FB5C155 0 2px, transparent 2px 14px)' }} />
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-teal/30" aria-hidden />
      <div data-layer-bridge={layers.bridge} className="absolute left-[8%] right-[8%] top-[48%] flex gap-1 transition-all duration-300">
        {Array.from({ length: 10 }, (_, i) => {
          const middle = i === 4 || i === 5;
          const gone = layers.bridge === 'quebrada' && middle;
          const cracked = layers.bridge === 'rachada' && middle;
          return <div key={i} className={`h-6 flex-1 rounded-sm transition-all duration-300 ${gone ? 'opacity-0 translate-y-10' : ''} ${cracked ? 'bg-red rotate-12 translate-y-3' : 'bg-[#8a5a2b]'}`} />;
        })}
      </div>
      <div data-layer-npc={layers.npc}
        className={`absolute right-[10%] bottom-[18%] text-6xl transition-transform duration-300 ${layers.npc === 'pato_furioso' ? 'scale-125' : ''}`}
        aria-hidden>
        {layers.npc === 'pato_furioso' ? '😡🦆' : '🦆'}
      </div>
    </div>
  );
}
