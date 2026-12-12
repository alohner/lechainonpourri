import { currentRound, MIN_PLAYERS } from '../game/logic';
import { useStore } from '../game/store';
import type { SyncStatus } from '../familySync';
import { Btn, Screen } from '../ui';
import { PublishPanel } from './PublishPanel';

const when = (iso?: string) => {
  const d = iso ? new Date(iso) : null;
  return d && !isNaN(+d) ? d.toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : null;
};

function syncLine(s: SyncStatus): string | null {
  if (import.meta.env.DEV) {
    return s.state === 'ok' || s.state === 'none'
      ? 'Tout ce que tu modifies ici est enregistré sur le Mac (famille/famille.json).'
      : null;
  }
  const v = when(s.version);
  switch (s.state) {
    case 'ok': return v ? `Joueurs et questions préparés sur le Mac, version du ${v}.` : null;
    case 'offline': return v ? `Hors ligne : version du ${v}.` : 'Hors ligne.';
    case 'nokey': return 'Pour recevoir les joueurs et questions préparés sur le Mac, ouvre une fois le lien (ou scanne le QR code) affiché sur le Mac.';
    case 'badkey': return 'La clé de cet appareil ne correspond pas : rouvre le lien affiché sur le Mac.';
    default: return null;
  }
}

export function Home({ sync }: { sync: SyncStatus }) {
  const { game, questions, roster, go, quitGame, openQuestions } = useStore();
  const categories = new Set(questions.map((q) => q.category)).size;
  const perso = questions.filter((q) => q.forPlayers?.length).length;
  const ready = roster.length >= MIN_PLAYERS;
  const line = syncLine(sync);

  const fresh = (start: () => void) => () => {
    if (game && !confirm('Abandonner la partie en cours ?')) return;
    if (game) quitGame();
    start();
  };

  return (
    <Screen className="items-center overflow-y-auto text-center">
      <div className="my-auto flex w-full flex-col items-center gap-8 wide:flex-row wide:items-center wide:justify-center wide:gap-12">
      <div className="flex w-full max-w-xl flex-col items-center gap-8">
        <div className="flex flex-col items-center gap-3">
          <span className="eyebrow text-accent!">Spécial Noël</span>
          <h1 className="m-0 font-display text-5xl font-bold md:text-7xl">Le Chaînon Pourri</h1>
          <p className="m-0 text-muted md:text-lg">
            <strong className="text-ink">{questions.length}</strong> questions, {categories} catégories
            {perso > 0 && <>, dont {perso} perso</>}
          </p>
        </div>

        {ready && (
          <div className="flex flex-col items-center gap-2">
            <div aria-hidden className="flex flex-wrap justify-center gap-1 text-3xl md:text-4xl">
              {roster.map((p) => (
                <span key={p.id}>{p.emoji}</span>
              ))}
            </div>
            <span className="text-sm text-muted md:text-base">{roster.map((p) => p.name).join(', ')}</span>
          </div>
        )}

        <div className="flex w-full flex-col gap-3">
          {game && (
            <Btn className="h-16 text-xl md:h-20 md:text-2xl" onClick={() => go('game')}>
              Reprendre la partie · manche {currentRound(game).index + 1}
            </Btn>
          )}
          {ready ? (
            <>
              <Btn variant={game ? 'soft' : 'primary'} className="h-16 text-xl md:h-20 md:text-2xl" onClick={fresh(() => go('seating'))}>
                {game ? 'Nouvelle partie' : 'Lancer la partie'} · {roster.length} joueurs
              </Btn>
              <Btn variant="soft" className="h-14 text-lg md:h-16 md:text-xl" onClick={fresh(() => go('setup'))}>
                Joueurs et réglages
              </Btn>
            </>
          ) : (
            <Btn variant={game ? 'soft' : 'primary'} className="h-16 text-xl md:h-20 md:text-2xl" onClick={fresh(() => go('setup'))}>
              Nouvelle partie
            </Btn>
          )}
          <Btn variant="soft" className="h-14 text-lg md:h-16 md:text-xl" onClick={() => openQuestions()}>
            Gérer les questions
          </Btn>
        </div>

        {line && <p className="m-0 max-w-lg text-sm text-muted md:text-base">{line}</p>}
      </div>
      {import.meta.env.DEV && (
        <div className="w-full max-w-xl wide:w-[420px]">
          <PublishPanel />
        </div>
      )}
      </div>
    </Screen>
  );
}
