import { useEffect } from 'react';
import * as A from '../audio';
import { lines } from '../data/phrases';
import * as L from '../game/logic';
import { useStore } from '../game/store';
import type { GameState } from '../game/types';
import { Avatar, Btn, cx, QuestionCard, ReadAloud, Screen, Stat, UndoButton } from '../ui';
import { GameHeader } from './Round';

// ───────── Face-à-face ─────────

function Dots({ results, sudden }: { results: boolean[]; sudden: boolean }) {
  const shown = sudden ? results.slice(L.H2H_QUESTIONS) : results.slice(0, L.H2H_QUESTIONS);
  const slots = sudden ? Math.max(shown.length + 1, 1) : L.H2H_QUESTIONS;
  return (
    <div className="flex flex-wrap gap-2">
      {Array.from({ length: slots }, (_, i) => {
        const v = shown[i];
        return (
          <span
            key={i}
            role="img"
            aria-label={v === undefined ? 'à jouer' : v ? 'juste' : 'faux'}
            className={cx('size-6 rounded-full md:size-8', v === undefined ? 'border-2 border-line-strong' : v ? 'bg-ok' : 'bg-ko')}
          />
        );
      })}
    </div>
  );
}

export function HeadToHead({ game }: { game: GameState }) {
  const { act, questions, settings } = useStore();
  const h = game.h2h!;
  const finalists = L.alivePlayers(game);
  const duelRound = L.currentRound(game);
  const { steel } = L.steelAndWeak(game, duelRound);
  useEffect(() => {
    A.startAmbience('vote');
    return () => A.stopAmbience();
  }, []);

  if (h.order.length !== 2) {
    return (
      <Screen>
        <GameHeader eyebrow="Finale" title="Face-à-face" right={<UndoButton />} />
        <div className="flex flex-1 flex-col items-center justify-center gap-8 text-center">
          <div className="max-w-3xl">
            <ReadAloud>{lines.headToHead}</ReadAloud>
          </div>
          <Stat label="En jeu" value={game.totalPot} sub={settings.unit} accent />
          <p className="m-0 text-xl md:text-2xl">
            <strong>{steel?.name}</strong>, chaînon d’acier de la manche à deux : qui commence ?
          </p>
          <div className="grid w-full max-w-3xl grid-cols-2 gap-4">
            {finalists.map((p) => (
              <button key={p.id} onClick={() => act((g, c) => L.chooseH2HStarter(g, p.id, c))} className="flex h-40 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-line bg-surface text-2xl font-bold active:scale-[0.98] md:h-48 md:text-3xl">
                <Avatar player={p} size="lg" />
                {p.name}
              </button>
            ))}
          </div>
        </div>
      </Screen>
    );
  }

  const { asked, playerId } = L.h2hTurn(game);
  const turnPlayer = L.playerById(game, playerId)!;
  const sudden = h.suddenDeathFrom !== undefined;
  const qNum = Math.floor(asked / 2) + 1;
  const q = L.questionById(questions, game.currentQuestionId);

  const scores = (
    <div className="grid grid-cols-2 gap-3 wide:grid-cols-1">
      {h.order.map((id) => {
        const p = L.playerById(game, id)!;
        const active = id === playerId;
        return (
          <div key={id} className={cx('flex flex-col gap-3 rounded-2xl bg-surface p-4 md:p-5', active ? 'border-2 border-accent' : 'border border-line')}>
            <div className="flex items-center gap-3">
              <Avatar player={p} size="sm" />
              <span className="truncate text-xl font-semibold md:text-2xl">{p.name}</span>
              <span className="ml-auto font-display text-2xl font-bold tabular md:text-3xl">{L.h2hScore(game, id)}</span>
            </div>
            <Dots results={h.results[id]} sudden={sudden} />
          </div>
        );
      })}
    </div>
  );

  const buttons = (
    <div className="grid shrink-0 grid-cols-2 gap-3">
      <Btn variant="ko" className="h-24 text-3xl md:h-32 md:text-4xl" onClick={() => act((g, c) => L.h2hAnswer(g, false, c))}>
        Faux
      </Btn>
      <Btn variant="ok" className="h-24 text-3xl md:h-32 md:text-4xl" onClick={() => act((g, c) => L.h2hAnswer(g, true, c))}>
        Juste
      </Btn>
    </div>
  );

  return (
    <Screen>
      <GameHeader
        eyebrow={sudden ? 'Finale · mort subite' : 'Finale'}
        title="Face-à-face"
        right={
          <>
            <div className="mr-2 hidden flex-col items-end sm:flex">
              <span className="text-sm text-muted">En jeu</span>
              <span className="font-display text-2xl font-bold text-accent tabular md:text-3xl">{game.totalPot}</span>
            </div>
            <UndoButton />
          </>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col gap-4 wide:grid wide:grid-cols-[minmax(0,1fr)_400px] wide:gap-6">
        <div className="flex min-h-0 flex-1 flex-col gap-4">
          <div className="wide:hidden">{scores}</div>
          <div className="flex items-center gap-2 text-lg text-muted md:text-xl">
            <span className="size-2.5 rounded-full bg-accent" />
            {sudden ? 'Mort subite' : `Question ${qNum}`} pour <strong className="text-ink">{turnPlayer.name}</strong>
          </div>
          <QuestionCard q={q} to={turnPlayer.name} label="Réponse" />
          <div className="wide:hidden">{buttons}</div>
        </div>
        <div className="hidden min-h-0 flex-col justify-between gap-4 wide:flex">
          {scores}
          {buttons}
        </div>
      </div>
    </Screen>
  );
}

// ───────── Vainqueur ─────────

export function Winner({ game }: { game: GameState }) {
  const { settings, quitGame, go } = useStore();
  const w = L.playerById(game, game.winnerId)!;
  useEffect(() => {
    A.playTheme(true);
    return () => A.stopTheme();
  }, []);
  const order = game.rounds.flatMap((r) => r.eliminatedIds.map((id) => ({ r: r.index, p: L.playerById(game, id)! })));

  return (
    <Screen>
      <GameHeader eyebrow="Fin de partie" right={<UndoButton />} />
      <div className="flex min-h-0 flex-1 flex-col items-center gap-6 overflow-y-auto wide:grid wide:grid-cols-[minmax(0,1fr)_420px] wide:items-center wide:gap-10">
        <div className="flex flex-col items-center gap-5 text-center">
          <Avatar player={w} size="xl" tone="accent" />
          <h1 className="m-0 font-display text-6xl leading-none font-bold md:text-7xl">{w.name}</h1>
          <span className="font-display text-4xl font-bold text-accent md:text-5xl">
            {game.totalPot} {settings.unit}
          </span>
          <div className="max-w-2xl">
            <ReadAloud>{lines.victory(game.totalPot, settings.unit)}</ReadAloud>
          </div>
        </div>
        <div className="flex w-full flex-col gap-2 rounded-2xl bg-surface p-4 md:p-5">
          <span className="eyebrow">Récap</span>
          {game.rounds.map((r) => (
            <div key={r.index} className="flex justify-between text-base md:text-lg">
              <span className="text-muted">{r.multiplier === 3 ? 'Manche à deux' : `Manche ${r.index + 1}`}</span>
              <span className="tabular">
                {L.roundBanked(game, r)}
                {r.multiplier === 3 && ' ×3'}
              </span>
            </div>
          ))}
          <div className="mt-2 border-t border-line pt-2 text-sm text-muted md:text-base">
            Éliminés : {order.map(({ p }) => `${p.emoji} ${p.name}`).join(' · ')}
          </div>
        </div>
      </div>
      <Btn
        className="h-20 shrink-0 text-2xl wide:mx-auto wide:w-[480px]"
        onClick={() => {
          quitGame();
          go('setup');
        }}
      >
        Nouvelle partie
      </Btn>
    </Screen>
  );
}
