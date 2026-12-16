import { useEffect, useState } from 'react';
import { SKILLS } from '@drnd/shared';
import { call, errorText, useRoomState } from '../net';
import { narrate, OUTCOME_TEXT, SKILL_LABEL } from '../ui';

/** Mestre humano no celular. Token chega no #t= do QR (não vai ao servidor na URL). */
export function Gm() {
  const code = (new URLSearchParams(location.search).get('code') ?? '').toUpperCase();
  const token = new URLSearchParams(location.hash.slice(1)).get('t') ?? sessionStorage.getItem(`drnd:gm:${code}`) ?? '';
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState('');
  const { state: st } = useRoomState();

  useEffect(() => {
    call('gm:join', { code, hostToken: token }).then((r) => {
      if (r.error) return setErr(errorText(r.error));
      sessionStorage.setItem(`drnd:gm:${code}`, token);
      history.replaceState(null, '', `/gm?code=${code}`);
      setOk(true);
    });
  }, []);

  const act = async (ev: string, body: unknown = {}) => { const r = await call(ev, body); setErr(r.error ? errorText(r.error) : ''); };

  if (!ok || !st) return <main className="p-5">{err ? <p role="alert" className="text-red font-bold">{err}</p> : 'Conectando…'}</main>;
  const winner = st.answers.find((a) => a.id === st.winnerId);

  return (
    <main className="min-h-full max-w-md mx-auto p-5 space-y-4">
      <h1 className="display text-3xl text-orange">Mestre · {st.code}</h1>
      <p className="opacity-80">Etapa: <b>{st.phase}</b> · {st.players.length} jogador(es)</p>
      {st.phase === 'lobby' && (
        <button className="w-full rounded-lg bg-orange text-navy p-4 display text-2xl disabled:opacity-40"
          disabled={st.players.length < 1} onClick={() => act('turn:start')}>Começar turno</button>
      )}
      {st.turn > 0 && <p className="rounded-lg bg-cream text-navy p-3"><b className="text-red-ink">Turno {st.turn}:</b> {st.prompt}</p>}
      {winner && <p className="rounded-lg bg-navy-700 p-3">Vencedora: <b>{winner.text}</b></p>}
      {st.phase === 'skill' && (
        <div className="grid grid-cols-2 gap-2">
          {SKILLS.map((s) => <button key={s} className="rounded-lg bg-teal text-navy p-3 font-bold" onClick={() => act('dm:skill', { skill: s })}>{SKILL_LABEL[s]}</button>)}
        </div>
      )}
      {st.phase === 'narrate' && (
        <div className="space-y-3">
          <p className="text-xl">{st.roll === null ? 'Ninguém agiu.' : `Rolou ${st.roll}: ${OUTCOME_TEXT[st.outcome ?? '']}`}. Narre em voz alta.</p>
          <p className="italic opacity-90">Sugestão: {narrate(st.outcome, winner?.text)}</p>
          <button className="w-full rounded-lg bg-orange text-navy p-4 display text-2xl" onClick={() => act('dm:next')}>Próximo turno</button>
        </div>
      )}
      {err && <p role="alert" className="text-red font-bold">{err}</p>}
    </main>
  );
}
