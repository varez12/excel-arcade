import { Suspense, useState } from 'react';
import Home from './components/Home';
import { GAMES } from './games/registry';

export default function App() {
  const [gameId, setGameId] = useState(null);
  const game = GAMES.find((g) => g.id === gameId);
  if (!game) return <Home onPick={setGameId} />;
  const C = game.component;
  return (
    <Suspense fallback={<div className="loading">Memuat game…</div>}>
      <C key={game.id} meta={game} onExit={() => setGameId(null)} />
    </Suspense>
  );
}
