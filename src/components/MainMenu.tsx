import { useState } from 'react';
import { NATION_COLORS, NATION_NAMES, type Nation } from '../game/types';
import type { Difficulty } from '../game/engine';

const NATIONS: Nation[] = ['ALB', 'KOS', 'MKD'];
const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];

export default function MainMenu({ onStart }: { onStart: (nation: Nation, difficulty: Difficulty) => void }) {
  const [nation, setNation] = useState<Nation>('ALB');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden bg-[#05080a]">
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(rgba(45,220,255,0.15) 1px, transparent 1px), linear-gradient(90deg, rgba(45,220,255,0.15) 1px, transparent 1px)',
          backgroundSize: '42px 42px',
        }}
      />
      <div className="absolute inset-0 pointer-events-none">
        <div className="scanline absolute left-0 right-0 h-24 bg-gradient-to-b from-transparent via-cyan-400/10 to-transparent" />
      </div>

      <div className="relative z-10 hud-panel hud-border-glow rounded-lg px-10 py-8 w-[560px] max-w-[92vw]">
        <div className="text-center mb-6">
          <div className="text-cyan-400/70 text-xs tracking-[0.4em] mb-2">BALKAN FRONTIER COMMAND</div>
          <h1 className="font-display text-3xl md:text-4xl font-black text-cyan-200 tracking-wide">
            BALKAN FRONTIER
          </h1>
          <div className="text-cyan-500/60 text-xs mt-2 tracking-widest">REAL-TIME STRATEGIC WARFARE // ALT-HISTORY 20XX</div>
        </div>

        <div className="mb-6">
          <div className="text-xs tracking-[0.3em] text-cyan-400/70 mb-3">SELECT COMMAND NATION</div>
          <div className="grid grid-cols-3 gap-3">
            {NATIONS.map((n) => (
              <button
                key={n}
                onClick={() => setNation(n)}
                className={`rounded border px-3 py-4 transition-all text-sm ${
                  nation === n
                    ? 'border-cyan-300 bg-cyan-400/10 hud-border-glow'
                    : 'border-cyan-900/60 bg-black/30 hover:border-cyan-600/60'
                }`}
              >
                <div
                  className="w-4 h-4 rounded-full mx-auto mb-2 border border-white/30"
                  style={{ background: NATION_COLORS[n], boxShadow: `0 0 10px ${NATION_COLORS[n]}` }}
                />
                <div className="font-display font-bold text-cyan-100">{NATION_NAMES[n]}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="mb-8">
          <div className="text-xs tracking-[0.3em] text-cyan-400/70 mb-3">AI DIFFICULTY</div>
          <div className="grid grid-cols-3 gap-3">
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                onClick={() => setDifficulty(d)}
                className={`rounded border px-3 py-2 uppercase text-xs tracking-widest transition-all ${
                  difficulty === d
                    ? 'border-amber-300 bg-amber-400/10 text-amber-200'
                    : 'border-cyan-900/60 bg-black/30 text-cyan-300/70 hover:border-cyan-600/60'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => onStart(nation, difficulty)}
          className="w-full py-3 rounded font-display font-bold tracking-[0.2em] text-black bg-cyan-300 hover:bg-cyan-200 transition-colors hud-border-glow"
        >
          BEGIN CAMPAIGN
        </button>

        <div className="text-center text-[10px] text-cyan-600/50 mt-4 tracking-widest">
          THE OTHER TWO NATIONS ARE AI-CONTROLLED — MAP GEOMETRY DERIVED FROM REAL WORLD BOUNDARIES
        </div>
      </div>
    </div>
  );
}
