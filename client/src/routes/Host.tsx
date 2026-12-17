import { useEffect, useRef, useState } from 'react';
import type { PublicRoomState } from '@drnd/shared';
import { call, useCountdown, useRoomState } from '../net';
import { heroSlots, Scene } from '../scene/Scene';

import { CardChip, cardById, OUTCOME_TEXT, SKILL_LABEL, Timer } from '../ui';
import { duck, playCue, setBackground, stopCue, unlockMusic } from '../music';

type Created = { code: string; hostToken: string; qrDataUrl: string; gmQrDataUrl?: string; playUrl?: string; gmUrl?: string };
const KEY = 'drnd:host';

/** TV: mostra o jogo. Único botão: "Começar" (libera som e tela cheia). Mestre humano só com ?debug=1. */
export function Host() {
  const [room, setRoom] = useState<Created | null>(null);
  const [err, setErr] = useState('');
  const { state } = useRoomState();
  const once = useRef(false);

  useEffect(() => {
    if (once.current) return; // StrictMode roda o efeito 2x em dev: não criar 2 salas
    once.current = true;
    (async () => {
      let r: Created | null = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
      // Sala criada por fora (ex.: bot mestre): /host#code=ABCD&t=TOKEN
      const h = new URLSearchParams(location.hash.slice(1));
      if (h.get('code') && h.get('t')) {
        r = { code: h.get('code')!, hostToken: h.get('t')!, qrDataUrl: '' };
        history.replaceState(null, '', '/host');
      }
      if (r && (await call('gm:join', { code: r.code, hostToken: r.hostToken })).error) r = null;
      if (!r) {
        const res = await fetch('/rooms', { method: 'POST' });
        if (!res.ok) return setErr('Não consegui criar a sala.');
        r = (await res.json()) as Created;
        await call('gm:join', { code: r.code, hostToken: r.hostToken });
      }
      sessionStorage.setItem(KEY, JSON.stringify(r));
      setRoom(r);
    })().catch(() => setErr('Servidor fora do ar.'));
  }, []);

  if (err) return <Center><p className="text-2xl">{err}</p></Center>;
  if (!room || !state) return <Center><p className="display text-4xl text-orange">Abrindo a sala…</p></Center>;
  return <Stage room={room} st={state} />;
}

function Center({ children }: { children: React.ReactNode }) {
  return <main className="min-h-full grid place-items-center p-8 text-center">{children}</main>;
}

const DEBUG = new URLSearchParams(location.search).get('debug') === '1';

/** Um só elemento de áudio, destravado no toque (Safari e TVs só liberam o elemento tocado no gesto). */
const voice = typeof Audio === 'undefined' ? null : new Audio();

/** Gesto do usuário: libera áudio, pede tela cheia e mantém a tela acesa. Falhou algum? O jogo segue. */
async function begin(): Promise<string | null> {
  // Sem await: sem src, alguns navegadores nunca resolvem o play().
  voice?.play().catch(() => {}); voice?.pause();
  unlockMusic();
  // Sem await: um pedido de permissão pendente não pode travar o início.
  try { document.documentElement.requestFullscreen?.().catch(() => {}); } catch { /* recusado */ }
  try { if (window.isSecureContext) (navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<unknown> } }).wakeLock?.request('screen').catch(() => {}); } catch { /* sem wake lock */ }
  const r = await call('turn:start');
  return r?.error ? 'Não consegui começar. Recarregue a TV.' : null;
}

/** Toca a narração quando o áudio chega. Erro de áudio: o texto já está na tela. */
function useNarrationAudio(hash: string | null) {
  useEffect(() => {
    if (!hash || !voice) return;
    voice.src = `/audio/${hash}`;
    duck(true);
    const off = () => duck(false);
    voice.addEventListener('ended', off);
    voice.play().catch(off);
    return () => { voice.removeEventListener('ended', off); off(); voice.pause(); voice.removeAttribute('src'); voice.load(); };
  }, [hash]);
}

function Stage({ room, st }: { room: Created; st: PublicRoomState }) {
  const left = useCountdown(st.deadline);
  useNarrationAudio(st.phase === 'narrate' ? st.audioHash : null);
  useMusic(st, left);
  const [starting, setStarting] = useState(false);
  const [startErr, setStartErr] = useState('');
  const start = async () => { setStarting(true); const e = await begin(); if (e) { setStartErr(e); setStarting(false); } };
  const name = (id?: string) => st.players.find((p) => p.id === id)?.name ?? '?';
  const winner = st.answers.find((a) => a.id === st.winnerId);

  const slots = heroSlots(st.players.length);
  // Na narração os balões ficam no pergaminho; o balão de cima é só a pergunta da cena.
  const npcSpeaks = st.phase === 'write';
  const npcText = st.prompt;

  return (
    <main className="relative h-dvh overflow-hidden text-[clamp(14px,1.35vw,80px)]">
      <Scene layers={st.layers} players={st.players} location={st.location} npc={st.npc.id} />
      {/* escurece a cena quando um painel pede leitura */}
      <div aria-hidden className={`absolute inset-0 bg-navy transition-opacity duration-300 ${['lobby', 'vote', 'tiebreak', 'reveal', 'roll'].includes(st.phase) ? 'opacity-60' : 'opacity-0'}`} />

      <header className="absolute inset-x-0 top-0 flex items-start justify-between p-[1.6vw] gap-4">
        <div className="flex items-center gap-3">
          <h1 className="display text-[1.8em] text-orange drop-shadow-[0_3px_0_#071A3A]">Deu ruim no dado!</h1>
          {st.turn > 0 && <span className="px-panel display px-3 py-1 text-[1.1em]">{st.detour ? 'Desvio!' : `Cena ${st.mission.step}/${st.mission.total}`}{st.beat > 1 ? ` · jogada ${st.beat}` : ''}</span>}
          {st.fight && (
            <span className="btn-px !bg-red display px-3 py-1 text-[1.1em] text-cream" role="status" aria-label={`Briga contra ${st.fight.foe}, vida ${st.fight.hp} de ${st.fight.max}`}>
              Briga! {st.fight.foe} {'■'.repeat(st.fight.hp)}<span className="opacity-30">{'■'.repeat(st.fight.max - st.fight.hp)}</span>
            </span>
          )}
          {st.turn > 0 && <Hearts n={st.hearts} />}
        </div>
        <div className="flex items-start gap-3">
          <span className="px-panel display px-3 py-1 text-[1.1em]">Sala <b className="text-teal">{room.code}</b></span>
          <Lantern s={left} />
        </div>
      </header>

      {npcSpeaks && npcText && (
        <div className="absolute left-[27%] top-[14%] max-w-[46%]">
          <span className="nameplate display mb-3 ml-4">{st.npc.name}</span>
          <div className="bubble px-5 py-4 text-[1.5em] font-semibold" aria-label={`Fala de ${st.npc.name}`}>{npcText}</div>
        </div>
      )}

      <section aria-live="polite" className="absolute inset-x-[4vw] top-[12%] bottom-[22%] overflow-hidden flex flex-col justify-start items-center pointer-events-none">
        <div className="pointer-events-auto w-full max-w-[min(92vw,1700px)]">
          {st.phase === 'lobby' && (
            <div className="px-panel p-[2vw] grid md:grid-cols-[1fr_auto] gap-8 items-center">
              <div className="space-y-4">
                <p className="display text-[3em] leading-none">Entre pelo celular</p>
                <p className="text-[1.3em]">Escaneie o QR ou abra <b className="text-teal">{room.playUrl ? new URL(room.playUrl).host : location.host}/play</b> e digite <b className="display text-orange text-[1.4em]">{room.code}</b></p>
                <ul className="flex flex-wrap gap-3" aria-label="Jogadores na sala">
                  {st.players.map((p) => <li key={p.id} className="nameplate">{p.name} · {p.hero}</li>)}
                  {st.players.length === 0 && <li className="opacity-70">Ninguém ainda…</li>}
                </ul>
                <button type="button" className="btn-px display text-[2em] disabled:opacity-40"
                  disabled={st.players.length < 1 || starting} onClick={() => void start()}>Começar</button>
                {startErr && <p role="alert" className="text-red font-bold">{startErr}</p>}
                {DEBUG && room.gmQrDataUrl && <GmAccess room={room} />}
              </div>
              {room.qrDataUrl && <img src={room.qrDataUrl} alt={`QR para entrar na sala ${room.code}`} className="w-[20vw] min-w-48 bg-white p-3" />}
            </div>
          )}
          {st.phase === 'end' && st.ending && (
            <div className="scroll-px mx-auto max-w-[60vw] p-[2vw] text-center space-y-4" role="status">
              <p className={`display text-[3.2em] leading-none ${st.ending.kind === 'dead' ? 'text-red' : 'text-orange'}`}>
                {st.ending.kind === 'good' ? 'Missão cumprida!' : st.ending.kind === 'bad' ? 'Cumprida... mais ou menos' : 'Deu ruim de vez!'}
              </p>
              <p className="text-[1.4em] font-semibold">{st.ending.text}</p>
              <Hearts n={st.hearts} />
              <ul className="flex flex-wrap justify-center gap-3" aria-label="Placar">
                {[...st.players].sort((x, y) => y.score - x.score).map((p) => <li key={p.id} className="nameplate">{p.name} · {p.score} pts</li>)}
              </ul>
              <button type="button" className="btn-px display text-[1.6em]" onClick={() => void begin()}>Jogar de novo</button>
            </div>
          )}
          {st.phase === 'write' && (
            <div className="fixed inset-x-[18%] bottom-[2%] px-panel p-3 text-center text-[.9em]">
              {st.turn === 1 && <p className="opacity-90 mb-2"><b className="display text-orange">{st.mission.title}.</b> Objetivo: chegar ao Pato Rei sem perder os 5 corações.</p>}
              <p className="text-[1.1em]">Escrevam no celular. Já enviaram: {st.doneIds.map(name).join(', ') || 'ninguém'}</p>
            </div>
          )}
          {st.phase === 'vote' && <div><p className="px-panel mx-auto mb-8 w-fit px-4 py-2 display text-[1.3em]">Vote na melhor ideia</p><Answers st={st} /></div>}
          {st.phase === 'tiebreak' && <div className="px-panel p-4"><Roulette st={st} /></div>}
          {st.fight && st.fightRolls && ['roll', 'result', 'narrate'].includes(st.phase) && (
            <div className="px-panel p-4 space-y-3" aria-label="Rodada de briga">
              <p className="display text-[2em] text-orange">
                {st.foeRoll === null ? `Todo mundo rola contra ${st.fight.foe}!` : `${st.fight.foe} tirou ${st.foeRoll}`}
              </p>
              <ul className="flex flex-wrap gap-3">
                {st.fightRolls.map((r) => (
                  <li key={r.id} className={`scroll-px px-3 py-2 ${r.hit ? 'ring-4 ring-teal' : ''}`}>
                    <b>{name(r.id)}</b> · {r.roll ?? '…'}{st.foeRoll !== null && (r.hit ? ` · acertou${r.hit > 1 ? ' x2' : ''}!` : ' · errou')}
                  </li>
                ))}
              </ul>
              {st.phase === 'narrate' && <Scroll st={st} />}
            </div>
          )}
          {!st.fight && ['reveal', 'roll'].includes(st.phase) && winner && (
            <div className="px-panel p-4 space-y-4">
              <Answers st={st} winnerId={st.winnerId} name={name} />
              <p className="display text-[2em] text-teal">
                {st.phase === 'reveal' ? `Ideia de ${name(winner.authorId)}` : `→ ${name(winner.authorId)} rola o d20`}
                {st.dc !== null && <span className="text-orange"> · CD {st.dc} · {SKILL_LABEL[st.skill ?? ''] ?? ''}</span>}
              </p>
              {st.phase === 'roll' && st.skillReason && <p className="opacity-90 italic">{st.skillReason}</p>}
            </div>
          )}
          {(st.phase === 'result' || st.phase === 'narrate') && !(st.fight && st.fightRolls) && (
            st.roll === null ? <Scroll st={st} fallback="Ninguém agiu. A cena segue…" /> : (
              <div className="px-panel p-4 flex items-center gap-8">
                <span className={`display text-[6em] leading-none ${st.roll === 1 ? 'text-red' : st.roll === 20 ? 'text-orange' : ''}`}>{st.roll}</span>
                <div className="min-w-0">
                  <p className={`display ${st.outcome === 'disaster' ? 'text-red text-[3.4em]' : 'text-orange text-[2.2em]'}`}>{OUTCOME_TEXT[st.outcome ?? '']}</p>
                  <p>CD {st.dc} · {winner?.text}</p>
                  {st.phase === 'narrate' && <Scroll st={st} />}
                </div>
              </div>
            )
          )}
        </div>
      </section>

      {st.phase !== 'lobby' && (
        <footer aria-label="Placar" className="absolute inset-x-0 bottom-[12%] h-[9%]">
          {st.players.slice(0, 8).map((p, i) => (
            <span key={p.id} style={{ left: `${((slots[i] + 20) / 400) * 100}%` }}
              className={`nameplate absolute -translate-x-1/2 whitespace-nowrap ${i >= 4 ? 'top-1/2' : 'top-0'} ${p.connected ? '' : 'opacity-40'}`}>
              {p.name} <b className="text-orange">{p.score}</b>
            </span>
          ))}
        </footer>
      )}
      {st.phase !== 'lobby' && <Master st={st} left={left} />}
    </main>
  );
}

/** Cara do Mestre pelo resultado do dado. */
function outcomeFace(st: PublicRoomState): string {
  if (st.roll === 20 || st.outcome === 'critical') return 'surpreso';
  if (st.outcome === 'disaster') return 'malicia';
  if (st.outcome === 'fail' || st.outcome === 'cost') return 'bravo';
  return st.outcome ? 'rindo' : 'neutro';
}

/** Trilha por lugar (versão sorteada), tensão no dado e nos últimos 10 s, fanfarra no acerto. */
function useMusic(st: PublicRoomState, left: number | null) {
  useEffect(() => { setBackground(st.phase === 'lobby' ? 'menu' : 'ponte'); }, [st.phase === 'lobby']); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // TV sem gesto ainda: o primeiro toque/tecla libera a música do lobby
    const go = () => unlockMusic();
    addEventListener('pointerdown', go, { once: true }); addEventListener('keydown', go, { once: true });
    return () => { removeEventListener('pointerdown', go); removeEventListener('keydown', go); };
  }, []);
  const hurry = (st.phase === 'write' || st.phase === 'vote') && left !== null && left > 0 && left <= 10;
  const cueKey = st.phase === 'roll' ? `roll:${st.turn}` : hurry ? `hurry:${st.turn}:${st.phase}` : null;
  useEffect(() => { if (cueKey) playCue('tensao'); }, [cueKey]);
  const won = st.phase === 'result' && ['critical', 'full', 'success'].includes(st.outcome ?? '');
  useEffect(() => {
    if (st.phase === 'result') stopCue();
    // os arquivos de resultado trazem fanfarra + "uon-uon" juntos: só o começo (fanfarra)
    if (won) playCue('resultado', 5);
  }, [st.phase, st.turn, won]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Boca mexe enquanto a voz do Mestre toca; sem voz, pelo tamanho do texto. */
function useTalking(st: PublicRoomState): boolean {
  const [talking, setTalking] = useState(false);
  const key = st.phase === 'narrate' ? `${st.turn}:${st.audioHash ?? ''}` : null;
  useEffect(() => {
    if (!key) { setTalking(false); return; }
    setTalking(true);
    if (st.audioHash && voice) {
      const stop = () => setTalking(false);
      voice.addEventListener('ended', stop); voice.addEventListener('pause', stop);
      return () => { voice.removeEventListener('ended', stop); voice.removeEventListener('pause', stop); };
    }
    const ms = Math.min(8000, Math.max(1500, (st.narration ?? '').length * 50));
    const id = setTimeout(() => setTalking(false), ms);
    return () => clearTimeout(id);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return talking;
}

/** O Mestre: entra grandão no centro nos momentos de decisão e quando narra (boca mexendo). */
function Master({ st, left }: { st: PublicRoomState; left: number | null }) {
  const hurry = (st.phase === 'write' || st.phase === 'vote') && left !== null && left <= 10;
  // falas fixas do Mestre (voz clonada, geradas uma vez em /voz): boca mexe enquanto o áudio toca
  // O Mestre não comenta o dado (o dado gigante na tela faz isso): só avisa o tempo.
  const clip = hurry && left === 10 ? 'faltam-10' : null;
  const [saying, setSaying] = useState(false);
  useEffect(() => {
    if (!clip) return;
    const a = new Audio(`/voz/mestre-${clip}.mp3`);
    a.onplay = () => { setSaying(true); duck(true); };
    a.onended = a.onpause = () => { setSaying(false); duck(false); };
    a.play().catch(() => {});
    return () => { a.pause(); };
  }, [clip, st.turn]);
  const talking = useTalking(st) || saying;
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!talking) return;
    const id = setInterval(() => setFrame((f) => f + 1), 130);
    return () => clearInterval(id);
  }, [talking]);
  // Resultado e narração: o dado gigante e o NPC (com a voz dele) são as estrelas; o Mestre sai da frente.
  const moment = hurry;
  if (!moment) return null;
  const face = talking ? ['fala-a', 'fala-b', 'neutro'][frame % 3]
    : hurry ? 'fala-b' : st.phase === 'reveal' ? 'neutro' : outcomeFace(st);
  const line = hurry ? `Faltam ${left} segundos!` : null;
  return (
    <div className={`master-in absolute bottom-0 flex flex-col items-center pointer-events-none left-1/2 h-[52vh]`} data-master-face={face}>
      {line && (
        <div className="flex flex-col items-center -mb-[1vh]">
          <div className="bubble px-5 py-3 display text-[1.6em]" role="status">{line}</div>
          <span className="nameplate display mt-2">Mestre</span>
        </div>
      )}
      <img src={`/art/ponte/mestre-${face}.png`} alt="Mestre" className="pixel h-full w-auto min-h-0 flex-1" draggable={false} />
    </div>
  );
}

/** Timer em forma de lanterna (nosso mockup): pisca vermelho nos últimos 5 s. */
function Lantern({ s }: { s: number | null }) {
  if (s === null) return null;
  return (
    <div className={`lantern display ${s <= 5 ? 'text-red' : 'text-orange'}`} aria-label={`${s} segundos`}>
      <span className="text-[2.2em] leading-none">{s}</span><span className="text-[0.9em]">s</span>
    </div>
  );
}

/** Pergaminho: a conversa em balões, um de cada vez (os anteriores ficam esmaecidos). Passa quando todos leem no celular. */
function Scroll({ st, fallback }: { st: PublicRoomState; fallback?: string }) {
  const lines = st.lines.length ? st.lines : (st.narration ?? fallback) ? [{ who: 'mestre' as const, name: 'Mestre', text: (st.narration ?? fallback)! }] : [];
  if (!lines.length) return null;
  const on = st.players.filter((p) => p.connected);
  const read = on.filter((p) => st.doneIds.includes(p.id)).length, total = on.length;
  return (
    <div className="scroll-px mt-2 p-4 text-[1.2em] space-y-3" aria-label="Narração">
      {lines.slice(-3).map((l, i, arr) => {
        const current = i === arr.length - 1;
        return l.who === 'npc' ? (
          <div key={`${st.turn}:${st.lines.length - arr.length + i}`} className={`flex items-center gap-3 ${current ? '' : 'opacity-50'}`}>
            <img src={npcImg(st)} alt="" className="pixel h-[3em] w-auto" />
            <div><span className="nameplate display text-[.85em]">{l.name}</span><p className="font-semibold text-[1.15em]">{l.text}</p></div>
          </div>
        ) : (
          <p key={`${st.turn}:${st.lines.length - arr.length + i}`} className={`italic ${current ? '' : 'opacity-50'}`}>{l.text}</p>
        );
      })}
      {st.phase === 'narrate' && total > 0 && <p className="text-right text-[.8em] opacity-70">Leram: {read}/{total} · toque em Próximo no celular</p>}
    </div>
  );
}

const npcImg = (st: PublicRoomState) =>
  st.npc.id === 'pato' ? '/art/ponte/pato-furioso.png' : st.npc.id === 'pescador' ? '/art/ponte/pescador.png' : `/art/${st.location}/${st.npc.id}.png`;

/** Corações do grupo: cheios e vazios. */
function Hearts({ n }: { n: number }) {
  return (
    <span className="px-panel display px-3 py-1 text-[1.1em] text-red" aria-label={`${n} corações`}>
      {'♥'.repeat(n)}<span className="opacity-30">{'♥'.repeat(Math.max(0, 5 - n))}</span>
    </span>
  );
}

const HERO_IMG: Record<string, string> = { Grik: 'grik', Bramble: 'bramble', 'Sir Pipsqueak': 'pipsqueak', Bloop: 'bloop' };
const heroImg = (hero?: string) => `/art/ponte/${HERO_IMG[(hero ?? '').replace(/ \d+$/, '')] ?? 'grik'}.png`;

/** Cartões de ideia espalhados (inspiração: cartazes pregados). Autor só aparece depois da votação. */
function Answers({ st, winnerId, name }: { st: PublicRoomState; winnerId?: string | null; name?: (id?: string) => string }) {
  const tilt = [-2, 1.5, -1, 2, -1.5, 1, -2.5, 2.5];
  return (
    <ul className="flex flex-wrap justify-center gap-[1.6vw]">
      {st.answers.map((a, k) => {
        const author = st.players.find((p) => p.id === a.authorId);
        const win = a.id === winnerId;
        return (
          <li key={a.id} style={{ transform: `rotate(${tilt[k % tilt.length]}deg)` }}
            className={`scroll-px relative w-[clamp(220px,26vw,900px)] p-4 pt-5 ${win ? 'ring-4 ring-teal scale-105' : ''} ${winnerId && !win ? 'opacity-60' : ''}`}>
            {name && author && (
              <div className="absolute -top-[1.6em] left-3 flex items-end gap-2">
                <img src={heroImg(author.hero)} alt="" className="pixel h-[2.6em] w-auto" />
                <span className="nameplate display">{author.name}</span>
              </div>
            )}
            <p className="text-[1.25em] font-semibold text-center">{a.text}</p>
            <div className="mt-2 flex flex-wrap gap-2 items-center justify-center">
              {a.cardIds.map((id) => { const c = cardById(id); return c && <CardChip key={id} card={c} />; })}
              {name && a.authorId && <span className="display ml-auto text-red-ink">{a.votes} voto(s)</span>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Roulette({ st }: { st: PublicRoomState }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((x) => x + 1), 120);
    return () => clearInterval(id);
  }, []);
  const tied = st.answers.filter((a) => st.tiedIds.includes(a.id));
  return (
    <div className="space-y-3">
      <p className="display text-[2.4em] text-orange">Empate! Roleta…</p>
      <ul className="grid md:grid-cols-2 gap-3">
        {tied.map((a, k) => (
          <li key={a.id} className={`rounded-xl p-4 transition-colors ${k === i % tied.length ? 'bg-orange text-navy' : 'bg-navy-700'}`}>{a.text}</li>
        ))}
      </ul>
    </div>
  );
}

/** QR do mestre leva o token de host: só aparece enquanto alguém segura o botão. */
function GmAccess({ room }: { room: Created }) {
  const [show, setShow] = useState(false);
  const on = () => setShow(true);
  const off = () => setShow(false);
  const key = (v: boolean) => (e: React.KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setShow(v); } };
  return (
    <div className="flex items-center gap-3">
      <button type="button"
        className="select-none touch-none rounded-lg border-2 border-teal px-4 py-2 font-bold"
        onPointerDown={on} onPointerUp={off} onPointerLeave={off} onPointerCancel={off} onBlur={off}
        onKeyDown={key(true)} onKeyUp={key(false)} onContextMenu={(e) => e.preventDefault()}>
        Segure para mostrar o QR do mestre
      </button>
      {show && <img src={room.gmQrDataUrl} alt="QR do mestre" className="w-32 rounded bg-white p-1" />}
      {room.gmUrl && <a className="underline text-teal" href={room.gmUrl} target="_blank" rel="noreferrer">ou abra o painel nesta tela</a>}
    </div>
  );
}
