import {
  applyOutcome, CARDS, MasterOutputSchema, HEROES, SITUATIONS, SITUATION_SKILLS, computeDC, resolveRoll, SCENE_BRIDGE, SCENE_BRIDGE_CATALOG,
  type Card, type Layers, type MasterInput, type MasterOutput, type Outcome, type Phase, type PublicRoomState,
  type Skill, type TurnSubmit, type TurnVote, type VoiceClip,
} from '@drnd/shared';
import { RuleMaster, ruleBand } from './master/rule-master';
import { newToken } from './tokens';

const rules = new RuleMaster();

export const TIMES = {
  write: 60_000, vote: 45_000, tiebreak: 3_000, reveal: 15_000, revealNoCard: 5_000, roll: 20_000, result: 2_000,
  /** Narração: no mínimo isto, mais o tempo de leitura ou do áudio, mais a folga. */
  narrateMin: 6_000, narrateTail: 3_000, readPerChar: 60, voiceTimeout: 6_000,
} as const;
export const HAND_SIZE = 4;

export class TurnError extends Error {}

type TPlayer = { id: string; name: string; connected: boolean; score: number; hand: Card[] };
type Answer = { id: string; authorId: string; text: string; cardIds: string[]; votes: { voterId: string; absurd: boolean }[] };
/** rollThinkMs = autor pensando antes de rolar; systemWaitMs = espera pelo sistema (critério do portão). */
export type TurnMetrics = {
  writeMs: number; voteMs: number; rollThinkMs: number; systemWaitMs: number; narrateMs: number;
  cardUsed: boolean; master: string; voice: boolean;
};
export type TurnOpts = {
  now: () => number;
  rand: (min: number, max: number) => number;
  onMetrics?: (m: TurnMetrics) => void;
  /** Pede o plano a um mestre externo. A resposta volta por acceptPlan(turnKey, …). */
  requestPlan?: (turnKey: number, input: MasterInput) => void;
  /** Pede a voz da narração. A resposta volta por acceptVoice(turnKey, …). */
  requestVoice?: (turnKey: number, narration: string, npcLine: string) => void;
};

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
  private plan: MasterOutput | null = null;
  private planSource = 'rules';
  private skillReason: string | null = null;
  private narration: string | null = null;
  private npcLine: string | null = null;
  private audioHash: string | null = null;
  private rolled = false;
  private textAt: number | null = null;
  private voiceAt: number | null = null;
  private voiceAsked = false;
  private voiceMs = 0;
  private recent: string[] = [];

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

  /** Host/debug: pula o resto da narração. O turno também avança sozinho. */
  skip(): void {
    this.need('narrate');
    this.resetTurn();
  }
  nextTurn(): void { this.skip(); }

  /** Chave do turno atual: respostas de mestre/voz com outra chave são ignoradas. */
  get turnKey(): number { return this.turn; }

  /**
   * Plano de um mestre externo. Antes da rolagem começar, troca tudo.
   * Durante a rolagem, só as narrações: a perícia já travou. Depois do dado, nada.
   */
  acceptPlan(turnKey: number, out: MasterOutput): void {
    if (turnKey !== this.turn || this.rolled || !this.plan) return;
    const ok = MasterOutputSchema.safeParse(out);
    if (!ok.success) return;
    out = ok.data;
    if (this.phase === 'roll') {
      this.plan = { ...this.plan, outcomes: { ...this.plan.outcomes, ...out.outcomes } };
    } else if (this.phase === 'reveal') {
      this.plan = { ...out, outcomes: { ...this.plan.outcomes, ...out.outcomes } };
    } else return;
    this.planSource = 'external';
  }

  acceptVoice(turnKey: number, clip: VoiceClip | null): void {
    if (turnKey !== this.turn || this.voiceAt !== null) return;
    this.voiceAt = this.opts.now();
    if (!clip) return;
    this.audioHash = clip.hash;
    this.voiceMs = clip.ms;
    if (this.phase === 'narrate') this.deadline = Math.max(this.deadline ?? 0, this.opts.now() + clip.ms + TIMES.narrateTail);
  }

  private resetTurn(): void {
    this.turn += 1;
    if (this.phase === 'narrate' && this.marks.narrate !== undefined) this.emitMetrics();
    for (const p of this.players.values()) p.hand = [...CARDS].slice(0, HAND_SIZE);
    this.answers = []; this.winnerId = null; this.tiedIds = []; this.cardUsed.clear();
    this.skill = null; this.dc = null; this.rollValue = null; this.outcome = null; this.marks = {};
    this.plan = null; this.planSource = 'rules'; this.skillReason = null; this.narration = null; this.npcLine = null;
    this.audioHash = null; this.rolled = false; this.textAt = null; this.voiceAt = null; this.voiceAsked = false; this.voiceMs = 0;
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

  /** Trava a perícia (a do mestre externo se chegou, senão a do mestre de regras) e abre a rolagem. */
  private lockSkill(): void {
    const w = this.winner()!;
    const skill = this.plan!.skill as Skill;
    this.skill = skill;
    this.skillReason = this.plan!.reason;
    const matches = this.winnerCards().some((c) => c.skills.includes(skill));
    this.dc = computeDC(SCENE_BRIDGE.baseDC, this.isAbsurd(w), matches && this.cardWasUsed());
    this.enter('roll', TIMES.roll);
  }

  roll(id: string): void {
    this.need('roll');
    if (this.winner()?.authorId !== id) throw new TurnError('NOT_YOUR_ROLL');
    this.doRoll();
  }

  private doRoll(): void {
    this.rolled = true;
    this.rollValue = this.opts.rand(1, 21);
    const outcome = resolveRoll(this.rollValue, this.dc!);
    this.outcome = outcome;
    const cards = this.winnerCards();
    const card = cards.find((c) => this.skill && c.skills.includes(this.skill)) ?? cards[0] ?? null;
    const band = this.plan!.outcomes[outcome] ?? ruleBand(this.input(), outcome);
    this.layers = mergeLayers(this.layers, applyOutcome(this.layers, card, outcome), card, band.layers ?? {});
    this.narration = band.narration;
    this.npcLine = band.npcLine || null;
    this.recent = [...this.recent, band.narration.slice(0, 120)].slice(-3);
    this.enter('result', TIMES.result);
    this.textAt = this.opts.now();
    if (this.opts.requestVoice) {
      this.voiceAsked = true;
      this.opts.requestVoice(this.turn, band.narration, band.npcLine);
    }
  }

  private enterNarrate(): void {
    const chars = (this.narration ?? '').length + (this.npcLine ?? '').length;
    this.enter('narrate', Math.max(TIMES.narrateMin, chars * TIMES.readPerChar, this.voiceMs) + TIMES.narrateTail);
  }

  tick(): void {
    if (this.deadline === null || this.opts.now() < this.deadline) return;
    switch (this.phase) {
      case 'write': return this.closeWrite();
      case 'vote': return this.closeVote();
      case 'tiebreak': return this.enterReveal();
      case 'reveal': return this.lockSkill();
      case 'roll': return this.doRoll(); // autor sumiu: servidor rola por ele
      case 'result': return this.enterNarrate();
      case 'narrate': return this.resetTurn();
    }
  }

  publicState(code = ''): PublicRoomState {
    const revealed = ['reveal', 'roll', 'result', 'narrate'].includes(this.phase);
    const listed = this.phase !== 'write' && this.phase !== 'lobby';
    return {
      code,
      phase: this.phase,
      turn: this.turn,
      prompt: this.turn ? SITUATIONS[(this.turn - 1) % SITUATIONS.length] : '',
      deadline: this.deadline,
      players: [...this.players.values()].map(({ id, name, connected, score }) => ({ id, name, connected, score, hero: this.heroOf(id) })),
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
      skillReason: this.phase === 'roll' || this.rolled ? this.skillReason : null,
      narration: this.rolled && this.phase !== 'roll' ? this.narration : null,
      npcLine: this.rolled && this.phase !== 'roll' ? this.npcLine : null,
      audioHash: this.audioHash,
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
    if (this.answers.length === 0) {
      this.narration = 'Ninguém disse nada. O Pato boceja e a cena segue.';
      this.rolled = true;
      return this.enter('result', TIMES.result);
    }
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
    const input = this.input();
    this.plan = rules.planSync(input, this.winnerCards().flatMap((c) => c.skills));
    this.enter('reveal', this.winnerCards().length ? TIMES.reveal : TIMES.revealNoCard);
    this.opts.requestPlan?.(this.turn, input);
  }

  /** Entrada do mestre: só heróis, nunca o nome real do jogador. */
  private input(): MasterInput {
    const w = this.winner()!;
    const idx = (this.turn - 1) % SITUATIONS.length;
    const card = this.winnerCards()[0];
    return {
      v: 1, lang: 'pt-BR', rating: 'livre',
      turn: { n: this.turn, total: SITUATIONS.length, sceneId: SCENE_BRIDGE.id, prompt: SITUATIONS[idx], suggestedSkills: SITUATION_SKILLS[idx] },
      scene: { catalog: SCENE_BRIDGE_CATALOG, current: { ...this.layers }, npc: { id: 'pato', name: 'Pato', mood: this.layers.npc } },
      party: { hearts: 5, heroes: [...this.players.keys()].map((id) => this.heroOf(id)).slice(0, 8) },
      winner: { hero: this.heroOf(w.authorId), text: w.text.slice(0, 200), card: card ? { id: card.id, name: card.title, type: card.type } : null, absurd: this.isAbsurd(w) },
      recent: this.recent,
    };
  }

  /** Herói por ordem de entrada. Até existir escolha de herói (fase 1). */
  private heroOf(id: string): string {
    const i = [...this.players.keys()].indexOf(id);
    const h = HEROES[i % HEROES.length];
    return i < HEROES.length ? h : `${h} ${Math.floor(i / HEROES.length) + 1}`;
  }

  private isAbsurd(w: Answer): boolean { return w.votes.filter((v) => v.absurd).length * 2 > w.votes.length; }

  private checkEarlyEnd(): void {
    const connected = [...this.players.values()].filter((p) => p.connected).map((p) => p.id);
    if (this.phase === 'write' && connected.every((id) => this.done.has(id))) this.closeWrite();
    else if (this.phase === 'vote' && connected.every((id) => this.done.has(id))) this.closeVote();
    else if (this.phase === 'reveal' && this.winnerCards().length > 0) {
      const author = this.winner()?.authorId;
      if (connected.filter((id) => id !== author).every((id) => this.cardUsed.has(id))) this.lockSkill();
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
      rollThinkMs: m.roll !== undefined && m.result !== undefined ? m.result - m.roll : 0,
      systemWaitMs: this.systemWait(),
      narrateMs: now - (m.narrate ?? now),
      cardUsed: this.cardWasUsed(),
      master: this.planSource,
      voice: this.audioHash !== null,
    });
  }

  /**
   * Espera do sistema: tempo em que ninguém pode agir. Conta desempate, revelação sem carta (ninguém vota),
   * animação do resultado e a voz chegando depois do início da narração. Não conta escrever, votar
   * nem o autor pensando antes de rolar (rollThinkMs).
   */
  private systemWait(): number {
    const m = this.marks, now = this.opts.now();
    let idle = 0;
    if (m.tiebreak !== undefined && m.reveal !== undefined) idle += m.reveal - m.tiebreak;
    if (m.reveal !== undefined && m.roll !== undefined && this.winnerCards().length === 0) idle += m.roll - m.reveal;
    if (m.result !== undefined && m.narrate !== undefined) idle += m.narrate - m.result;
    if (this.voiceAsked && this.textAt !== null && m.narrate !== undefined) {
      const arrived = Math.min(this.voiceAt ?? now, this.textAt + TIMES.voiceTimeout, now);
      idle += Math.max(0, arrived - m.narrate);
    }
    return idle;
  }


  private need(phase: Phase): void { if (this.phase !== phase) throw new TurnError('WRONG_PHASE'); }
  private must(id: string): TPlayer {
    const p = this.players.get(id);
    if (!p) throw new TurnError('NOT_IN_ROOM');
    return p;
  }
}

/**
 * Camadas finais: o servidor vence. A IA só mexe em camada que o resultado/carta não tocaram,
 * e só com valor do catálogo da cena.
 */
function mergeLayers(prev: Layers, server: Layers, card: Card | null, ai: Record<string, string>): Layers {
  const out: Record<string, string> = { ...prev };
  for (const [k, v] of Object.entries(ai)) {
    const allowed = (SCENE_BRIDGE_CATALOG as Record<string, string[]>)[k];
    if (allowed?.includes(v)) out[k] = v;
  }
  for (const k of Object.keys(server) as (keyof Layers)[]) {
    if (server[k] !== prev[k] || (card?.effect && k in card.effect)) out[k] = server[k];
  }
  return out as Layers;
}
