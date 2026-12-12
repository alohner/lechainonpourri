import { currentRound } from '../game/logic';
import { useStore } from '../game/store';
import { Btn, Screen } from '../ui';

export function Home() {
  const { game, questions, go, quitGame, openQuestions } = useStore();
  const categories = new Set(questions.map((q) => q.category)).size;
  const perso = questions.filter((q) => q.forPlayers?.length).length;

  return (
    <Screen className="items-center justify-center text-center">
      <div className="flex w-full max-w-xl flex-col items-center gap-8">
        <div className="flex flex-col items-center gap-3">
          <span className="eyebrow text-accent!">Spécial Noël</span>
          <h1 className="m-0 font-display text-5xl font-bold md:text-7xl">Le Chaînon Pourri</h1>
          <p className="m-0 text-muted md:text-lg">
            <strong className="text-ink">{questions.length}</strong> questions, {categories} catégories
            {perso > 0 && <>, dont {perso} perso</>}
          </p>
        </div>

        <div className="flex w-full flex-col gap-3">
          {game && (
            <Btn className="h-16 text-xl md:h-20 md:text-2xl" onClick={() => go('game')}>
              Reprendre la partie · manche {currentRound(game).index + 1}
            </Btn>
          )}
          <Btn
            variant={game ? 'soft' : 'primary'}
            className="h-16 text-xl md:h-20 md:text-2xl"
            onClick={() => {
              if (game && !confirm('Abandonner la partie en cours ?')) return;
              if (game) quitGame();
              go('setup');
            }}
          >
            Nouvelle partie
          </Btn>
          <Btn variant="soft" className="h-14 text-lg md:h-16 md:text-xl" onClick={() => openQuestions()}>
            Gérer les questions
          </Btn>
        </div>
      </div>
    </Screen>
  );
}
