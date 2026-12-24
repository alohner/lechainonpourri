export type Difficulty = 1 | 2 | 3;

export type Question = {
  id: string;
  category: string;
  difficulty: Difficulty;
  question: string;
  answer: string;
  accepted?: string; // autres réponses acceptées, affichées en petit
  forPlayers?: string[]; // prénoms : question perso, posée en priorité à ces joueurs et jamais aux autres
};

export type Player = {
  id: string;
  name: string;
  emoji: string;
  eliminatedInRound?: number;
  // profil : remplace les réglages généraux pour ce joueur
  difficulties?: Difficulty[];
  excludedCategories?: string[];
};

export type Answer = {
  playerId: string;
  questionId: string;
  correct: boolean;
  chainIndexBefore: number; // palier au moment de répondre
};

export type Bank = { playerId: string; amount: number };

export type RoundPlan = { durationSec: number; eliminate: number; multiplier: 1 | 3 };

export type Round = {
  index: number;
  durationSec: number;
  multiplier: 1 | 3;
  eliminate: number;
  starterId: string;
  categories?: string[]; // thèmes choisis par l'animateur ; vide ou absent = tous
  answers: Answer[];
  banks: Bank[];
  voteLog: string[]; // une entrée par voix, dans l'ordre
  eliminatedIds: string[];
};

export type Phase =
  | 'roundIntro' | 'playing' | 'roundEnd'
  | 'vote' | 'elimination' | 'headToHead' | 'winner';

export type Timer = {
  running: boolean;
  endsAt?: number; // timestamp quand il tourne : survit à un rechargement
  remainingMs: number; // quand il est en pause
};

export type HeadToHead = {
  order: string[]; // [qui commence, l'autre] ; vide tant que le chaînon d'acier n'a pas choisi
  results: Record<string, boolean[]>;
  suddenDeathFrom?: number; // nombre de questions posées quand la mort subite démarre
};

export type Elimination = {
  queue: string[];
  idx: number;
  phraseIdx: number;
};

export type Settings = {
  chain: number[];
  unit: string;
  firstDurationSec: number;
  stepSec: number;
  minDurationSec: number;
  duelDurationSec: number;
  difficulties: Difficulty[];
  excludedCategories: string[];
};

export type GameState = {
  phase: Phase;
  players: Player[];
  plan: RoundPlan[];
  rounds: Round[];
  chain: number[];
  chainIndex: number; // palier courant, 0 = rien
  currentPlayerId: string;
  currentQuestionId?: string;
  timer: Timer;
  difficulties?: Difficulty[]; // choisies avant une manche, valables jusqu'au prochain changement ; absent = réglages
  usedQuestionIds: string[];
  usedPhraseIdx: number[];
  totalPot: number;
  elimination?: Elimination;
  h2h?: HeadToHead;
  winnerId?: string;
};

export type Ctx = {
  settings: Settings;
  questions: Question[];
  now: number;
  rng: () => number;
};
