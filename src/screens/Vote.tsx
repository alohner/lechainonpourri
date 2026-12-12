import { useEffect, useState } from 'react';
import * as A from '../audio';
import { ELIMINATION_PHRASES, FAREWELL, lines } from '../data/phrases';
import * as L from '../game/logic';
import { useStore } from '../game/store';
import type { GameState } from '../game/types';
import { Avatar, Btn, cx, ReadAloud, Screen, UndoButton } from '../ui';
import { GameHeader } from './Round';

// ───────── Vote ─────────

export function Vote({ game }: { game: GameState }) {
  const act = useStore((s) => s.act);
  const r = L.currentRound(game);
  const alive = L.alivePlayers(game);
  const voters = alive.length;
  const o = L.voteOutcome(game);
  const total = r.voteLog.length;
  const done = total === voters;
  const tie = o.tied.length > 0 && total > 0;
  const { steel } = L.steelAndWeak(game);
  const [picking, setPicking] = useState(false);
  const [picks, setPicks] = useState<string[]>([]);
  const [qIdx, setQIdx] = useState(0);
  useEffect(() => {
    A.startAmbience('vote');
    return () => A.stopAmbience();
  }, []);

  const status =
    total === 0
      ? 'Aucune voix pour l’instant.'
      : tie
        ? `Égalité pour ${o.slots > 1 ? `les ${o.slots} dernières places` : 'la dernière place'} : le chaînon d’acier (${steel?.name}) tranche.`
        : done
          ? 'Tous les votes sont comptés.'
          : `Encore ${voters - total} voix à compter.`;

  const onReveal = () => {
    if (!done && !confirm(`Seulement ${total} voix sur ${voters}. Révéler quand même ?`)) return;
    if (tie) {
      setPicking(true);
      setPicks([]);
      return;
    }
    act((g, c) => L.reveal(g, [], c.rng));
  };

  if (picking) {
    return (
      <Screen>
        <GameHeader eyebrow={`Manche ${r.index + 1} · départage`} title={`${steel?.name}, à vous de trancher`} />
        <p className="m-0 text-lg text-muted md:text-xl">
          Choisis {o.slots > 1 ? `les ${o.slots} joueurs éliminés` : 'le joueur éliminé'} parmi les ex æquo.
          {o.sure.length > 0 && ` Déjà éliminé${o.sure.length > 1 ? 's' : ''} : ${o.sure.map((id) => L.playerById(game, id)!.name).join(', ')}.`}
        </p>
        <div className="grid flex-1 content-start gap-3 md:grid-cols-2 wide:grid-cols-3">
          {o.tied.map((id) => {
            const p = L.playerById(game, id)!;
            const on = picks.includes(id);
            return (
              <button
                key={id}
                onClick={() => setPicks(on ? picks.filter((x) => x !== id) : picks.length < o.slots ? [...picks, id] : [...picks.slice(1), id])}
                className={cx('flex h-20 items-center gap-3 rounded-2xl border-2 px-4 text-left text-xl font-semibold', on ? 'border-ko bg-ko-soft' : 'border-accent bg-surface')}
              >
                <Avatar player={p} size="sm" />
                <span className="flex-1 truncate">{p.name}</span>
                <span className="text-muted">{o.counts[id]} voix</span>
              </button>
            );
          })}
        </div>
        <div className="flex shrink-0 gap-3 wide:mx-auto wide:w-[640px]">
          <Btn variant="soft" className="h-20 flex-1 text-xl" onClick={() => setPicking(false)}>
            Retour
          </Btn>
          <Btn className="h-20 flex-[2] text-2xl" disabled={picks.length !== o.slots} onClick={() => act((g, c) => L.reveal(g, picks, c.rng))}>
            Éliminer
          </Btn>
        </div>
      </Screen>
    );
  }

  const question = lines.voterQuestions[qIdx % lines.voterQuestions.length];

  return (
    <Screen>
      <GameHeader eyebrow={`Manche ${r.index + 1} · vote`} title="Tape un nom à chaque voix" right={<UndoButton label="Annuler la dernière voix" />} />
      <div className="flex shrink-0 flex-col gap-2">
        <div className="flex justify-between text-base md:text-lg">
          <span>
            <strong className="tabular">{total}</strong> <span className="text-muted">voix sur {voters}</span>
          </span>
          <span className="text-muted">
            {r.eliminate} éliminé{r.eliminate > 1 ? 's' : ''} cette manche
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-surface">
          <div className="h-2 bg-accent transition-all" style={{ width: `${(total / voters) * 100}%` }} />
        </div>
      </div>

      <div className="grid min-h-0 flex-1 auto-rows-[minmax(64px,1fr)] content-start gap-3 overflow-y-auto grid-cols-2 wide:grid-cols-4 wide:auto-rows-[minmax(72px,112px)]">
        {alive.map((p) => {
          const c = o.counts[p.id];
          const out = c > 0 && o.sure.includes(p.id);
          const tied = tie && o.tied.includes(p.id);
          return (
            <button
              key={p.id}
              aria-label={`${p.name}, ${c} voix. Ajouter une voix`}
              disabled={done}
              onClick={() => act((g) => L.addVote(g, p.id))}
              className={cx(
                'flex items-center gap-3 rounded-2xl px-3 text-left text-ink transition active:scale-[0.98] disabled:opacity-100 md:px-4',
                out ? 'border-2 border-ko bg-ko-soft' : tied ? 'border-2 border-accent bg-surface' : 'border border-line bg-surface',
              )}
            >
              <span aria-hidden className="text-2xl md:text-3xl">
                {p.emoji}
              </span>
              <span className="min-w-0 flex-1 truncate text-lg font-semibold md:text-xl">{p.name}</span>
              <span
                className={cx(
                  'flex h-10 min-w-10 items-center justify-center rounded-full px-2 font-display text-xl font-bold tabular md:h-12 md:min-w-12 md:text-2xl',
                  c === 0 ? 'text-dim' : out ? 'bg-ko text-white' : 'bg-line',
                )}
              >
                {c}
              </span>
            </button>
          );
        })}
      </div>

      <div className={cx('shrink-0 rounded-xl px-4 py-3 text-base md:text-lg', tie ? 'border border-accent-line bg-accent-soft' : 'text-muted')}>{status}</div>

      <div className="flex shrink-0 flex-col gap-3 wide:flex-row wide:items-stretch">
        <div className="flex flex-1 items-center gap-3">
          <div className="flex-1">
            <ReadAloud>{total === 0 ? lines.beforeVote : question}</ReadAloud>
          </div>
          {total > 0 && (
            <Btn variant="ghost" className="h-12 shrink-0 px-3" onClick={() => setQIdx(qIdx + 1)}>
              Autre
            </Btn>
          )}
        </div>
        <Btn className="h-20 text-2xl wide:w-[420px]" disabled={total === 0} onClick={onReveal}>
          {tie ? 'Départager' : 'Révéler les chaînons pourris'}
        </Btn>
      </div>
    </Screen>
  );
}

// ───────── Élimination ─────────

export function Elimination({ game }: { game: GameState }) {
  const act = useStore((s) => s.act);
  const e = game.elimination!;
  const r = L.currentRound(game);
  const p = L.playerById(game, e.queue[e.idx])!;
  const votes = r.voteLog.filter((id) => id === p.id).length;
  const { weak } = L.steelAndWeak(game, r);
  const last = e.idx === e.queue.length - 1;
  useEffect(() => A.gong(), [e.idx]);
  const statLine = weak ? (r.eliminatedIds.includes(weak.id) ? lines.afterVoteSame(weak.name) : lines.afterVote(weak.name)) : null;

  return (
    <Screen>
      <GameHeader eyebrow={`Manche ${r.index + 1} · élimination ${e.queue.length > 1 ? `${e.idx + 1} sur ${e.queue.length}` : ''}`} right={<UndoButton />} />
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 text-center wide:flex-row wide:gap-12 wide:text-left">
        <div className="flex flex-col items-center gap-4">
          <Avatar player={p} size="xl" tone="ko" />
          <h1 className="m-0 font-display text-5xl leading-none font-bold md:text-6xl">{p.name}</h1>
          <span className="text-lg text-muted">
            {votes} voix sur {r.voteLog.length}
          </span>
        </div>
        <div className="flex w-full max-w-2xl flex-col gap-4">
          {e.idx === 0 && statLine && <p className="m-0 text-base text-muted md:text-lg">« {statLine} »</p>}
          <div className="flex flex-col gap-4 rounded-3xl border border-line bg-surface p-6 md:p-8">
            <p className="m-0 text-2xl leading-snug font-medium md:text-3xl">{ELIMINATION_PHRASES[e.phraseIdx]}</p>
            <p className="m-0 font-display text-2xl font-bold text-accent md:text-3xl">{FAREWELL}</p>
          </div>
          <Btn variant="ghost" className="h-12 self-center rounded-full border border-line px-5 text-base text-ink wide:self-start" onClick={() => act((g, c) => L.anotherPhrase(g, c.rng), { undoable: false })}>
            ↻ Autre phrase
          </Btn>
        </div>
      </div>
      <Btn className="h-20 shrink-0 text-2xl wide:mx-auto wide:w-[480px]" onClick={() => act((g, c) => L.eliminationNext(g, c.rng))}>
        {last ? 'Au revoir · manche suivante' : 'Au revoir · suivant'}
      </Btn>
    </Screen>
  );
}
