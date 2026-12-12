// Le jour J : placer les joueurs dans l'ordre où ils sont assis. Le 1er commence, puis on tourne dans ce sens.
import { useState } from 'react';
import { MIN_PLAYERS } from '../game/logic';
import { useStore } from '../game/store';
import type { Player } from '../game/types';
import { Btn, cx, Screen } from '../ui';

function Table({ seated, total, onRemove }: { seated: Player[]; total: number; onRemove: (id: string) => void }) {
  const n = Math.max(total, MIN_PLAYERS);
  return (
    <div className="relative mx-auto aspect-[4/3] w-full max-w-[640px]">
      <div className="absolute inset-[22%] flex flex-col items-center justify-center gap-1 rounded-[50%] border-2 border-line bg-surface text-center">
        <span className="font-display text-3xl font-bold tabular md:text-4xl">
          {seated.length}
          <span className="text-muted">/{total}</span>
        </span>
        <span className="text-sm text-muted">placés</span>
        <span aria-hidden className="text-2xl text-dim">
          ↻
        </span>
      </div>
      {Array.from({ length: n }, (_, i) => {
        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n; // départ en haut, sens des aiguilles d'une montre
        const left = 50 + 41 * Math.cos(angle);
        const top = 50 + 40 * Math.sin(angle);
        const p = seated[i];
        return (
          <div key={i} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${left}%`, top: `${top}%` }}>
            {p ? (
              <button onClick={() => onRemove(p.id)} aria-label={`Retirer ${p.name} de la place ${i + 1}`} className="relative flex w-20 flex-col items-center gap-0.5 md:w-24">
                <span className={cx('flex size-12 items-center justify-center rounded-full text-2xl md:size-14 md:text-3xl', i === 0 ? 'bg-accent' : 'bg-line')}>{p.emoji}</span>
                <span className="max-w-full truncate text-sm font-semibold md:text-base">{p.name}</span>
                <span className={cx('absolute -top-1 right-2 flex size-6 items-center justify-center rounded-full text-xs font-bold', i === 0 ? 'bg-ink text-bg' : 'bg-accent text-bg')}>{i + 1}</span>
              </button>
            ) : (
              <span className={cx('flex size-12 items-center justify-center rounded-full border-2 border-dashed text-sm text-dim md:size-14', i === seated.length ? 'border-accent text-accent' : 'border-line')}>
                {i + 1}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function Seating() {
  const { roster, go, newGame } = useStore();
  const [seated, setSeated] = useState<Player[]>([]);
  const left = roster.filter((p) => !seated.some((s) => s.id === p.id));
  const canLaunch = seated.length >= MIN_PLAYERS;

  const launch = () => {
    if (left.length > 0 && !confirm(`${left.map((p) => p.name).join(', ')} ${left.length > 1 ? 'ne jouent' : 'ne joue'} pas ?`)) return;
    newGame(seated);
  };

  return (
    <Screen>
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="eyebrow text-accent!">Avant de commencer</span>
          <h1 className="m-0 font-display text-3xl font-bold md:text-4xl">Qui est assis où ?</h1>
          <span className="text-base text-muted md:text-lg">
            {seated.length === 0
              ? 'Touche d’abord celui qui commence, puis ses voisins dans l’ordre, en faisant le tour de la table.'
              : left.length > 0
                ? `Et à côté de ${seated[seated.length - 1].name} ?`
                : 'Tout le monde est placé.'}
          </span>
        </div>
        <Btn variant="ghost" className="h-12 px-3" onClick={() => go('home')}>
          Retour
        </Btn>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 wide:grid wide:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] wide:items-center wide:gap-8">
        <Table seated={seated} total={roster.length} onRemove={(id) => setSeated(seated.filter((p) => p.id !== id))} />

        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
          {left.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {left.map((p) => (
                <button key={p.id} onClick={() => setSeated([...seated, p])} className="flex h-16 items-center gap-3 rounded-2xl border border-line bg-surface px-3 text-left active:scale-[0.98] md:h-20">
                  <span aria-hidden className="text-2xl md:text-3xl">
                    {p.emoji}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-lg font-semibold md:text-xl">{p.name}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="m-0 text-center text-lg text-muted">Touche un joueur autour de la table pour le retirer.</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Btn variant="ghost" className="h-11 px-3" disabled={seated.length === 0} onClick={() => setSeated(seated.slice(0, -1))}>
              ↶ Annuler le dernier
            </Btn>
            {seated.length === 0 && (
              <Btn variant="ghost" className="h-11 px-3" onClick={() => setSeated(roster)}>
                Garder l’ordre de la dernière fois
              </Btn>
            )}
            {seated.length > 0 && (
              <Btn variant="ghost" className="h-11 px-3" onClick={() => setSeated([])}>
                Tout recommencer
              </Btn>
            )}
          </div>
        </div>
      </div>

      <Btn className="h-20 shrink-0 text-2xl wide:mx-auto wide:w-[560px]" disabled={!canLaunch} onClick={launch}>
        {canLaunch ? `Lancer la partie · ${seated.length} joueurs` : `Place au moins ${MIN_PLAYERS} joueurs`}
      </Btn>
    </Screen>
  );
}
