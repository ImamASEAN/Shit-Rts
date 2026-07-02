import { useEffect, useRef, useSyncExternalStore } from 'react';
import { GameEngine, type Difficulty } from './engine';
import type { Nation } from './types';

export function useGameEngine(playerNation: Nation, difficulty: Difficulty) {
  const engineRef = useRef<GameEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new GameEngine(playerNation, difficulty);
  }
  const engine = engineRef.current;

  useEffect(() => {
    engine.start();
    return () => engine.stop();
  }, [engine]);

  const state = useSyncExternalStore(
    (cb) => engine.subscribe(cb),
    () => engine.state,
    () => engine.state
  );

  return { engine, state };
}
