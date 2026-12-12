import { useEffect, useState } from 'react';
import { setMuted } from './audio';
import { startFamilySync, type SyncStatus } from './familySync';
import { useStore } from './game/store';
import { useWakeLock } from './hooks';
import { HeadToHead, Winner } from './screens/Final';
import { Home } from './screens/Home';
import { Questions } from './screens/Questions';
import { Playing, RoundEnd, RoundIntro } from './screens/Round';
import { Seating } from './screens/Seating';
import { Setup } from './screens/Setup';
import { Elimination, Vote } from './screens/Vote';

export default function App() {
  const game = useStore((s) => s.game);
  const view = useStore((s) => s.view);
  const inGame = view === 'game' && game !== null;
  useWakeLock(game !== null && game.phase !== 'winner');
  const sound = useStore((s) => s.sound);
  useEffect(() => setMuted(!sound), [sound]);
  const [sync, setSync] = useState<SyncStatus>({ state: 'idle' });
  useEffect(() => startFamilySync(setSync), []);

  if (view === 'questions') return <Questions />;
  if (view === 'seating') return <Seating />;
  if (!inGame) return view === 'setup' ? <Setup /> : <Home sync={sync} />;
  switch (game.phase) {
    case 'roundIntro': return <RoundIntro game={game} />;
    case 'playing': return <Playing game={game} />;
    case 'roundEnd': return <RoundEnd game={game} />;
    case 'vote': return <Vote game={game} />;
    case 'elimination': return <Elimination game={game} />;
    case 'headToHead': return <HeadToHead game={game} />;
    case 'winner': return <Winner game={game} />;
  }
}
