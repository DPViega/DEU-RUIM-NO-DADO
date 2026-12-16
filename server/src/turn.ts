import {
  applyOutcome, CARDS, SITUATIONS, computeDC, resolveRoll, SCENE_BRIDGE,
  type Card, type Layers, type Outcome, type Phase, type PublicRoomState, type Skill, type TurnSubmit, type TurnVote,
} from '@drnd/shared';
import { newToken } from './tokens';

export const TIMES = { write: 60_000, vote: 45_000, tiebreak: 3_000, reveal: 15_000, revealNoCard: 5_000, roll: 20_000, result: 2_000 } as const;
export const HAND_SIZE = 4;

export class TurnError extends Error {}

type TPlayer = { id: string; name: string; connected: boolean; score: number; hand: Card[] };
type Answer = { id: string; authorId: string; text: string; cardIds: string[]; votes: { voterId: string; absurd: boolean }[] };
export type TurnMetrics = { writeMs: number; voteMs: number; deadMs: number; narrateMs: number; cardUsed: boolean };
export type TurnOpts = { now: () => number; rand: (min: number, max: number) => number; onMetrics?: (m: TurnMetrics) => void };

export class TurnMachine {
  private players = new Map<string, TPlayer>();
  private phase: Phase = 'lobby';
  private deadline: number | null = null;
  private answers: Answer[] = [];
  private done = new Set<string>();
  private winnerId: string | null = null;
  private tiedIds: string[] = [];
  private cardUsed = new Map<string, boolean>();
  private skill: Skill | null = null;
  private dc: number | null = null;
  private rollValue: number | null = null;
  private outcome: Outcome | null = null;
  private layers: Layers = { ...SCENE_BRIDGE.layers };
  private marks: Partial<Record<Phase, number>> = {};
  private turn = 0;

  constructor(public opts: TurnOpts) {}

  addPlayer(id: string, name: string): void {
    if (!this.players.has(id)) this.players.set(id, { id, name, connected: true, score: 0, hand: [...CARDS].slice(0, HAND_SIZE) });
  }

  setConnected(id: string, connected: boolean): void {
    const p = this.players.get(id);
    if (!p) return;
    p.connected = connected;
    this.checkEarlyEnd();
  }

  handOf(id: string): Card[] { return this.must(id).hand; }

  start(): void { this.need('lobby'); this.resetTurn(); }

  /** Só o mestre, só na narração. */
  nextTurn(): void {
    this.need('narrate');
    this.resetTurn();
  }

  private resetTurn(): void {
    this.turn += 1;
    if (this.phase === 'narrate' && this.marks.narrate !== undefined) this.emitMetrics();
    for (const p of this.players.values()) p.hand = [...CARDS].slice(0, HAND_SIZE);
    this.answers = []; this.winnerId = null; this.tiedIds = []; this.cardUsed.clear();
    this.skill = null; this.dc = null; this.rollValue = null; this.outcome = null; this.marks = {};
    this.enter('write', TIMES.write);
  }

  submit(id: string, body: TurnSubmit): void {
    const p = this.must(id);
    this.need('write');
    if (this.done.has(id)) throw new TurnError('ALREADY_DONE');
    const cards = body.cardIds.map((cid) => p.hand.find((c) => c.id === cid));
    if (cards.some((c) => !c)) throw new TurnError('CARD_NOT_IN_HAND');
    p.hand = p.hand.filter((c) => !body.cardIds.includes(c.id));
    this.answers.push({ id: '', authorId: id, text: body.text, cardIds: body.cardIds, votes: [] });
    this.done.add(id);
    this.checkEarlyEnd();
  }

  vote(id: string, body: TurnVote): void {
    this.must(id);
    this.need('vote');
    const a = this.answers.find((x) => x.id === body.answerId);
    if (!a) throw new TurnError('NO_SUCH_ANSWER');
    if (a.authorId === id) throw new TurnError('SELF_VOTE');
    for (const x of this.answers) x.votes = x.votes.filter((v) => v.voterId !== id);
    a.votes.push({ voterId: id, absurd: body.absurd });
    this.done.add(id);
    this.checkEarlyEnd();
  }

  cardUsedVote(id: string, used: boolean): void {
    this.must(id);
    this.need('reveal');
    if (this.winner()?.authorId === id) throw new TurnError('NOT_ALLOWED');
    if (this.winnerCards().length === 0) throw new TurnError('NO_CARD');
    this.cardUsed.set(id, used);
    this.done.add(id);
    this.checkEarlyEnd();
  }

  chooseSkill(skill: Skill): void {
    this.need('skill');
    const w = this.winner()!;
    this.skill = skill;
    const absurd = w.votes.filter((v) => v.absurd).length * 2 > w.votes.length;
    const matches = this.winnerCards().some((c) => c.skills.includes(skill));
    this.dc = computeDC(SCENE_BRIDGE.baseDC, absurd, matches && this.cardWasUsed());
    this.enter('roll', TIMES.roll);
  }

  roll(id: string): void {
    this.need('roll');
    if (this.winner()?.authorId !== id) throw new TurnError('NOT_YOUR_ROLL');
    this.doRoll();
  }

  private doRoll(): void {
    this.rollValue = this.opts.rand(1, 21);
    this.outcome = resolveRoll(this.rollValue, this.dc!);
    const cards = this.winnerCards();
    const card = cards.find((c) => this.skill && c.skills.includes(this.skill)) ?? cards[0] ?? null;
    this.layers = applyOutcome(this.layers, card, this.outcome);
    this.enter('result', TIMES.result);
  }

  tick(): void {
    if (this.deadline === null || this.opts.now() < this.deadline) return;
    switch (this.phase) {
      case 'write': return this.closeWrite();
      case 'vote': return this.closeVote();
      case 'tiebreak': return this.enterReveal();
      case 'reveal': return this.enter('skill', null);
      case 'roll': return this.doRoll(); // autor sumiu: servidor rola por ele
      case 'result': return this.enter('narrate', null);
    }
  }

  publicState(code = ''): PublicRoomState {
    const revealed = ['reveal', 'skill', 'roll', 'result', 'narrate'].includes(this.phase);
    const listed = this.phase !== 'write' && this.phase !== 'lobby';
    return {
      code,
      phase: this.phase,
      turn: this.turn,
      prompt: this.turn ? SITUATIONS[(this.turn - 1) % SITUATIONS.length] : '',
      deadline: this.deadline,
      players: [...this.players.values()].map(({ id, name, connected, score }) => ({ id, name, connected, score })),
      answers: listed
        ? this.answers.map((a) => ({
            id: a.id, text: a.text, cardIds: a.cardIds,
            ...(revealed ? { authorId: a.authorId, votes: a.votes.length } : {}),
          }))
        : [],
      winnerId: this.phase === 'tiebreak' ? null : this.winnerId,
      tiedIds: this.tiedIds,
      doneIds: [...this.done],
      skill: this.skill,
      dc: this.dc,
      roll: this.rollValue,
      outcome: this.outcome,
      layers: this.layers,
    };
  }

  /** Autor da resposta vencedora (para o servidor saber quem rola). */
  winnerAuthorId(): string | null { return this.winner()?.authorId ?? null; }

  // ---- internos ----

  private closeWrite(): void {
    for (let i = this.answers.length - 1; i > 0; i--) {
      const j = this.opts.rand(0, i + 1);
      [this.answers[i], this.answers[j]] = [this.answers[j], this.answers[i]];
    }
    for (const a of this.answers) a.id = newToken().slice(0, 8);
    if (this.answers.length === 0) return this.enter('result', TIMES.result);
    if (this.answers.length === 1) { this.winnerId = this.answers[0].id; return this.enterReveal(); }
    this.enter('vote', TIMES.vote);
  }

  private closeVote(): void {
    const max = Math.max(...this.answers.map((a) => a.votes.length));
    const top = this.answers.filter((a) => a.votes.length === max);
    const pick = top.length > 1 ? top[this.opts.rand(0, top.length)] : top[0];
    this.winnerId = pick.id;
    if (top.length > 1) { this.tiedIds = top.map((a) => a.id); return this.enter('tiebreak', TIMES.tiebreak); }
    this.enterReveal();
  }

  /** Pontua só quando o vencedor aparece (não vaza o sorteio na roleta). */
  private enterReveal(): void {
    const w = this.winner()!;
    this.must(w.authorId).score += w.votes.length;
    this.enter('reveal', this.winnerCards().length ? TIMES.reveal : TIMES.revealNoCard);
  }

  private checkEarlyEnd(): void {
    const connected = [...this.players.values()].filter((p) => p.connected).map((p) => p.id);
    if (this.phase === 'write' && connected.every((id) => this.done.has(id))) this.closeWrite();
    else if (this.phase === 'vote' && connected.every((id) => this.done.has(id))) this.closeVote();
    else if (this.phase === 'reveal' && this.winnerCards().length > 0) {
      const author = this.winner()?.authorId;
      if (connected.filter((id) => id !== author).every((id) => this.cardUsed.has(id))) this.enter('skill', null);
    }
  }

  private cardWasUsed(): boolean {
    const v = [...this.cardUsed.values()];
    return v.length > 0 && v.filter(Boolean).length * 2 > v.length;
  }

  private winner(): Answer | undefined { return this.answers.find((a) => a.id === this.winnerId); }
  private winnerCards(): Card[] {
    return (this.winner()?.cardIds ?? []).map((id) => CARDS.find((c) => c.id === id)!).filter(Boolean);
  }

  private enter(phase: Phase, ms: number | null): void {
    this.phase = phase;
    this.deadline = ms === null ? null : this.opts.now() + ms;
    this.done.clear();
    this.marks[phase] = this.opts.now();
  }

  private emitMetrics(): void {
    const m = this.marks, now = this.opts.now();
    const voteEnd = m.tiebreak ?? m.reveal ?? m.result ?? now;
    this.opts.onMetrics?.({
      writeMs: (m.vote ?? m.reveal ?? m.result ?? now) - (m.write ?? now),
      voteMs: m.vote !== undefined ? voteEnd - m.vote : 0,
      deadMs: (m.narrate ?? now) - voteEnd,
      narrateMs: now - (m.narrate ?? now),
      cardUsed: this.cardWasUsed(),
    });
  }

  private need(phase: Phase): void { if (this.phase !== phase) throw new TurnError('WRONG_PHASE'); }
  private must(id: string): TPlayer {
    const p = this.players.get(id);
    if (!p) throw new TurnError('NOT_IN_ROOM');
    return p;
  }
}
