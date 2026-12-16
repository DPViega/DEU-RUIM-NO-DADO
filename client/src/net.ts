import { io, type Socket } from 'socket.io-client';
import { useEffect, useState } from 'react';
import type { Card, PublicRoomState } from '@drnd/shared';

export type Ack = { ok?: true; error?: string; [k: string]: unknown };

let sock: Socket | null = null;
export function socket(): Socket {
  sock ??= io({ transports: ['websocket'] });
  return sock;
}

export const call = (ev: string, body: unknown = {}) =>
  new Promise<Ack>((res) => socket().emit(ev, body, (r: Ack) => res(r)));

export const tokenKey = (code: string) => `drnd:token:${code}`;

export function useRoomState() {
  const [state, setState] = useState<PublicRoomState | null>(null);
  const [hand, setHand] = useState<Card[]>([]);
  const [kicked, setKicked] = useState(false);
  useEffect(() => {
    const s = socket();
    const onState = (st: PublicRoomState) => setState(st);
    const onHand = (h: { cards: Card[] }) => setHand(h.cards);
    const onKick = () => setKicked(true);
    s.on('state:update', onState); s.on('hand:update', onHand); s.on('kicked', onKick);
    return () => { s.off('state:update', onState); s.off('hand:update', onHand); s.off('kicked', onKick); };
  }, []);
  return { state, hand, kicked };
}

/** Segundos restantes até o deadline do servidor (relógio local; ok na mesma rede). */
export function useCountdown(deadline: number | null) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!deadline) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [deadline]);
  return deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : null;
}

export const ERRORS: Record<string, string> = {
  INVALID: 'Algo não confere. Confira o texto.',
  ROOM_NOT_FOUND: 'Sala não encontrada.',
  ROOM_FULL: 'Sala cheia (6 jogadores).',
  SELF_VOTE: 'Você não pode votar na própria ideia.',
  ALREADY_DONE: 'Você já enviou.',
  NOT_YOUR_ROLL: 'Não é sua vez de rolar.',
  WRONG_PHASE: 'Essa etapa já passou.',
  NOT_GM: 'Só o mestre pode fazer isso.',
  INTERNAL: 'Deu ruim no servidor. Tente de novo.',
};
export const errorText = (code?: string) => (code ? ERRORS[code] ?? code : '');
