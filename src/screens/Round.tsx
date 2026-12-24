import { useEffect, useRef } from 'react';
import * as A from '../audio';
import { lines } from '../data/phrases';
import * as L from '../game/logic';
import { useStore } from '../game/store';
import type { Difficulty, GameState } from '../game/types';
import { formatTime, useNow, vibrate } from '../hooks';
import { Avatar, Btn, cx, IconBtn, MenuIcon, QuestionCard, ReadAloud, Screen, SoundToggle, Stat, UndoButton } from '../ui';

export function GameHeader({ eyebrow, title, right }: { eyebrow: string; title?: React.ReactNode; right?: React.ReactNode }) {
  const go = useStore((s) => s.go);
  return (
    <div className="flex shrink-0 items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <IconBtn label="Menu" onClick={() => go('home')}>
          <MenuIcon />
        </IconBtn>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="eyebrow">{eyebrow}</span>
          {title && <h1 className="m-0 truncate font-display text-2xl leading-tight font-bold md:text-4xl">{title}</h1>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <SoundToggle />
        {right}
      </div>
    </div>
  );
}

const roundLabel = (g: GameState) => {
  const r = L.currentRound(g);
  return r.multiplier === 3 ? 'Manche à deux' : `Manche ${r.index + 1} sur ${g.plan.length}`;
};

// ───────── Intro de manche ─────────

export function RoundIntro({ game }: { game: GameState }) {
  const act = useStore((s) => s.act);
  const questions = useStore((s) => s.questions);
  const settings = useStore((s) => s.settings);
  const r = L.currentRound(game);
  const chosen = r.categories ?? [];
  const themes = L.themeCounts(game, questions, settings);
  const chosenLeft = themes.filter((t) => chosen.includes(t.category)).reduce((s, t) => s + t.left, 0);
  const diffs = L.gameDifficulties(game, settings);
  const toggleDiff = (d: Difficulty) =>
    act((g) => L.setDifficulties(g, diffs.includes(d) ? diffs.filter((x) => x !== d) : [...diffs, d].sort()), { undoable: false });
  const setThemes = (c: string[]) => act((g) => L.setRoundCategories(g, c), { undoable: false });
  const starter = L.playerById(game, r.starterId)!;
  const alive = L.alivePlayers(game);
  const final = r.multiplier === 3;
  useEffect(() => {
    if (r.index === 0) A.playTheme();
    return () => A.stopTheme();
  }, [r.index]);
  const phrase =
    r.index === 0
      ? lines.opening
      : final
        ? `Plus que deux. Cette manche compte triple : tout ce que vous banquez vaut trois fois plus. ${starter.name}, à vous de commencer.`
        :`Manche ${r.index + 1}. ${alive.length} joueurs, ${formatTime(r.durationSec * 1000)} au chrono. ${starter.name}, vous étiez le chaînon d’acier : à vous de commencer.`;

  const themeLine =
    chosen.length === 0 ? '' : ` ${chosen.length > 1 ? 'Les thèmes' : 'Le thème'} de cette manche : ${new Intl.ListFormat('fr').format(chosen)}.`;
  const chip = (on: boolean) =>
    cx('min-h-12 rounded-full border px-4 text-base md:text-lg disabled:opacity-40', on ? 'border-accent bg-accent font-bold text-bg' : 'border-line bg-surface text-ink');

  return (
    <Screen>
      <GameHeader
        eyebrow={roundLabel(game)}
        right={
          <>
            <IconBtn label="Jouer le générique" onClick={() => A.playTheme()}>
              <span aria-hidden className="text-xl">♪</span>
            </IconBtn>
            <UndoButton />
          </>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="my-auto flex flex-col items-center gap-6 text-center">
          <div className="flex w-full flex-col items-center gap-6 wide:flex-row wide:gap-10">
            <div className="flex shrink-0 flex-col items-center gap-5 wide:w-[400px]">
              <span className="font-display text-[6rem] leading-none font-bold tabular md:text-[9rem]">{formatTime(r.durationSec * 1000)}</span>
              <div className="flex items-center gap-4">
                <Avatar player={starter} size="lg" />
                <div className="flex flex-col items-start">
                  <span className="text-muted md:text-lg">Commence</span>
                  <span className="font-display text-3xl font-bold md:text-4xl">{starter.name}</span>
                </div>
              </div>
              {final && <span className="rounded-full bg-accent px-4 py-1.5 text-lg font-bold text-bg">Cagnotte de la manche ×3</span>}
            </div>
            <div className="flex w-full min-w-0 flex-1 flex-col gap-3 text-left">
              <span className="eyebrow">Thèmes de la manche</span>
              <div className="flex flex-wrap gap-2">
                <button aria-pressed={chosen.length === 0} className={chip(chosen.length === 0)} onClick={() => setThemes([])}>
                  Tous les thèmes
                </button>
                {themes.map(({ category, left }) => {
                  const on = chosen.includes(category);
                  return (
                    <button
                      key={category}
                      aria-pressed={on}
                      disabled={left === 0 && !on}
                      className={chip(on)}
                      onClick={() => setThemes(on ? chosen.filter((c) => c !== category) : [...chosen, category])}
                    >
                      {category} <span className="tabular opacity-70">· {left}</span>
                    </button>
                  );
                })}
              </div>
              <p className="m-0 text-sm text-muted md:text-base">
                {chosen.length === 0
                  ? 'Touche un ou plusieurs thèmes pour limiter les questions de cette manche.'
                  : `${chosenLeft} question${chosenLeft > 1 ? 's' : ''} en réserve. S’il n’y en a plus, l’appli complète avec les autres thèmes.`}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="eyebrow mr-2">Difficulté</span>
                {([1, 2, 3] as Difficulty[]).map((d) => {
                  const on = diffs.includes(d);
                  return (
                    <button
                      key={d}
                      aria-label={`${d} étoile${d > 1 ? 's' : ''}`}
                      aria-pressed={on}
                      disabled={on && diffs.length === 1}
                      className={cx('h-12 min-w-20 rounded-full border px-4 text-lg', on ? 'border-accent bg-accent-soft text-accent' : 'border-line text-dim line-through')}
                      onClick={() => toggleDiff(d)}
                    >
                      {'★'.repeat(d)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="max-w-4xl">
            <ReadAloud>{phrase + themeLine}</ReadAloud>
          </div>
        </div>
      </div>
      <Btn className="h-20 shrink-0 text-2xl wide:mx-auto wide:w-[480px]" onClick={() => {
          A.stopTheme();
          act(L.startRound);
        }}>
        Démarrer le chrono
      </Btn>
    </Screen>
  );
}

// ───────── Manche en cours ─────────

function ChainLadder({ game }: { game: GameState }) {
  return (
    <div className="grid grid-cols-9 gap-1 wide:flex wide:flex-1 wide:flex-col-reverse wide:gap-1.5" style={{ gridTemplateColumns: `repeat(${game.chain.length}, minmax(0, 1fr))` }}>
      {game.chain.map((v, i) => {
        const reached = i < game.chainIndex;
        const next = i === game.chainIndex;
        return (
          <div
            key={i}
            className={cx(
              'flex h-9 items-center justify-center rounded-lg border text-sm font-bold tabular transition-colors md:h-11 md:text-base wide:h-auto wide:min-h-0 wide:flex-1 wide:text-xl',
              reached ? 'border-accent bg-accent text-bg' : next ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-bg text-dim',
            )}
          >
            {v}
          </div>
        );
      })}
    </div>
  );
}

export function Playing({ game }: { game: GameState }) {
  const { act, questions, settings } = useStore();
  const now = useNow();
  const r = L.currentRound(game);
  const left = L.remainingMs(game, now);
  const player = L.playerById(game, game.currentPlayerId)!;
  const q = L.questionById(questions, game.currentQuestionId);
  const banked = L.roundBanked(game);
  const running = game.timer.running;
  const warned = useRef(false);
  const sec = Math.ceil(left / 1000);

  // musique d'ambiance tant que le chrono tourne
  useEffect(() => {
    if (running) A.startAmbience('round');
    else A.stopAmbience();
  }, [running]);
  useEffect(() => () => A.stopAmbience(), []);

  // tic-tac des 10 dernières secondes
  useEffect(() => {
    if (!running) return;
    A.duckAmbience(sec <= 10);
    if (sec <= 10 && sec > 0) A.tick(sec % 2 === 0);
  }, [sec, running]);

  // fin du chrono, vibration à 10 s
  useEffect(() => {
    if (!running) return;
    if (left <= 10_000 && left > 0 && !warned.current) {
      warned.current = true;
      vibrate(200);
    }
    if (left > 10_000) warned.current = false;
    if (left <= 0) {
      vibrate([400, 150, 400]);
      A.timeUp();
      act((g, c) => L.endRound(g, c.now));
    }
  }, [left, running, act]);

  const timerColor = left <= 10_000 ? 'text-ko' : 'text-ink';

  const controls = (
    <div className="flex shrink-0 flex-col gap-3">
      <Btn variant="outline" className="h-16 text-xl tracking-wider md:h-20 md:text-2xl" disabled={!running || L.chainValue(game) === 0} onClick={() => {
        A.bankChime(L.chainValue(game));
        act(L.bank);
      }}>
        BANQUE{L.chainValue(game) > 0 && ` · ${L.chainValue(game)}`}
      </Btn>
      <div className="grid grid-cols-2 gap-3">
        <Btn variant="ko" className="h-24 text-3xl md:h-32 md:text-4xl" disabled={!running} onClick={() => act((g, c) => L.answer(g, false, c))}>
          Faux
        </Btn>
        <Btn variant="ok" className="h-24 text-3xl md:h-32 md:text-4xl" disabled={!running} onClick={() => act((g, c) => L.answer(g, true, c))}>
          Juste
        </Btn>
      </div>
      <Btn variant="ghost" className="h-11 md:text-lg" disabled={!running} onClick={() => act(L.skipQuestion, { undoable: false })}>
        Passer la question
      </Btn>
    </div>
  );

  return (
    <Screen className="relative">
      <div className="flex min-h-0 flex-1 flex-col gap-4 wide:grid wide:grid-cols-[minmax(0,1fr)_400px] wide:gap-6">
        {/* Colonne gauche : chrono, joueur, question */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 md:gap-5">
          <GameHeader
            eyebrow={roundLabel(game)}
            right={
              <>
                <UndoButton />
                <IconBtn label="Pause" onClick={() => act((g, c) => L.pause(g, c.now), { undoable: false })}>
                  <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M9 5v14M15 5v14" />
                  </svg>
                </IconBtn>
              </>
            }
          />
          <div className="flex items-end justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar player={player} tone="accent" />
              <div className="flex min-w-0 flex-col">
                <span className="text-sm text-muted md:text-base">Au tour de</span>
                <span className="truncate font-display text-3xl font-semibold md:text-5xl">{player.name}</span>
              </div>
            </div>
            <span className={cx('font-display text-6xl leading-none font-bold tabular md:text-8xl', timerColor)}>{formatTime(left)}</span>
          </div>
          <div className="wide:hidden">
            <div className="flex flex-col gap-2 rounded-2xl bg-surface p-3">
              <ChainLadder game={game} />
              <div className="flex justify-between text-sm text-muted md:text-base">
                <span>
                  Chaîne : <strong className="text-ink">{L.chainValue(game)}</strong>
                </span>
                <span>
                  Banqué : <strong className="text-accent">{banked}</strong> {settings.unit}
                  {r.multiplier === 3 && ' (×3)'}
                </span>
              </div>
            </div>
          </div>
          <QuestionCard q={q} to={player.name} />
          <div className="wide:hidden">{controls}</div>
        </div>

        {/* Colonne droite (tablette paysage) : chaîne verticale et boutons dans la zone du pouce */}
        <div className="hidden min-h-0 flex-col gap-4 wide:flex">
          <div className="flex min-h-0 flex-1 gap-4">
            <ChainLadder game={game} />
            <div className="flex w-36 flex-col justify-end gap-3">
              <Stat label="Banqué" value={banked} sub={`sur ${L.topValue(game)}${r.multiplier === 3 ? ' · ×3' : ''}`} accent />
              <Stat label="Cagnotte" value={game.totalPot} sub={settings.unit} />
            </div>
          </div>
          {controls}
        </div>
      </div>

      {!running && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-6 bg-bg/95 p-8 text-center">
          <span className="eyebrow">Pause</span>
          <span className="font-display text-8xl font-bold tabular">{formatTime(left)}</span>
          <Btn className="h-20 w-full max-w-md text-2xl" onClick={() => act((g, c) => L.resume(g, c.now), { undoable: false })}>
            Reprendre le chrono
          </Btn>
          <Btn variant="ghost" className="h-12 text-lg" onClick={() => confirm('Terminer la manche maintenant ? Ce qui n’est pas banqué est perdu.') && act((g, c) => L.endRound(g, c.now))}>
            Terminer la manche
          </Btn>
        </div>
      )}
    </Screen>
  );
}

// ───────── Fin de manche ─────────

export function RoundEnd({ game }: { game: GameState }) {
  const { act, settings } = useStore();
  const r = L.currentRound(game);
  const banked = L.roundBanked(game);
  const { steel, weak, sorted } = L.steelAndWeak(game);
  const final = r.multiplier === 3;
  const timeUp = game.timer.remainingMs <= 0;

  return (
    <Screen>
      <GameHeader eyebrow={`Fin de la ${final ? 'manche à deux' : `manche ${r.index + 1}`}`} title={banked >= L.topValue(game) ? `${L.topValue(game)} atteint !` : timeUp ? 'Temps écoulé' : 'Manche terminée'} right={<UndoButton />} />
      <div className="flex min-h-0 flex-1 flex-col gap-4 wide:grid wide:grid-cols-[360px_minmax(0,1fr)] wide:gap-6">
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3 wide:grid-cols-1">
            <Stat label="Banqué cette manche" value={final ? `${banked} ×3` : banked} sub={`sur ${L.topValue(game)} possibles`} accent />
            <Stat label="Cagnotte totale" value={game.totalPot} sub={settings.unit} />
          </div>
          {sorted.length > 1 && (
            <div className="grid grid-cols-2 gap-3 text-sm md:text-base">
              <div className="rounded-2xl border border-ok bg-surface px-4 py-3">
                <span className="text-muted">Chaînon d’acier</span>
                <div className="truncate text-lg font-bold md:text-xl">{steel?.emoji} {steel?.name}</div>
              </div>
              <div className="rounded-2xl border border-ko bg-surface px-4 py-3">
                <span className="text-muted">Chaînon pourri (stats)</span>
                <div className="truncate text-lg font-bold md:text-xl">{weak?.emoji} {weak?.name}</div>
              </div>
            </div>
          )}
          <ReadAloud>{lines.roundEnd(banked, L.topValue(game), settings.unit)}</ReadAloud>
        </div>
        <div className="flex min-h-0 flex-col gap-2 overflow-y-auto">
          <div className="grid grid-cols-[minmax(0,1fr)_64px_64px_72px] gap-2 px-4 text-sm text-muted md:text-base">
            <span>Joueur</span>
            <span className="text-right">Justes</span>
            <span className="text-right">Fausses</span>
            <span className="text-right">Banqué</span>
          </div>
          {sorted.map((s) => {
            const isSteel = s.player.id === steel?.id;
            const isWeak = s.player.id === weak?.id && sorted.length > 1;
            return (
              <div key={s.player.id} className={cx('flex flex-col gap-1.5 rounded-2xl border bg-surface px-4 py-2.5', isSteel ? 'border-ok' : isWeak ? 'border-ko' : 'border-line')}>
                <div className="grid grid-cols-[minmax(0,1fr)_64px_64px_72px] items-center gap-2 text-lg tabular md:text-xl">
                  <span className="flex min-w-0 items-center gap-2 font-semibold">
                    <span aria-hidden>{s.player.emoji}</span>
                    <span className="truncate">{s.player.name}</span>
                  </span>
                  <span className="text-right">{s.ok}</span>
                  <span className="text-right">{s.ko}</span>
                  <span className="text-right">{s.banked}</span>
                </div>
                {isSteel && <span className="self-start rounded-full bg-ok px-2.5 py-0.5 text-xs font-bold text-ok-ink md:text-sm">Chaînon d’acier</span>}
                {isWeak && <span className="self-start rounded-full bg-ko px-2.5 py-0.5 text-xs font-bold text-white md:text-sm">Chaînon pourri (stats)</span>}
              </div>
            );
          })}
        </div>
      </div>
      <Btn className="h-20 shrink-0 text-2xl wide:mx-auto wide:w-[480px]" onClick={() => act(L.goToVote)}>
        {final ? 'Passer au face-à-face' : 'Passer au vote'}
      </Btn>
    </Screen>
  );
}
