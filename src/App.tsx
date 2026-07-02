import { useState } from 'react';
import MainMenu from './components/MainMenu';
import MapView from './components/MapView';
import TopBar from './components/TopBar';
import SidePanel from './components/SidePanel';
import { useGameEngine } from './game/useEngine';
import type { Difficulty } from './game/engine';
import type { Nation } from './game/types';

function GameScreen({ nation, difficulty, onRestart }: { nation: Nation; difficulty: Difficulty; onRestart: () => void }) {
  const { engine, state } = useGameEngine(nation, difficulty);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#05080a] overflow-hidden">
      <TopBar state={state} onSpeedChange={(s) => engine.setSpeed(s)} onTogglePause={() => engine.togglePause()} />
      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 relative">
          <MapView state={state} onSelect={(id) => engine.selectProvince(id)} playerNation={nation} />
        </div>
        <SidePanel engine={engine} state={state} playerNation={nation} />
      </div>

      {state.gameOver && (
        <div className="absolute inset-0 bg-black/85 flex items-center justify-center z-50">
          <div className="hud-panel hud-border-glow rounded-lg px-10 py-8 text-center max-w-md">
            <div className="font-display text-2xl font-black text-cyan-100 mb-3">
              {state.gameOver.winner === nation ? 'VICTORY' : state.gameOver.winner ? 'DEFEAT' : 'CAMPAIGN OVER'}
            </div>
            <div className="text-cyan-400/80 mb-6 text-sm">{state.gameOver.reason}</div>
            <button
              onClick={onRestart}
              className="px-6 py-2 rounded font-display font-bold tracking-widest text-black bg-cyan-300 hover:bg-cyan-200"
            >
              RETURN TO MENU
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState<{ nation: Nation; difficulty: Difficulty; key: number } | null>(null);

  if (!session) {
    return <MainMenu onStart={(nation, difficulty) => setSession({ nation, difficulty, key: Date.now() })} />;
  }

  return (
    <GameScreen
      key={session.key}
      nation={session.nation}
      difficulty={session.difficulty}
      onRestart={() => setSession(null)}
    />
  );
}
