import type { GameState } from '../game/engine';
import { NATION_COLORS, NATION_NAMES, type Nation } from '../game/types';

function fmt(n: number) {
  return Math.floor(n).toLocaleString();
}

export default function TopBar({
  state,
  onSpeedChange,
  onTogglePause,
}: {
  state: GameState;
  onSpeedChange: (s: number) => void;
  onTogglePause: () => void;
}) {
  const player = state.nations[state.playerNation];
  const ownedCount = Object.values(state.provinces).filter((p) => p.owner === state.playerNation).length;
  const totalProvinces = Object.keys(state.provinces).length;

  return (
    <div className="hud-panel border-b border-cyan-500/20 px-4 py-2 flex items-center justify-between gap-4 flex-wrap">
      <div className="flex items-center gap-2">
        <div
          className="w-3 h-3 rounded-full"
          style={{ background: NATION_COLORS[state.playerNation], boxShadow: `0 0 8px ${NATION_COLORS[state.playerNation]}` }}
        />
        <span className="font-display font-bold text-cyan-100 tracking-wider text-sm">
          {NATION_NAMES[state.playerNation]}
        </span>
        <span className="text-cyan-500/60 text-xs ml-1">
          {ownedCount}/{totalProvinces} provinces
        </span>
      </div>

      <div className="flex items-center gap-5 text-xs">
        <Stat label="MONEY" value={fmt(player.money)} color="#ffd35e" />
        <Stat label="ENERGY" value={fmt(player.energy)} color="#5ef2ff" />
        <Stat label="RESEARCH" value={fmt(player.researchPoints)} color="#a78bfa" />
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={onTogglePause}
          className={`px-2 py-1 border rounded text-xs tracking-widest ${
            state.running ? 'border-cyan-600/50 text-cyan-300' : 'border-amber-400/60 text-amber-300 bg-amber-400/10'
          }`}
        >
          {state.running ? 'PAUSE' : 'PAUSED'}
        </button>
        {[1, 2, 3].map((s) => (
          <button
            key={s}
            onClick={() => onSpeedChange(s)}
            className={`w-7 h-7 border rounded text-xs ${
              state.speed === s ? 'border-cyan-300 text-cyan-100 bg-cyan-400/10' : 'border-cyan-800/50 text-cyan-500/60'
            }`}
          >
            {s}x
          </button>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="flex flex-col items-end">
      <span className="text-[9px] tracking-[0.2em] text-cyan-500/50">{label}</span>
      <span className="font-display font-bold" style={{ color }}>
        {value}
      </span>
    </div>
  );
}
