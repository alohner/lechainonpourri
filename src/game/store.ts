import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_QUESTIONS } from '../data/questions';
import { EMOJIS } from '../data/phrases';
import type { FamilyData } from '../family';
import * as L from './logic';
import type { Ctx, GameState, Player, Question, Settings } from './types';

export type View = 'home' | 'setup' | 'game' | 'questions' | 'seating';
type Snapshot = { game: GameState; remainingMs: number };

type Store = {
  settings: Settings;
  questions: Question[];
  roster: Player[]; // joueurs saisis, conservés d'une partie à l'autre
  game: GameState | null;
  history: Snapshot[]; // pile pour « Annuler », 20 entrées max
  view: View; // écran hors partie : accueil, joueurs, ou la partie

  setSettings: (patch: Partial<Settings>) => void;
  setQuestions: (qs: Question[]) => void;
  upsertQuestion: (q: Question) => void;
  deleteQuestion: (id: string) => void;
  updatePlayer: (id: string, patch: Partial<Player>) => void;
  sound: boolean;
  toggleSound: () => void;
  familyVersion: string | null; // version des données famille appliquée sur cet appareil
  applyFamily: (data: FamilyData) => void;
  go: (v: View) => void;
  questionsFor: string | null; // prénom présélectionné à l'ouverture de l'écran Questions
  questionsBack: View; // écran où revenir en quittant les questions
  openQuestions: (forName?: string) => void;
  addPlayer: (name: string) => void;
  removePlayer: (id: string) => void;
  movePlayer: (id: string, delta: number) => void;
  cycleEmoji: (id: string) => void;

  /** `seated` : joueurs présents, dans l'ordre où ils sont assis (le 1er commence). */
  newGame: (seated?: Player[]) => void;
  quitGame: () => void;
  /** Applique une transition de la logique, en gardant l'état précédent pour Annuler. */
  act: (fn: (g: GameState, ctx: Ctx) => GameState, opts?: { undoable?: boolean }) => void;
  undo: () => void;
};

const HISTORY = 20;
const uid = () => Math.random().toString(36).slice(2, 10);

export const useStore = create<Store>()(
  persist(
    (set, get) => {
      const ctx = (): Ctx => ({ settings: get().settings, questions: get().questions, now: Date.now(), rng: Math.random });
      return {
        settings: L.DEFAULT_SETTINGS,
        questions: DEFAULT_QUESTIONS,
        roster: [],
        game: null,
        history: [],
        view: 'home',

        setSettings: (patch) => set({ settings: { ...get().settings, ...patch } }),
        setQuestions: (questions) => set({ questions }),
        upsertQuestion: (q) => {
          const qs = get().questions;
          set({ questions: qs.some((x) => x.id === q.id) ? qs.map((x) => (x.id === q.id ? q : x)) : [q, ...qs] });
        },
        deleteQuestion: (id) => set({ questions: get().questions.filter((q) => q.id !== id) }),
        sound: true,
        toggleSound: () => set({ sound: !get().sound }),
        familyVersion: null,
        applyFamily: (data) =>
          set({
            roster: data.roster,
            settings: { ...L.DEFAULT_SETTINGS, ...data.settings },
            questions: data.questions.length ? data.questions : DEFAULT_QUESTIONS,
            familyVersion: data.version,
          }),
        updatePlayer: (id, patch) => set({ roster: get().roster.map((p) => (p.id === id ? { ...p, ...patch } : p)) }),
        go: (view) => set({ view }),
        questionsFor: null,
        questionsBack: 'home',
        openQuestions: (forName) => set({ view: 'questions', questionsFor: forName ?? null, questionsBack: get().view }),
        addPlayer: (name) => {
          const roster = get().roster;
          const n = name.trim();
          if (!n || roster.length >= L.MAX_PLAYERS) return;
          const free = EMOJIS.filter((e) => !roster.some((p) => p.emoji === e));
          const emoji = (free.length ? free : EMOJIS)[Math.floor(Math.random() * (free.length || EMOJIS.length))];
          set({ roster: [...roster, { id: uid(), name: n, emoji }] });
        },
        removePlayer: (id) => set({ roster: get().roster.filter((p) => p.id !== id) }),
        movePlayer: (id, delta) => {
          const r = get().roster.slice();
          const i = r.findIndex((p) => p.id === id);
          const j = i + delta;
          if (i < 0 || j < 0 || j >= r.length) return;
          [r[i], r[j]] = [r[j], r[i]];
          set({ roster: r });
        },
        cycleEmoji: (id) =>
          set({
            roster: get().roster.map((p) => (p.id === id ? { ...p, emoji: EMOJIS[(EMOJIS.indexOf(p.emoji) + 1) % EMOJIS.length] } : p)),
          }),

        newGame: (seated) => {
          const { roster } = get();
          const players = seated ?? roster;
          if (players.length < L.MIN_PLAYERS) return;
          // on garde ce placement pour la prochaine fois ; les absents restent dans la liste, à la fin
          const absent = roster.filter((p) => !players.some((s) => s.id === p.id));
          set({ game: L.startGame(players, ctx()), history: [], view: 'game', roster: [...players, ...absent] });
        },
        quitGame: () => set({ game: null, history: [], view: 'home' }),

        act: (fn, opts) => {
          const { game, history } = get();
          if (!game) return;
          const c = ctx();
          const next = fn(game, c);
          if (next === game) return;
          const undoable = opts?.undoable ?? true;
          set({
            game: next,
            history: undoable ? [...history, { game, remainingMs: L.remainingMs(game, c.now) }].slice(-HISTORY) : history,
          });
        },

        undo: () => {
          const { game, history } = get();
          if (!game || history.length === 0) return;
          const snap = history[history.length - 1];
          let restored = snap.game;
          if (restored.phase === 'playing') {
            // Le temps ne revient pas en arrière : on garde le chrono qui tourne,
            // ou, si la manche était finie, on la rouvre en pause avec le temps qu'il restait.
            restored =
              game.phase === 'playing'
                ? { ...restored, timer: game.timer }
                : { ...restored, timer: { running: false, remainingMs: Math.max(snap.remainingMs, 1000) } };
          }
          set({ game: restored, history: history.slice(0, -1) });
        },
      };
    },
    {
      name: 'chainon-pourri',
      version: 1,
      partialize: (s) => ({ settings: s.settings, questions: s.questions, roster: s.roster, game: s.game, history: s.history, familyVersion: s.familyVersion, sound: s.sound }),
    },
  ),
);
