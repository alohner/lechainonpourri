import { ELIMINATION_PHRASES } from '../data/phrases';
import type { Ctx, Difficulty, GameState, Player, Question, Round, RoundPlan, Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  chain: [1, 2, 5, 10, 20, 30, 50, 75, 100],
  unit: 'papillotes',
  firstDurationSec: 120,
  stepSec: 15,
  minDurationSec: 60,
  duelDurationSec: 60,
  difficulties: [1, 2, 3],
  excludedCategories: [],
};

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 12;
export const H2H_QUESTIONS = 5;

// ───────── Plan de la partie ─────────

/** Manches éliminatoires jusqu'à 2 joueurs, puis la manche à deux (×3). 12 joueurs : 12 → 9 → 6 → 4 → 2. */
export function computePlan(n: number, s: Settings): RoundPlan[] {
  const plan: RoundPlan[] = [];
  let left = n;
  let i = 0;
  while (left > 2) {
    const out = Math.min(left >= 9 ? 3 : left >= 4 ? 2 : 1, left - 2);
    plan.push({ durationSec: Math.max(s.minDurationSec, s.firstDurationSec - i * s.stepSec), eliminate: out, multiplier: 1 });
    left -= out;
    i++;
  }
  plan.push({ durationSec: s.duelDurationSec, eliminate: 0, multiplier: 3 });
  return plan;
}

// ───────── Lecture de l'état ─────────

export const currentRound = (g: GameState): Round => g.rounds[g.rounds.length - 1];
export const topValue = (g: GameState) => g.chain[g.chain.length - 1];
export const chainValue = (g: GameState) => (g.chainIndex === 0 ? 0 : g.chain[g.chainIndex - 1]);
export const alivePlayers = (g: GameState) => g.players.filter((p) => p.eliminatedInRound === undefined);
export const playerById = (g: GameState, id?: string) => g.players.find((p) => p.id === id);
export const isFinalRound = (g: GameState) => currentRound(g).multiplier === 3;

/** Joueurs encore en lice au début de la manche `index`. */
export const playersInRound = (g: GameState, index: number) =>
  g.players.filter((p) => p.eliminatedInRound === undefined || p.eliminatedInRound >= index);

export function roundBanked(g: GameState, r: Round = currentRound(g)) {
  return Math.min(topValue(g), r.banks.reduce((s, b) => s + b.amount, 0));
}

export function remainingMs(g: GameState, now: number) {
  const t = g.timer;
  if (!t.running || t.endsAt === undefined) return t.remainingMs;
  return Math.max(0, t.endsAt - now);
}

// ───────── Stats ─────────

export type PlayerStats = { player: Player; ok: number; ko: number; banked: number; broken: number };

export function roundStats(g: GameState, r: Round = currentRound(g)): PlayerStats[] {
  return playersInRound(g, r.index).map((player) => {
    const answers = r.answers.filter((a) => a.playerId === player.id);
    const wrong = answers.filter((a) => !a.correct);
    return {
      player,
      ok: answers.length - wrong.length,
      ko: wrong.length,
      banked: r.banks.filter((b) => b.playerId === player.id).reduce((s, b) => s + b.amount, 0),
      // une mauvaise réponse à un palier élevé pèse plus lourd
      broken: wrong.reduce((s, a) => s + (a.chainIndexBefore === 0 ? 0 : g.chain[a.chainIndexBefore - 1]), 0),
    };
  });
}

/** Bonnes réponses d'abord, puis montant banqué, puis chaînes cassées. */
const strength = (a: PlayerStats, b: PlayerStats) => b.ok - a.ok || b.banked - a.banked || a.broken - b.broken;

export function steelAndWeak(g: GameState, r: Round = currentRound(g)) {
  const stats = roundStats(g, r).filter((s) => s.player.eliminatedInRound === undefined || s.player.eliminatedInRound >= r.index);
  const sorted = [...stats].sort(strength);
  return { steel: sorted[0]?.player, weak: sorted[sorted.length - 1]?.player, sorted };
}

// ───────── Vote ─────────

export type VoteOutcome = {
  counts: Record<string, number>;
  sure: string[]; // éliminés quoi qu'il arrive
  tied: string[]; // à égalité pour les dernières places
  slots: number; // places restantes à départager parmi `tied`
};

export function voteOutcome(g: GameState, r: Round = currentRound(g)): VoteOutcome {
  const alive = alivePlayers(g);
  const counts: Record<string, number> = Object.fromEntries(alive.map((p) => [p.id, 0]));
  for (const id of r.voteLog) if (id in counts) counts[id]++;
  const n = r.eliminate;
  const values = alive.map((p) => counts[p.id]).sort((a, b) => b - a);
  const cut = values[n - 1] ?? 0;
  const sure = alive.filter((p) => counts[p.id] > cut).map((p) => p.id);
  const atCut = alive.filter((p) => counts[p.id] === cut).map((p) => p.id);
  const slots = n - sure.length;
  if (atCut.length === slots) return { counts, sure: [...sure, ...atCut], tied: [], slots: 0 };
  return { counts, sure, tied: atCut, slots };
}

// ───────── Tirages ─────────

const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase('fr') === b.trim().toLocaleLowerCase('fr');
export const isFor = (q: Question, name: string) => (q.forPlayers ?? []).some((n) => sameName(n, name));
const isPersonal = (q: Question) => (q.forPlayers ?? []).length > 0;

/** Difficultés en jeu : choix fait avant une manche, sinon réglages généraux. */
export const gameDifficulties = (g: GameState, s: Settings): Difficulty[] => g.difficulties ?? s.difficulties;

/** Joueur qui va entendre la prochaine question. */
function targetPlayer(g: GameState): Player | undefined {
  if (g.phase === 'headToHead' && g.h2h?.order.length === 2) return playerById(g, h2hTurn(g).playerId);
  return playerById(g, g.currentPlayerId);
}

/**
 * Tirage sans doublon sur la partie :
 * 1. une question perso écrite pour ce joueur, s'il en reste ;
 * 2. sinon une question générale qui respecte son profil (difficultés, catégories) ;
 * 3. sinon on relâche les filtres ; les questions perso des autres ne sont jamais posées.
 * Si l'animateur a choisi des thèmes pour la manche, 1 et 2 se font d'abord dans ces thèmes
 * (les perso hors thème attendent une autre manche) ; une fois épuisés, on complète avec le reste.
 */
export function drawQuestion(g: GameState, ctx: Ctx): GameState {
  const used = new Set(g.usedQuestionIds);
  const player = targetPlayer(g);
  const allowed = gameDifficulties(g, ctx.settings);
  // profil du joueur, sans les difficultés écartées pour la partie ; s'il n'en reste aucune, le choix de l'animateur prime
  const own = player?.difficulties?.filter((d) => !g.difficulties || allowed.includes(d)) ?? [];
  const difficulties = own.length ? own : allowed;
  const excluded = [...ctx.settings.excludedCategories, ...(player?.excludedCategories ?? [])];
  const general = ctx.questions.filter((q) => !isPersonal(q));
  const mine = player ? ctx.questions.filter((q) => isFor(q, player.name)) : [];

  const fresh = (qs: Question[]) => qs.filter((q) => !used.has(q.id));
  const themes = g.phase === 'playing' ? (currentRound(g).categories ?? []) : []; // le face-à-face reste tous thèmes
  const inTheme = (q: Question) => themes.includes(q.category);
  const pools = [
    ...(themes.length
      ? [
          fresh(mine).filter(inTheme),
          fresh(general).filter((q) => inTheme(q) && difficulties.includes(q.difficulty) && !excluded.includes(q.category)),
        ]
      : [fresh(mine)]),
    fresh(general).filter((q) => difficulties.includes(q.difficulty) && !excluded.includes(q.category)),
    fresh(general).filter((q) => difficulties.includes(q.difficulty)),
    fresh(general),
  ];
  let pool = pools.find((p) => p.length > 0) ?? [];
  let usedIds = g.usedQuestionIds;
  if (pool.length === 0) {
    // banque épuisée : on recycle plutôt que de bloquer la partie
    pool = general.length ? general : mine;
    usedIds = [];
  }
  if (pool.length === 0) return { ...g, currentQuestionId: undefined };
  const q = pool[Math.floor(ctx.rng() * pool.length)];
  return { ...g, currentQuestionId: q.id, usedQuestionIds: [...usedIds, q.id] };
}

/** Thèmes proposables pour la manche, avec le nombre de questions pas encore posées (perso des joueurs en lice comprises). */
export function themeCounts(g: GameState, questions: Question[], settings: Settings): { category: string; left: number }[] {
  const used = new Set(g.usedQuestionIds);
  const alive = alivePlayers(g);
  const difficulties = gameDifficulties(g, settings);
  const counts = new Map<string, number>();
  for (const q of questions) {
    if (settings.excludedCategories.includes(q.category)) continue;
    if (isPersonal(q) ? !alive.some((p) => isFor(q, p.name)) : !difficulties.includes(q.difficulty)) continue;
    counts.set(q.category, (counts.get(q.category) ?? 0) + (used.has(q.id) ? 0 : 1));
  }
  return [...counts].map(([category, left]) => ({ category, left })).sort((a, b) => a.category.localeCompare(b.category, 'fr'));
}

export function drawPhrase(g: GameState, rng: () => number): { idx: number; used: number[] } {
  let used = g.usedPhraseIdx;
  let pool = ELIMINATION_PHRASES.map((_, i) => i).filter((i) => !used.includes(i));
  if (pool.length === 0) {
    used = [];
    pool = ELIMINATION_PHRASES.map((_, i) => i);
  }
  const idx = pool[Math.floor(rng() * pool.length)];
  return { idx, used: [...used, idx] };
}

export const questionById = (qs: Question[], id?: string) => qs.find((q) => q.id === id);

// ───────── Transitions ─────────

function nextAlive(g: GameState, fromId: string): string {
  const alive = alivePlayers(g);
  const i = g.players.findIndex((p) => p.id === fromId);
  for (let k = 1; k <= g.players.length; k++) {
    const p = g.players[(i + k) % g.players.length];
    if (alive.includes(p)) return p.id;
  }
  return fromId;
}

function newRound(index: number, plan: RoundPlan, starterId: string): Round {
  return { index, ...plan, starterId, answers: [], banks: [], voteLog: [], eliminatedIds: [] };
}

function withRound(g: GameState, patch: Partial<Round>): GameState {
  const rounds = g.rounds.slice();
  rounds[rounds.length - 1] = { ...currentRound(g), ...patch };
  return { ...g, rounds };
}

export function startGame(players: Player[], ctx: Ctx): GameState {
  const plan = computePlan(players.length, ctx.settings);
  return {
    phase: 'roundIntro',
    players: players.map((p) => ({ ...p, eliminatedInRound: undefined })),
    plan,
    rounds: [newRound(0, plan[0], players[0].id)],
    chain: ctx.settings.chain,
    chainIndex: 0,
    currentPlayerId: players[0].id,
    timer: { running: false, remainingMs: plan[0].durationSec * 1000 },
    usedQuestionIds: [],
    usedPhraseIdx: [],
    totalPot: 0,
  };
}

/** Avant le chrono : thèmes de la manche. Liste vide = tous les thèmes. */
export function setRoundCategories(g: GameState, categories: string[]): GameState {
  return g.phase === 'roundIntro' ? withRound(g, { categories }) : g;
}

/** Avant le chrono : difficultés en jeu à partir de cette manche (au moins une). */
export function setDifficulties(g: GameState, difficulties: Difficulty[]): GameState {
  return g.phase === 'roundIntro' && difficulties.length > 0 ? { ...g, difficulties } : g;
}

export function startRound(g: GameState, ctx: Ctx): GameState {
  const r = currentRound(g);
  return drawQuestion(
    {
      ...g,
      phase: 'playing',
      chainIndex: 0,
      currentPlayerId: r.starterId,
      timer: { running: true, endsAt: ctx.now + r.durationSec * 1000, remainingMs: r.durationSec * 1000 },
    },
    ctx,
  );
}

export function pause(g: GameState, now: number): GameState {
  if (!g.timer.running) return g;
  return { ...g, timer: { running: false, remainingMs: remainingMs(g, now) } };
}

export function resume(g: GameState, now: number): GameState {
  if (g.timer.running || g.phase !== 'playing') return g;
  return { ...g, timer: { running: true, endsAt: now + g.timer.remainingMs, remainingMs: g.timer.remainingMs } };
}

export function endRound(g: GameState, now: number): GameState {
  if (g.phase !== 'playing') return g;
  const banked = roundBanked(g);
  return {
    ...g,
    phase: 'roundEnd',
    chainIndex: 0, // ce qui n'est pas banqué est perdu
    timer: { running: false, remainingMs: remainingMs(g, now) },
    totalPot: g.totalPot + banked * currentRound(g).multiplier,
  };
}

/** Banque ! La valeur atteinte va dans la cagnotte de la manche, la chaîne repart de zéro. */
export function bank(g: GameState, ctx: Ctx): GameState {
  if (g.phase !== 'playing' || chainValue(g) === 0) return g;
  const r = currentRound(g);
  const room = topValue(g) - roundBanked(g);
  const amount = Math.min(chainValue(g), room);
  const next = withRound({ ...g, chainIndex: 0 }, { banks: [...r.banks, { playerId: g.currentPlayerId, amount }] });
  return roundBanked(next) >= topValue(next) ? endRound(next, ctx.now) : next;
}

export function answer(g: GameState, correct: boolean, ctx: Ctx): GameState {
  if (g.phase !== 'playing' || !g.currentQuestionId) return g;
  const r = currentRound(g);
  const a = { playerId: g.currentPlayerId, questionId: g.currentQuestionId, correct, chainIndexBefore: g.chainIndex };
  let next = withRound(g, { answers: [...r.answers, a] });
  if (correct) {
    next = { ...next, chainIndex: g.chainIndex + 1 };
    if (next.chainIndex >= next.chain.length) {
      // le sommet de la chaîne banque automatiquement et clôt la manche
      return bank(next, ctx);
    }
  } else {
    next = { ...next, chainIndex: 0 };
  }
  return drawQuestion({ ...next, currentPlayerId: nextAlive(next, g.currentPlayerId) }, ctx);
}

export function skipQuestion(g: GameState, ctx: Ctx): GameState {
  return drawQuestion(g, ctx);
}

export function goToVote(g: GameState): GameState {
  if (g.phase !== 'roundEnd') return g;
  if (isFinalRound(g)) return { ...g, phase: 'headToHead', h2h: { order: [], results: {} }, currentQuestionId: undefined };
  return { ...g, phase: 'vote' };
}

export function addVote(g: GameState, playerId: string): GameState {
  const r = currentRound(g);
  if (g.phase !== 'vote' || r.voteLog.length >= alivePlayers(g).length) return g;
  return withRound(g, { voteLog: [...r.voteLog, playerId] });
}

/** `picks` : joueurs désignés par le chaînon d'acier parmi les ex æquo. */
export function reveal(g: GameState, picks: string[], rng: () => number): GameState {
  const o = voteOutcome(g);
  if (o.tied.length > 0 && picks.length !== o.slots) return g;
  const out = [...o.sure, ...picks.filter((id) => o.tied.includes(id))];
  if (out.length !== currentRound(g).eliminate) return g;
  const idx = currentRound(g).index;
  const phrase = drawPhrase(g, rng);
  return {
    ...withRound(g, { eliminatedIds: out }),
    players: g.players.map((p) => (out.includes(p.id) ? { ...p, eliminatedInRound: idx } : p)),
    phase: 'elimination',
    elimination: { queue: out, idx: 0, phraseIdx: phrase.idx },
    usedPhraseIdx: phrase.used,
  };
}

export function anotherPhrase(g: GameState, rng: () => number): GameState {
  if (!g.elimination) return g;
  const phrase = drawPhrase(g, rng);
  return { ...g, elimination: { ...g.elimination, phraseIdx: phrase.idx }, usedPhraseIdx: phrase.used };
}

export function eliminationNext(g: GameState, rng: () => number): GameState {
  const e = g.elimination;
  if (!e) return g;
  if (e.idx + 1 < e.queue.length) {
    const phrase = drawPhrase(g, rng);
    return { ...g, elimination: { ...e, idx: e.idx + 1, phraseIdx: phrase.idx }, usedPhraseIdx: phrase.used };
  }
  // manche suivante : elle commence par le chaînon d'acier (ou le plus fort encore en lice)
  const prev = currentRound(g);
  const { sorted } = steelAndWeak(g, prev);
  const starter = sorted.find((s) => s.player.eliminatedInRound === undefined)?.player ?? alivePlayers(g)[0];
  const index = prev.index + 1;
  const plan = g.plan[index] ?? g.plan[g.plan.length - 1];
  return {
    ...g,
    phase: 'roundIntro',
    elimination: undefined,
    rounds: [...g.rounds, newRound(index, plan, starter.id)],
    chainIndex: 0,
    currentPlayerId: starter.id,
    timer: { running: false, remainingMs: plan.durationSec * 1000 },
  };
}

// ───────── Face-à-face ─────────

export const h2hTurn = (g: GameState) => {
  const h = g.h2h!;
  const asked = Object.values(h.results).reduce((s, r) => s + r.length, 0);
  return { asked, playerId: h.order[asked % 2] };
};

export const h2hScore = (g: GameState, id: string) => (g.h2h?.results[id] ?? []).filter(Boolean).length;

export function chooseH2HStarter(g: GameState, starterId: string, ctx: Ctx): GameState {
  const [a, b] = alivePlayers(g);
  const other = a.id === starterId ? b.id : a.id;
  return drawQuestion({ ...g, h2h: { order: [starterId, other], results: { [starterId]: [], [other]: [] } } }, ctx);
}

export function h2hAnswer(g: GameState, correct: boolean, ctx: Ctx): GameState {
  const h = g.h2h;
  if (g.phase !== 'headToHead' || !h || h.order.length !== 2) return g;
  const { playerId } = h2hTurn(g);
  const results = { ...h.results, [playerId]: [...h.results[playerId], correct] };
  const next: GameState = { ...g, h2h: { ...h, results } };
  const winner = h2hWinner(next);
  if (winner) return { ...next, phase: 'winner', winnerId: winner, currentQuestionId: undefined };
  const [a, b] = h.order;
  if (h.suddenDeathFrom === undefined && results[a].length === H2H_QUESTIONS && results[b].length === H2H_QUESTIONS) {
    return drawQuestion({ ...next, h2h: { ...next.h2h!, suddenDeathFrom: 2 * H2H_QUESTIONS } }, ctx);
  }
  return drawQuestion(next, ctx);
}

/** Gagnant dès que c'est mathématiquement plié ; en mort subite, après chaque paire de questions. */
export function h2hWinner(g: GameState): string | undefined {
  const h = g.h2h;
  if (!h || h.order.length !== 2) return undefined;
  const [a, b] = h.order;
  const ra = h.results[a], rb = h.results[b];
  if (h.suddenDeathFrom === undefined) {
    const sa = ra.filter(Boolean).length, sb = rb.filter(Boolean).length;
    const regA = Math.min(ra.length, H2H_QUESTIONS), regB = Math.min(rb.length, H2H_QUESTIONS);
    if (sa + (H2H_QUESTIONS - regA) < sb) return b;
    if (sb + (H2H_QUESTIONS - regB) < sa) return a;
    return undefined;
  }
  const n = ra.length;
  if (n === rb.length && n > H2H_QUESTIONS && ra[n - 1] !== rb[n - 1]) return ra[n - 1] ? a : b;
  return undefined;
}
