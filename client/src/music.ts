/** Trilhas da TV. Cada lugar tem várias versões; o jogo sorteia uma (nunca a mesma de antes seguida). */
export const TRACKS = { menu: 4, ponte: 4, tensao: 4, resultado: 4 } as const;
export type Track = keyof typeof TRACKS;

const BG_VOL = 0.3;
const DUCK_VOL = 0.08; // fundo baixinho enquanto alguém fala
const CUE_VOL = 0.6;

/** Sorteia 1..n evitando repetir `last` quando há mais de uma versão. */
export function pickVersion(n: number, last: number | undefined, rnd: () => number = Math.random): number {
  if (n <= 1) return 1;
  let v = 1 + Math.floor(rnd() * n);
  if (v === last) v = (v % n) + 1;
  return v;
}

const last: Partial<Record<Track, number>> = {};
const src = (t: Track) => {
  const v = pickVersion(TRACKS[t], last[t]);
  last[t] = v;
  return `/musica/${t}-${v}.mp3`;
};

const hasAudio = typeof Audio !== 'undefined';
const bg = hasAudio ? new Audio() : null;
const cue = hasAudio ? new Audio() : null;
if (bg) bg.loop = true;
let bgTrack: Track | null = null;
let ducked = false;
let cueTimer: ReturnType<typeof setTimeout> | undefined;

const applyVol = () => { if (bg) bg.volume = ducked || (cue && !cue.paused) ? DUCK_VOL : BG_VOL; };
cue?.addEventListener('ended', applyVol);
cue?.addEventListener('pause', applyVol);

/** Música de fundo. Mesmo lugar: segue tocando. Lugar novo: sorteia outra versão. */
export function setBackground(t: Track | null) {
  if (!bg || t === bgTrack) return;
  bgTrack = t;
  if (!t) { bg.pause(); return; }
  bg.src = src(t);
  applyVol();
  bg.play().catch(() => {}); // sem gesto ainda: unlockMusic() tenta de novo
}

/** Trecho curto por cima do fundo (tensão, fanfarra). `maxSec` corta com o fundo voltando. */
export function playCue(t: Track, maxSec?: number) {
  if (!cue) return;
  clearTimeout(cueTimer);
  cue.src = src(t);
  cue.volume = CUE_VOL;
  cue.play().then(applyVol).catch(() => {});
  if (maxSec) cueTimer = setTimeout(() => cue.pause(), maxSec * 1000);
}

export function stopCue() { clearTimeout(cueTimer); cue?.pause(); }

/** Abaixa o fundo enquanto a narração toca. */
export function duck(on: boolean) { ducked = on; applyVol(); }

/** Chamar num gesto do usuário (TVs e Safari só liberam áudio no toque). */
export function unlockMusic() {
  if (bg && bgTrack && bg.paused) bg.play().catch(() => {});
}
