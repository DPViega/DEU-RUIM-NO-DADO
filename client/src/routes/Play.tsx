import { useEffect, useState } from 'react';
import { SCENE_BRIDGE, type PublicRoomState } from '@drnd/shared';
import { call, errorText, tokenKey, useCountdown, useRoomState } from '../net';
import { CardChip, cardById, OUTCOME_TEXT, Timer, SKILL_LABEL } from '../ui';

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

function Turn({ st, me, hand }: { st: PublicRoomState; me: string; hand: ReturnType<typeof useRoomState>['hand'] }) {
  const left = useCountdown(st.deadline);
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [mine, setMine] = useState('');
  const [absurd, setAbsurd] = useState(false);
  const [err, setErr] = useState('');
  const done = st.doneIds.includes(me);
  const winner = st.answers.find((a) => a.id === st.winnerId);

  useEffect(() => { if (st.phase === 'write') { setText(''); setPicked([]); setAbsurd(false); } setErr(''); }, [st.phase]);

  const act = async (ev: string, body: unknown = {}) => {
    const r = await call(ev, body);
    setErr(r.error ? errorText(r.error) : '');
    return !r.error;
  };

  return (
    <main className="min-h-full max-w-md mx-auto p-5 space-y-4" aria-live="polite">
      <header className="flex justify-between items-center">
        <span className="display text-xl text-orange">Sala {st.code}</span>
        <Timer s={left} />
      </header>

      {st.phase === 'lobby' && (
        <div className="space-y-3">
          <p className="text-xl">Você está dentro. Esperando a TV começar…</p>
          <p className="opacity-90"><b className="display text-orange">{SCENE_BRIDGE.title}.</b> {SCENE_BRIDGE.intro}</p>
        </div>
      )}

      {st.phase === 'write' && (done ? <p className="text-xl">Enviado! Olhe a TV.</p> : (
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          if (await act('turn:submit', { text, cardIds: picked })) setMine(text.trim());
        }}>
          <p className="rounded-lg bg-cream text-navy p-3 font-semibold"><span className="text-red-ink">Turno {st.turn}:</span> {st.prompt}</p>
          <fieldset>
            <legend className="mb-2">Sua mão (até 2)</legend>
            <div className="grid grid-cols-2 gap-2">
              {hand.map((c) => {
                const on = picked.includes(c.id);
                return (
                  <button type="button" key={c.id} aria-pressed={on}
                    onClick={() => setPicked(on ? picked.filter((x) => x !== c.id) : picked.length < 2 ? [...picked, c.id] : picked)}
                    className={`rounded-lg p-2 text-left ${on ? 'ring-4 ring-teal' : 'opacity-90'}`}>
                    <CardChip card={c} />
                  </button>
                );
              })}
            </div>
          </fieldset>
          <label className="block">O que o grupo faz?
            <textarea className="mt-1 w-full rounded-lg bg-cream text-navy p-3 text-lg" rows={3} value={text}
              onChange={(e) => setText(e.target.value)} name="text" />
          </label>
          <div className="flex justify-between items-center">
            <span className={len(text) > MAX ? 'text-red font-bold' : 'opacity-80'}>{len(text)}/{MAX}</span>
            <button className="rounded-lg bg-orange text-navy px-6 py-3 display text-xl disabled:opacity-40" disabled={len(text) < 1 || len(text) > MAX}>Enviar</button>
          </div>
        </form>
      ))}

      {st.phase === 'vote' && (done ? <p className="text-xl">Voto dado. Olhe a TV.</p> : (
        <div className="space-y-3">
          <p className="display text-2xl">Vote na melhor ideia</p>
          <label className="flex items-center gap-2"><input type="checkbox" checked={absurd} onChange={(e) => setAbsurd(e.target.checked)} /> Achei absurda (CD +4)</label>
          {st.answers.filter((a) => a.text !== mine).map((a) => (
            <button key={a.id} className="w-full rounded-lg bg-navy-700 p-3 text-left" onClick={() => act('turn:vote', { answerId: a.id, absurd })}>
              <span className="block text-lg">{a.text}</span>
              <span className="flex gap-1 mt-1">{a.cardIds.map((id) => { const c = cardById(id); return c && <CardChip key={id} card={c} />; })}</span>
            </button>
          ))}
        </div>
      ))}

      {st.phase === 'tiebreak' && <p className="display text-3xl text-orange">Empate! Olhe a roleta na TV.</p>}

      {st.phase === 'reveal' && winner && (
        winner.authorId === me ? <p className="display text-3xl text-teal">Sua ideia venceu! Prepare o dado.</p>
        : winner.cardIds.length > 0 && !done ? (
          <div className="space-y-3">
            <p className="text-xl">A ideia vencedora usou a carta?</p>
            <div className="grid grid-cols-2 gap-3">
              <button className="rounded-lg bg-teal text-navy p-4 text-3xl" aria-label="Sim, usou" onClick={() => act('turn:cardUsed', { used: true })}>👍</button>
              <button className="rounded-lg bg-navy-700 p-4 text-3xl" aria-label="Não usou" onClick={() => act('turn:cardUsed', { used: false })}>👎</button>
            </div>
          </div>
        ) : <p className="text-xl">Olhe a TV.</p>
      )}

      {st.phase === 'roll' && (
        winner?.authorId === me ? (
          <div className="space-y-3 text-center">
            <p className="display text-3xl text-teal">Role {SKILL_LABEL[st.skill ?? ''] ?? ''}</p>
            {st.skillReason && <p className="opacity-90 italic">{st.skillReason}</p>}
            <button className="w-full aspect-square rounded-full bg-orange text-navy display text-5xl"
              onClick={() => act('dice:roll')}>{`Rolar d20 · CD ${st.dc}`}</button>
          </div>
        ) : <p className="text-xl">Olhe a TV.</p>
      )}

      {(st.phase === 'result' || st.phase === 'narrate') && (
        <p className={`display text-4xl ${st.outcome === 'disaster' ? 'text-red' : 'text-orange'}`}>
          {st.roll === null ? 'A cena segue…' : `${st.roll} · ${OUTCOME_TEXT[st.outcome ?? '']}`}
        </p>
      )}

      {err && <p role="alert" className="text-red font-bold">{err}</p>}
    </main>
  );
}
