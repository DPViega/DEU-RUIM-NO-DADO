import { useEffect, useRef, useState } from 'react';
import type { PublicRoomState } from '@drnd/shared';
import { call, useCountdown, useRoomState } from '../net';
import { Scene } from '../scene/Scene';
import { SCENE_BRIDGE } from '@drnd/shared';
import { CardChip, cardById, OUTCOME_TEXT, SKILL_LABEL, Timer } from '../ui';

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
  try { await document.documentElement.requestFullscreen?.(); } catch { /* recusado */ }
  try { if (window.isSecureContext) await (navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<unknown> } }).wakeLock?.request('screen'); } catch { /* sem wake lock */ }
  const r = await call('turn:start');
  return r?.error ? 'Não consegui começar. Recarregue a TV.' : null;
}

/** Toca a narração quando o áudio chega. Erro de áudio: o texto já está na tela. */
function useNarrationAudio(hash: string | null) {
  useEffect(() => {
    if (!hash || !voice) return;
    voice.src = `/audio/${hash}`;
    voice.play().catch(() => {});
    return () => { voice.pause(); voice.removeAttribute('src'); voice.load(); };
  }, [hash]);
}

function Stage({ room, st }: { room: Created; st: PublicRoomState }) {
  const left = useCountdown(st.deadline);
  useNarrationAudio(st.phase === 'narrate' ? st.audioHash : null);
  const [starting, setStarting] = useState(false);
  const [startErr, setStartErr] = useState('');
  const start = async () => { setStarting(true); const e = await begin(); if (e) { setStartErr(e); setStarting(false); } };
  const name = (id?: string) => st.players.find((p) => p.id === id)?.name ?? '?';
  const winner = st.answers.find((a) => a.id === st.winnerId);

  return (
    <main className="h-dvh overflow-hidden grid grid-rows-[auto_1fr] gap-[2vh] p-[2.5vw] text-[clamp(16px,1.4vw,80px)]">
      <header className="flex items-center justify-between">
        <h1 className="display text-[2em] text-orange">Deu ruim no dado!</h1>
        <div className="flex items-center gap-6">
          <span className="display text-[1.3em]">Sala <b className="text-teal">{room.code}</b></span>
          <Timer s={left} />
        </div>
      </header>

      {st.phase === 'lobby' ? (
        <section className="grid md:grid-cols-[1fr_auto] gap-8 items-center">
          <div className="space-y-4">
            <p className="display text-[3em] leading-none">Entre pelo celular</p>
            <p className="text-[1.3em]">Escaneie o QR ou abra <b className="text-teal">{room.playUrl ? new URL(room.playUrl).host : location.host}/play</b> e digite <b className="display text-orange text-[1.4em]">{room.code}</b></p>
            <ul className="flex flex-wrap gap-3" aria-label="Jogadores na sala">
              {st.players.map((p) => <li key={p.id} className="rounded-lg bg-navy-700 px-4 py-2">{p.name}</li>)}
              {st.players.length === 0 && <li className="opacity-70">Ninguém ainda…</li>}
            </ul>
            <button type="button" className="rounded-xl bg-orange text-navy px-8 py-4 display text-[2em] disabled:opacity-40"
              disabled={st.players.length < 1 || starting} onClick={() => void start()}>Começar</button>
            {startErr && <p role="alert" className="text-red font-bold">{startErr}</p>}
            {DEBUG && room.gmQrDataUrl && <GmAccess room={room} />}
          </div>
          {room.qrDataUrl && <img src={room.qrDataUrl} alt={`QR para entrar na sala ${room.code}`} className="w-[22vw] min-w-48 rounded-xl bg-white p-3" />}
        </section>
      ) : (
        <div className="min-h-0 grid grid-rows-[auto_1fr_auto] gap-[2vh]">
          <Scene layers={st.layers} compact={['vote', 'tiebreak', 'reveal', 'roll'].includes(st.phase)} />
          <section className="min-h-0 overflow-hidden" aria-live="polite">
            {st.phase === 'write' && (
              <div className="space-y-3">
                {st.turn === 1 && <p className="opacity-90"><b className="display text-orange">{SCENE_BRIDGE.title}.</b> {SCENE_BRIDGE.intro}</p>}
                <p className="rounded-xl bg-cream text-navy p-5 text-[1.6em] font-semibold"><span className="display text-red-ink">Turno {st.turn}:</span> {st.prompt}</p>
                <p className="text-[1.1em] opacity-90">Escrevam no celular. Já enviaram: {st.doneIds.map(name).join(', ') || 'ninguém'}</p>
              </div>
            )}
            {st.phase === 'vote' && <p className="mb-3 opacity-90">Turno {st.turn}: {st.prompt}</p>}
            {st.phase === 'vote' && <Answers st={st} />}
            {st.phase === 'tiebreak' && <Roulette st={st} />}
            {['reveal', 'roll'].includes(st.phase) && winner && (
              <div className="space-y-4">
                <Answers st={st} winnerId={st.winnerId} name={name} />
                <p className="display text-[2em] text-teal">
                  {st.phase === 'reveal' ? 'O mestre pensa…' : `→ ${name(winner.authorId)} rola o d20`}
                  {st.dc !== null && <span className="text-orange"> · CD {st.dc} · {SKILL_LABEL[st.skill ?? ''] ?? ''}</span>}
                </p>
                {st.phase === 'roll' && st.skillReason && <p className="opacity-90 italic">{st.skillReason}</p>}
              </div>
            )}
            {(st.phase === 'result' || st.phase === 'narrate') && (
              st.roll === null ? <Scroll st={st} fallback="Ninguém agiu. A cena segue…" /> : (
                <div className="flex items-center gap-8">
                  <span className={`display text-[7em] leading-none ${st.roll === 1 ? 'text-red' : st.roll === 20 ? 'text-orange' : ''}`}>{st.roll}</span>
                  <div>
                    <p className={`display ${st.outcome === 'disaster' ? 'text-red text-[4em]' : 'text-orange text-[2.4em]'}`}>{OUTCOME_TEXT[st.outcome ?? '']}</p>
                    <p>CD {st.dc} · {winner?.text}</p>
                    {st.phase === 'narrate' && <Scroll st={st} />}
                  </div>
                </div>
              )
            )}
          </section>
          <footer className="flex flex-wrap gap-[1em] opacity-90" aria-label="Placar">
            {st.players.map((p) => (
              <span key={p.id} className={p.connected ? '' : 'opacity-40'}>{p.name} <b className="text-orange">{p.score}</b></span>
            ))}
          </footer>
        </div>
      )}
    </main>
  );
}

/** Pergaminho: narração do mestre e a fala do NPC. */
function Scroll({ st, fallback }: { st: PublicRoomState; fallback?: string }) {
  const text = st.narration ?? fallback;
  if (!text) return null;
  return (
    <div className="mt-2 rounded-xl bg-cream text-navy p-4 text-[1.2em]" aria-label="Narração">
      <p className="italic">{text}</p>
      {st.npcLine && <p className="mt-2 font-semibold"><span className="display text-red-ink">Pato:</span> {st.npcLine}</p>}
    </div>
  );
}

function Answers({ st, winnerId, name }: { st: PublicRoomState; winnerId?: string | null; name?: (id?: string) => string }) {
  return (
    <ul className="grid md:grid-cols-2 gap-3">
      {st.answers.map((a) => (
        <li key={a.id} className={`rounded-xl p-4 ${a.id === winnerId ? 'bg-cream text-navy ring-4 ring-teal' : 'bg-navy-700'}`}>
          <p className="text-[1.2em] font-semibold">{a.text}</p>
          <div className="mt-2 flex flex-wrap gap-2 items-center">
            {a.cardIds.map((id) => { const c = cardById(id); return c && <CardChip key={id} card={c} />; })}
            {name && a.authorId && <span className="ml-auto">{name(a.authorId)} · {a.votes} voto(s)</span>}
          </div>
        </li>
      ))}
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
