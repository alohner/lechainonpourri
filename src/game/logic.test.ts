import { describe, expect, it } from 'vitest';
import { DEFAULT_QUESTIONS } from '../data/questions';
import * as L from './logic';
import type { Ctx, GameState, Player } from './types';

const ctx = (now = 0): Ctx => ({ settings: L.DEFAULT_SETTINGS, questions: DEFAULT_QUESTIONS, now, rng: () => 0.5 });
const mkPlayers = (n: number): Player[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `J${i}`, emoji: '🎅' }));
const playing = (n = 4) => L.startRound(L.startGame(mkPlayers(n), ctx()), ctx());
const times = (g: GameState, k: number, f: (g: GameState) => GameState) => {
  for (let i = 0; i < k; i++) g = f(g);
  return g;
};

describe('plan', () => {
  it('12 joueurs : 12 → 9 → 6 → 4 → 2, puis la manche à deux', () => {
    const plan = L.computePlan(12, L.DEFAULT_SETTINGS);
    expect(plan.map((p) => p.eliminate)).toEqual([3, 3, 2, 2, 0]);
    expect(plan.map((p) => p.durationSec)).toEqual([120, 105, 90, 75, 60]);
    expect(plan[4].multiplier).toBe(3);
  });
  it('finit toujours à 2 joueurs', () => {
    for (let n = 3; n <= 12; n++) {
      const out = L.computePlan(n, L.DEFAULT_SETTINGS).reduce((s, p) => s + p.eliminate, 0);
      expect(n - out).toBe(2);
    }
  });
});

describe('la manche', () => {
  it('bonne réponse : on monte, joueur suivant, question sans doublon', () => {
    let g = playing();
    const q1 = g.currentQuestionId;
    g = L.answer(g, true, ctx());
    expect(g.chainIndex).toBe(1);
    expect(g.currentPlayerId).toBe('p1');
    expect(g.currentQuestionId).not.toBe(q1);
    expect(new Set(g.usedQuestionIds).size).toBe(g.usedQuestionIds.length);
  });

  it('mauvaise réponse : la chaîne casse', () => {
    let g = times(playing(), 3, (g) => L.answer(g, true, ctx()));
    g = L.answer(g, false, ctx());
    expect(g.chainIndex).toBe(0);
    expect(L.roundBanked(g)).toBe(0);
  });

  it('banque : la valeur atteinte va dans la cagnotte, la chaîne repart de zéro, même joueur', () => {
    let g = times(playing(), 3, (g) => L.answer(g, true, ctx()));
    const who = g.currentPlayerId;
    g = L.bank(g, ctx());
    expect(L.roundBanked(g)).toBe(5);
    expect(g.chainIndex).toBe(0);
    expect(g.currentPlayerId).toBe(who);
    expect(L.bank(g, ctx())).toBe(g); // banquer à zéro ne fait rien
  });

  it('atteindre 100 banque et clôt la manche', () => {
    const g = times(playing(), 9, (g) => L.answer(g, true, ctx()));
    expect(g.phase).toBe('roundEnd');
    expect(g.totalPot).toBe(100);
  });

  it('un palier à 0 lance la chaîne mais ne se banque pas', () => {
    const c = { ...ctx(), settings: { ...L.DEFAULT_SETTINGS, chain: [0, 1, 2, 3, 4, 5] } };
    let g = L.startRound(L.startGame(mkPlayers(12), c), c);
    g = L.answer(g, true, c);
    expect(L.bank(g, c)).toBe(g);
    g = L.bank(L.answer(g, true, c), c);
    expect(L.roundBanked(g)).toBe(1);
    // maximum d'une partie à 12 : 35 papillotes, pour un stock d'environ 40
    expect(g.plan.reduce((s, p) => s + L.topValue(g) * p.multiplier, 0)).toBe(35);
  });

  it('la cagnotte de manche plafonne à 100', () => {
    let g = playing();
    for (let k = 0; k < 20 && g.phase === 'playing'; k++) {
      g = times(g, 8, (g) => L.answer(g, true, ctx()));
      g = L.bank(g, ctx());
    }
    expect(g.phase).toBe('roundEnd');
    expect(L.roundBanked(g)).toBe(100);
    expect(g.totalPot).toBe(100);
  });

  it('fin du chrono : ce qui n’est pas banqué est perdu', () => {
    let g = times(playing(), 2, (g) => L.answer(g, true, ctx()));
    g = L.bank(g, ctx());
    g = times(g, 4, (g) => L.answer(g, true, ctx()));
    g = L.endRound(g, 200_000);
    expect(g.phase).toBe('roundEnd');
    expect(g.totalPot).toBe(2);
  });

  it('le chrono se calcule depuis timerEndsAt, la pause garde le temps restant', () => {
    let g = playing();
    expect(L.remainingMs(g, 30_000)).toBe(90_000);
    g = L.pause(g, 30_000);
    expect(L.remainingMs(g, 999_999)).toBe(90_000);
    g = L.resume(g, 100_000);
    expect(L.remainingMs(g, 110_000)).toBe(80_000);
  });

  it('manche à deux : cagnotte triplée', () => {
    let g = L.startRound(L.startGame(mkPlayers(2), ctx()), ctx());
    g = times(g, 3, (g) => L.answer(g, true, ctx()));
    g = L.bank(g, ctx());
    g = L.endRound(g, 1);
    expect(g.totalPot).toBe(15);
  });
});

describe('stats', () => {
  it('chaînon d’acier et chaînon pourri', () => {
    let g = playing(3); // p0, p1, p2
    g = L.answer(g, true, ctx()); // p0 juste
    g = L.answer(g, true, ctx()); // p1 juste
    g = L.answer(g, false, ctx()); // p2 casse au palier 2
    g = L.answer(g, true, ctx()); // p0 juste
    const { steel, weak } = L.steelAndWeak(g);
    expect(steel?.id).toBe('p0');
    expect(weak?.id).toBe('p2');
  });
});

describe('vote', () => {
  const toVote = (n: number) => L.goToVote(L.endRound(playing(n), 1));

  it('élimine les plus votés', () => {
    let g = toVote(6); // 2 éliminés
    for (const id of ['p1', 'p1', 'p2', 'p2', 'p2', 'p3']) g = L.addVote(g, id);
    const o = L.voteOutcome(g);
    expect(o.sure.sort()).toEqual(['p1', 'p2']);
    expect(o.tied).toEqual([]);
    g = L.reveal(g, [], () => 0);
    expect(g.phase).toBe('elimination');
    expect(L.alivePlayers(g).map((p) => p.id)).toEqual(['p0', 'p3', 'p4', 'p5']);
  });

  it('égalité pour la dernière place : départage obligatoire', () => {
    let g = toVote(6);
    for (const id of ['p1', 'p1', 'p1', 'p2', 'p3', 'p4']) g = L.addVote(g, id);
    const o = L.voteOutcome(g);
    expect(o.sure).toEqual(['p1']);
    expect(o.tied.sort()).toEqual(['p2', 'p3', 'p4']);
    expect(o.slots).toBe(1);
    expect(L.reveal(g, [], () => 0)).toBe(g);
    g = L.reveal(g, ['p3'], () => 0);
    expect(g.rounds[0].eliminatedIds.sort()).toEqual(['p1', 'p3']);
  });

  it('pas plus de voix que de votants', () => {
    let g = toVote(4);
    g = times(g, 10, (g) => L.addVote(g, 'p0'));
    expect(g.rounds[0].voteLog.length).toBe(4);
  });

  it('la manche suivante commence par le chaînon d’acier', () => {
    let g = playing(4);
    g = L.answer(g, false, ctx()); // p0
    g = L.answer(g, true, ctx()); // p1
    g = L.answer(g, true, ctx()); // p2
    g = L.answer(g, false, ctx()); // p3
    g = L.goToVote(L.endRound(g, 1));
    g = times(g, 4, (g) => L.addVote(g, 'p3'));
    g = L.reveal(g, ['p0'], () => 0);
    g = L.eliminationNext(g, () => 0);
    g = L.eliminationNext(g, () => 0);
    expect(g.phase).toBe('roundIntro');
    expect(['p1', 'p2']).toContain(L.currentRound(g).starterId);
    expect(L.isFinalRound(g)).toBe(true);
  });
});

describe('face-à-face', () => {
  const toH2H = () => {
    let g = L.startRound(L.startGame(mkPlayers(2), ctx()), ctx());
    g = L.goToVote(L.endRound(g, 1));
    expect(g.phase).toBe('headToHead');
    return L.chooseH2HStarter(g, 'p1', ctx());
  };

  it('alterne en commençant par le joueur choisi', () => {
    const g = toH2H();
    expect(L.h2hTurn(g).playerId).toBe('p1');
    expect(L.h2hTurn(L.h2hAnswer(g, true, ctx())).playerId).toBe('p0');
  });

  it('s’arrête dès que c’est plié', () => {
    let g = toH2H();
    // p1 : 3 justes, p0 : 3 fausses → après 6 questions p0 ne peut plus rattraper (0+2 < 3)
    for (let i = 0; i < 3; i++) {
      g = L.h2hAnswer(g, true, ctx());
      g = L.h2hAnswer(g, false, ctx());
    }
    expect(g.phase).toBe('winner');
    expect(g.winnerId).toBe('p1');
  });

  it('égalité après 5 : mort subite par paires', () => {
    let g = toH2H();
    g = times(g, 10, (g) => L.h2hAnswer(g, true, ctx()));
    expect(g.phase).toBe('headToHead');
    expect(g.h2h?.suddenDeathFrom).toBe(10);
    g = L.h2hAnswer(g, true, ctx());
    g = L.h2hAnswer(g, true, ctx()); // paire égale, on continue
    expect(g.phase).toBe('headToHead');
    g = L.h2hAnswer(g, false, ctx()); // p1 rate
    g = L.h2hAnswer(g, true, ctx()); // p0 réussit
    expect(g.phase).toBe('winner');
    expect(g.winnerId).toBe('p0');
  });
});

describe('questions personnalisées', () => {
  const qs = [
    ...DEFAULT_QUESTIONS,
    { id: 'perso-lea', category: 'Famille', difficulty: 1 as const, question: 'Q pour Léa', answer: 'A', forPlayers: ['léa'] },
    { id: 'perso-hugo', category: 'Famille', difficulty: 1 as const, question: 'Q pour Hugo', answer: 'A', forPlayers: ['Hugo'] },
  ];
  const players: Player[] = [
    { id: 'a', name: 'Léa', emoji: '🎅' },
    { id: 'b', name: 'Hugo', emoji: '🎅', difficulties: [1], excludedCategories: ['Histoire'] },
    { id: 'c', name: 'Sophie', emoji: '🎅' },
  ];
  const c = (): Ctx => ({ ...ctx(), questions: qs, rng: Math.random });

  it('la question perso passe en premier, au bon joueur (nom sans tenir compte de la casse)', () => {
    let g = L.startRound(L.startGame(players, c()), c());
    expect(g.currentQuestionId).toBe('perso-lea');
    g = L.answer(g, true, c());
    expect(g.currentQuestionId).toBe('perso-hugo');
  });

  it('jamais les questions perso des autres, et le profil du joueur est respecté', () => {
    let g = L.startRound(L.startGame(players, c()), c());
    for (let i = 0; i < 150 && g.phase === 'playing'; i++) {
      const q = qs.find((x) => x.id === g.currentQuestionId)!;
      const who = L.playerById(g, g.currentPlayerId)!;
      if (q.forPlayers) expect(L.isFor(q, who.name)).toBe(true);
      if (who.name === 'Hugo' && !q.forPlayers) {
        expect(q.difficulty).toBe(1);
        expect(q.category).not.toBe('Histoire');
      }
      g = L.answer(g, false, c());
    }
  });
});

describe('thèmes de la manche', () => {
  const start = (cats: string[], n = 4) => L.startRound(L.setRoundCategories(L.startGame(mkPlayers(n), ctx()), cats), ctx());
  const cat = (g: GameState) => DEFAULT_QUESTIONS.find((q) => q.id === g.currentQuestionId)!.category;

  it('ne pose que les thèmes choisis, puis complète sans doublon une fois épuisés', () => {
    const themes = ['Lorraine', 'Musique'];
    const total = DEFAULT_QUESTIONS.filter((q) => themes.includes(q.category)).length;
    let g = start(themes);
    for (let i = 0; i < total; i++) {
      expect(themes).toContain(cat(g));
      g = L.answer(g, false, ctx());
    }
    expect(themes).not.toContain(cat(g));
    expect(new Set(g.usedQuestionIds).size).toBe(total + 1);
  });

  it('perso : seulement dans le thème choisi, sinon gardée pour plus tard', () => {
    const perso = { id: 'perso', category: 'Famille', difficulty: 1 as const, question: 'Q', answer: 'A', forPlayers: ['J0'] };
    const c = { ...ctx(), questions: [...DEFAULT_QUESTIONS, perso] };
    const begin = (cats: string[]) => L.startRound(L.setRoundCategories(L.startGame(mkPlayers(4), c), cats), c);
    expect(begin([]).currentQuestionId).toBe('perso');
    expect(begin(['Famille']).currentQuestionId).toBe('perso');
    expect(begin(['Musique']).usedQuestionIds).not.toContain('perso');
  });

  it('le choix ne vaut que pour la manche, et le face-à-face reste tous thèmes', () => {
    let g = L.goToVote(L.endRound(start(['Musique'], 3), 1));
    for (let i = 0; i < 3; i++) g = L.addVote(g, 'p2');
    g = L.eliminationNext(L.reveal(g, [], () => 0), () => 0);
    expect(g.phase).toBe('roundIntro');
    expect(L.currentRound(g).categories).toBeUndefined();
    g = L.startRound(L.setRoundCategories(g, ['Musique']), ctx());
    g = L.chooseH2HStarter(L.goToVote(L.endRound(g, 1)), 'p0', ctx());
    expect(cat(g)).not.toBe('Musique');
  });

  it('compte les questions restantes par thème', () => {
    const g = start(['Musique']);
    const left = L.themeCounts(g, DEFAULT_QUESTIONS, L.DEFAULT_SETTINGS).find((t) => t.category === 'Musique')!.left;
    expect(left).toBe(DEFAULT_QUESTIONS.filter((q) => q.category === 'Musique').length - 1);
  });
});

describe('difficultés choisies avant une manche', () => {
  const diff = (g: GameState) => DEFAULT_QUESTIONS.find((q) => q.id === g.currentQuestionId)!.difficulty;
  const c = (): Ctx => ({ ...ctx(), rng: Math.random });

  it('sans 3 étoiles : aucune ne sort, même thème épuisé, et le choix tient aux manches suivantes et au face-à-face', () => {
    let g = L.setDifficulties(L.startGame(mkPlayers(3), c()), [1, 2]);
    g = L.startRound(L.setRoundCategories(g, ['Musique']), c());
    for (let i = 0; i < 60; i++) {
      expect(diff(g)).toBeLessThan(3);
      g = L.answer(g, false, c());
    }
    g = L.goToVote(L.endRound(g, 1));
    for (let i = 0; i < 3; i++) g = L.addVote(g, 'p2');
    g = L.eliminationNext(L.reveal(g, [], () => 0), () => 0);
    g = L.startRound(g, c());
    expect(diff(g)).toBeLessThan(3);
    g = L.chooseH2HStarter(L.goToVote(L.endRound(g, 1)), 'p0', c());
    for (let i = 0; i < 6; i++) {
      expect(diff(g)).toBeLessThan(3);
      g = L.h2hAnswer(g, true, c());
    }
  });

  it('se combine avec le profil du joueur, et garde au moins une difficulté', () => {
    const start = (own: (1 | 2 | 3)[], d: (1 | 2 | 3)[]) =>
      L.startRound(L.setDifficulties(L.startGame(mkPlayers(3).map((p) => ({ ...p, difficulties: own })), c()), d), c());
    for (let i = 0; i < 20; i++) {
      expect(diff(start([2, 3], [1, 2]))).toBe(2);
      expect(diff(start([3], [1]))).toBe(1);
    }
    const g = L.startGame(mkPlayers(3), c());
    expect(L.setDifficulties(g, [])).toBe(g);
  });
});
