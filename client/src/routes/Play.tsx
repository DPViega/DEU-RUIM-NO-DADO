import { useEffect, useState } from 'react';
import { MISSION_A, type Card, type PublicRoomState } from '@drnd/shared';
import { call, errorText, tokenKey, useCountdown, useRoomState } from '../net';
import { CARD_COLOR, CARD_LABEL, CardChip, cardById, OUTCOME_TEXT, Timer, SKILL_LABEL } from '../ui';

const MAX = 120;
const len = (s: string) => [...s.trim()].length;

export function Play() {
  const params = new URLSearchParams(location.search);
  const [code, setCode] = useState((params.get('code') ?? '').toUpperCase());
  const [name, setName] = useState('');
  const [me, setMe] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const { state, hand, kicked } = useRoomState();

  const join = async (c: string, n: string, token?: string) => {
    const r = await call('room:join', { code: c, name: n, token });
    if (r.error) return setErr(errorText(r.error));
    localStorage.setItem(tokenKey(c), JSON.stringify({ token: r.token, name: n }));
    setMe(r.playerId as string); setErr('');
  };

  useEffect(() => {
    if (!code) return;
    const saved = JSON.parse(localStorage.getItem(tokenKey(code)) ?? 'null');
    if (saved) void join(code, saved.name, saved.token);
  }, []);

  if (kicked) return <Shell><p className="text-xl">Você abriu o jogo em outra aba. Continue por lá.</p></Shell>;

  if (!me) {
    return (
      <Shell>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void join(code, name.trim()); }}>
          <h1 className="display text-4xl text-orange">Entrar</h1>
          <label className="block">Código da sala
            <input className="mt-1 w-full rounded-lg bg-cream text-navy p-3 display text-3xl tracking-widest" value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))}
              inputMode="text" autoCapitalize="characters" required minLength={4} maxLength={4} name="code" />
          </label>
          <label className="block">Seu apelido
            <input className="mt-1 w-full rounded-lg bg-cream text-navy p-3 text-xl" value={name}
              onChange={(e) => setName(e.target.value.slice(0, 16))} required maxLength={16} name="name" autoComplete="nickname" />
          </label>
          {err && <p role="alert" className="text-red font-bold">{err}</p>}
          <button className="w-full rounded-lg bg-orange text-navy p-4 display text-2xl">Entrar</button>
        </form>
      </Shell>
    );
  }
  if (!state) return <Shell><p>Conectando…</p></Shell>;
  return <Turn st={state} me={me} hand={hand} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="min-h-full max-w-md mx-auto p-5 flex flex-col justify-center">{children}</main>;
}

/** Faixa inclinada de fase (mockup 03): MÃO, VOTAR, ROLAR. */
function Banner({ text, color }: { text: string; color: string }) {
  return (
    <div className="-rotate-2 mx-auto w-fit px-6 py-1 display text-4xl text-cream drop-shadow-[0_3px_0_#071A3A]"
      style={{ background: color, boxShadow: '0 4px 0 0 #3A2414, 0 -4px 0 0 #3A2414, 4px 0 0 0 #3A2414, -4px 0 0 0 #3A2414' }}>{text}</div>
  );
}

/** Carta da mão: retângulo alto, cor do tipo, inclinada em leque. */
function HandCard({ card, on, i, n, onClick }: { card: Card; on: boolean; i: number; n: number; onClick: () => void }) {
  const tilt = (i - (n - 1) / 2) * 7;
  return (
    <button type="button" aria-pressed={on} onClick={onClick} aria-label={`${CARD_LABEL[card.type]}: ${card.title}`}
      className={`relative w-[23%] aspect-[3/4] p-1.5 flex flex-col justify-between text-left transition-transform ${on ? '-translate-y-4 ring-4 ring-teal' : ''}`}
      style={{ background: CARD_COLOR[card.type], transform: `rotate(${tilt}deg)${on ? ' translateY(-14px)' : ''}`,
        boxShadow: '0 3px 0 0 #3A2414, 0 -3px 0 0 #3A2414, 3px 0 0 0 #3A2414, -3px 0 0 0 #3A2414' }}>
      <span className="display text-[.65rem] text-cream/80">{CARD_LABEL[card.type]}</span>
      <span className="display text-[.8rem] leading-tight text-cream">{card.title}</span>
    </button>
  );
}

function Turn({ st, me, hand }: { st: PublicRoomState; me: string; hand: ReturnType<typeof useRoomState>['hand'] }) {
  const left = useCountdown(st.deadline);
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [mine, setMine] = useState('');
  const [absurd, setAbsurd] = useState(false);
  const [err, setErr] = useState('');
  const done = st.doneIds.includes(me);
  const winner = st.answers.find((a) => a.id === st.winnerId);
  const winCards = (winner?.cardIds ?? []).map(cardById).filter((c): c is Card => !!c);

  useEffect(() => { if (st.phase === 'write') { setText(''); setPicked([]); setAbsurd(false); } setErr(''); }, [st.phase]);

  const act = async (ev: string, body: unknown = {}) => {
    const r = await call(ev, body);
    setErr(r.error ? errorText(r.error) : '');
    return !r.error;
  };
  const wait = (msg: string) => <p className="text-center text-xl py-10">{msg}</p>;

  return (
    <main className="min-h-full max-w-md mx-auto px-4 pb-6 pt-3 space-y-4 bg-[radial-gradient(circle_at_50%_0%,#0E2A57,#071A3A_70%)]" aria-live="polite">
      <header className="flex justify-between items-center">
        <span className="display text-2xl leading-none"><span className="text-orange">Deu ruim</span><br /><span className="text-teal text-lg">no dado!</span></span>
        <div className="flex items-center gap-2">
          {st.turn > 0 && <span className="text-red display" aria-label={`${st.hearts} corações`}>{'♥'.repeat(st.hearts)}</span>}
          <span className="px-panel px-3 py-1"><Timer s={left} /></span>
        </div>
      </header>

      {st.phase === 'lobby' && (
        <div className="space-y-3">
          <p className="text-xl">Você está dentro. Esperando a TV começar…</p>
          <p className="opacity-90"><b className="display text-orange">{st.mission.title}.</b> {MISSION_A.intro}</p>
        </div>
      )}

      {st.phase === 'write' && (done ? wait('Enviado! Olhe a TV.') : (
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          if (await act('turn:submit', { text, cardIds: picked })) setMine(text.trim());
        }}>
          <Banner text={st.fight ? `Briga! ${st.fight.foe} ${st.fight.hp}/${st.fight.max}` : st.detour ? 'Desvio!' : 'Mão'} color={st.fight ? '#7B45C4' : '#E8432E'} />
          <p className="px-panel p-3 text-[1.05rem] font-semibold">
            <span className="nameplate display text-xs mr-2">{st.npc.name}</span>{st.prompt}
          </p>
          <label className="block relative">
            <span className="sr-only">O que o grupo faz?</span>
            <textarea className="scroll-px w-full p-4 pb-8 text-lg font-semibold resize-none placeholder:text-navy/50" rows={4} value={text}
              placeholder="Sua ideia maluca…" onChange={(e) => setText(e.target.value)} name="text" />
            <span className={`absolute right-3 bottom-3 px-2 display text-sm bg-navy-700 ${len(text) > MAX ? 'text-red' : 'text-cream'}`}>{len(text)}/{MAX}</span>
          </label>
          <fieldset>
            <legend className="mb-3 text-sm opacity-90">Use até 2 cartas (CD −2 se a perícia combinar)</legend>
            <div className="flex justify-center gap-1 pt-3">
              {hand.map((c, i) => {
                const on = picked.includes(c.id);
                return <HandCard key={c.id} card={c} on={on} i={i} n={hand.length}
                  onClick={() => setPicked(on ? picked.filter((x) => x !== c.id) : picked.length < 2 ? [...picked, c.id] : picked)} />;
              })}
            </div>
          </fieldset>
          <button className="btn-px w-full display text-3xl py-2 disabled:opacity-40" disabled={len(text) < 1 || len(text) > MAX}>Enviar ➤</button>
        </form>
      ))}

      {st.phase === 'vote' && (done ? wait('Voto dado. Olhe a TV.') : (
        <div className="space-y-3">
          <Banner text="Votar" color="#1FB5C1" />
          <p className="text-center">Toque na melhor ideia</p>
          {st.answers.filter((a) => a.text !== mine).map((a) => (
            <button key={a.id} className="scroll-px w-full p-3 text-left" onClick={() => act('turn:vote', { answerId: a.id, absurd })}>
              <span className="block text-lg font-semibold">{a.text}</span>
              <span className="flex flex-wrap gap-1 mt-1">{a.cardIds.map((id) => { const c = cardById(id); return c && <CardChip key={id} card={c} />; })}</span>
            </button>
          ))}
          <button type="button" aria-pressed={absurd} onClick={() => setAbsurd(!absurd)}
            className={`w-full display text-2xl py-2 ${absurd ? 'btn-px !bg-red text-cream' : 'px-panel'}`}>
            {absurd ? 'Absurdo! ✸ (CD +4)' : 'Achei absurda? Toque aqui'}
          </button>
        </div>
      ))}

      {st.phase === 'tiebreak' && <p className="display text-3xl text-orange text-center py-10">Empate! Olhe a roleta na TV.</p>}

      {st.phase === 'reveal' && winner && (
        winner.authorId === me ? <p className="display text-3xl text-teal text-center py-10">Sua ideia venceu! Prepare o dado.</p>
        : winCards.length > 0 && !done ? (
          <div className="space-y-3">
            <Banner text="Usou a carta?" color="#7B45C4" />
            <p className="scroll-px p-3 text-lg font-semibold">“{winner.text}”</p>
            <p className="text-center">A ideia vencedora usou {winCards.length > 1 ? 'as cartas' : 'a carta'} de verdade?</p>
            <div className="flex flex-wrap justify-center gap-2">{winCards.map((c) => <CardChip key={c.id} card={c} big />)}</div>
            <div className="grid grid-cols-2 gap-3">
              <button className="btn-px !bg-teal py-3 text-3xl" aria-label="Sim, usou" onClick={() => act('turn:cardUsed', { used: true })}>👍 Usou</button>
              <button className="px-panel py-3 text-3xl" aria-label="Não usou" onClick={() => act('turn:cardUsed', { used: false })}>👎 Não</button>
            </div>
            <p className="text-sm opacity-80 text-center">Se a maioria disser que sim, a carta deixa o teste mais fácil.</p>
          </div>
        ) : wait('Olhe a TV.')
      )}

      {st.phase === 'roll' && st.fight && (
        done ? wait('Dado rolado! Olhe a TV.') : (
          <div className="space-y-4 text-center">
            <Banner text="Golpe!" color="#7B45C4" />
            <p className="text-lg">Role contra {st.fight.foe}. Passou do dado dele, acertou!</p>
            <button className="btn-px w-full aspect-square display text-5xl" onClick={() => act('dice:roll')}>Rolar o d20</button>
          </div>
        )
      )}

      {st.phase === 'roll' && !st.fight && (
        winner?.authorId === me ? (
          <div className="space-y-4 text-center">
            <Banner text="Rolar" color="#E8432E" />
            <p className="display text-3xl text-teal">Sua vez! {SKILL_LABEL[st.skill ?? ''] ?? ''}</p>
            {st.skillReason && <p className="opacity-90 italic">{st.skillReason}</p>}
            <button className="btn-px w-full aspect-square display text-5xl" onClick={() => act('dice:roll')}>{`Rolar o d20`}<br /><span className="text-2xl">CD {st.dc}</span></button>
          </div>
        ) : wait('Olhe a TV.')
      )}

      {st.phase === 'narrate' && (() => {
        const l = st.lines[st.lines.length - 1];
        return (
          <div className="space-y-4">
            {l && <p className="scroll-px p-4 text-lg">
              {l.who === 'npc' ? <><span className="nameplate display text-xs mr-2">{l.name}</span><b>{l.text}</b></> : <i>{l.text}</i>}
            </p>}
            <button type="button" disabled={done} onClick={() => act('turn:read', { page: st.page })}
              className="btn-px w-full display text-3xl py-2 disabled:opacity-40">{done ? 'Esperando o grupo…' : 'Próximo ▶'}</button>
          </div>
        );
      })()}

      {st.phase === 'result' && (
        <p className={`display text-4xl text-center py-8 ${st.outcome === 'disaster' ? 'text-red' : 'text-orange'}`}>
          {st.roll === null ? 'A cena segue…' : `${st.roll} · ${OUTCOME_TEXT[st.outcome ?? '']}`}
        </p>
      )}

      {st.phase === 'end' && st.ending && (
        <div className="space-y-3 text-center py-6">
          <p className="display text-4xl text-orange">{st.ending.kind === 'dead' ? 'Deu ruim de vez!' : 'Fim da missão!'}</p>
          <p className="text-lg">{st.ending.text}</p>
          <p className="opacity-80">Olhe a TV para jogar de novo.</p>
        </div>
      )}

      {err && <p role="alert" className="text-red font-bold">{err}</p>}
    </main>
  );
}
