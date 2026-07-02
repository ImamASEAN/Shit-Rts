import { useMemo } from 'react';
import type { GameState } from '../game/engine';
import { getCountryOutline, SVG_VIEWBOX } from '../game/provinceData';
import { NATION_COLORS, type Nation, type Province } from '../game/types';

function pointsToPath(points: [number, number][]): string {
  if (points.length === 0) return '';
  return `M ${points.map((p) => `${p[0]},${p[1]}`).join(' L ')} Z`;
}

function terrainIcon(p: Province) {
  const [cx, cy] = p.center;
  if (p.terrain === 'mountain') {
    return (
      <g opacity={0.75} stroke="#8fb8c2" strokeWidth={1} fill="none">
        <path d={`M ${cx - 10} ${cy + 6} L ${cx - 3} ${cy - 7} L ${cx + 2} ${cy - 1} L ${cx + 6} ${cy - 8} L ${cx + 12} ${cy + 6} Z`} />
      </g>
    );
  }
  if (p.terrain === 'lake') {
    return (
      <g opacity={0.85}>
        <ellipse cx={cx} cy={cy + 4} rx={12} ry={5} fill="#1c6fa8" stroke="#7fd7ff" strokeWidth={0.6} />
      </g>
    );
  }
  if (p.terrain === 'coast') {
    return (
      <g opacity={0.7} stroke="#7fd7ff" strokeWidth={1} fill="none">
        <path d={`M ${cx - 12} ${cy + 8} Q ${cx - 6} ${cy + 4} ${cx} ${cy + 8} Q ${cx + 6} ${cy + 12} ${cx + 12} ${cy + 8}`} />
      </g>
    );
  }
  return null;
}

export default function MapView({
  state,
  onSelect,
  playerNation,
}: {
  state: GameState;
  onSelect: (id: string) => void;
  playerNation: Nation;
}) {
  const outlines = useMemo(
    () => ({
      ALB: getCountryOutline('ALB'),
      KOS: getCountryOutline('KOS'),
      MKD: getCountryOutline('MKD'),
    }),
    []
  );

  const provinces = Object.values(state.provinces);
  const selected = state.selectedProvinceId ? state.provinces[state.selectedProvinceId] : null;

  return (
    <svg
      viewBox={`0 0 ${SVG_VIEWBOX.width} ${SVG_VIEWBOX.height}`}
      className="w-full h-full select-none"
      style={{ background: 'radial-gradient(ellipse at 50% 40%, #061319 0%, #04080a 70%)' }}
    >
      <defs>
        <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#0c3a42" strokeWidth="0.5" opacity="0.35" />
        </pattern>
        <filter id="glow">
          <feGaussianBlur stdDeviation="2.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect x={0} y={0} width={SVG_VIEWBOX.width} height={SVG_VIEWBOX.height} fill="url(#grid)" />

      {/* country outlines - real geography */}
      {(Object.keys(outlines) as Nation[]).map((n) => (
        <path
          key={n}
          d={pointsToPath(outlines[n])}
          fill="none"
          stroke={NATION_COLORS[n]}
          strokeOpacity={0.35}
          strokeWidth={2}
          strokeDasharray="1 0"
          filter="url(#glow)"
        />
      ))}

      {/* provinces */}
      {provinces.map((p) => {
        const isSelected = p.id === state.selectedProvinceId;
        const isFlashing = p.lastCombatFlashUntil && state.time < p.lastCombatFlashUntil;
        const color = NATION_COLORS[p.owner];
        return (
          <g key={p.id} onClick={() => onSelect(p.id)} className="cursor-pointer">
            <path
              d={pointsToPath(p.points)}
              fill={color}
              fillOpacity={isFlashing ? 0.5 : isSelected ? 0.38 : 0.18}
              stroke={isSelected ? '#e8feff' : color}
              strokeWidth={isSelected ? 2 : 1}
              strokeOpacity={0.85}
              className={isFlashing ? 'flash-combat' : ''}
            />
            {terrainIcon(p)}
            {p.radarScanUntil && p.radarScanUntil > state.time && (
              <circle cx={p.center[0]} cy={p.center[1]} r={4} fill="none" stroke="#5ef2ff" strokeWidth={1} className="pulse-ring" />
            )}
            <circle cx={p.center[0]} cy={p.center[1]} r={p.isCapital ? 5 : 3.2} fill={color} stroke="#000" strokeWidth={0.6} />
            <text
              x={p.center[0]}
              y={p.center[1] - (p.isCapital ? 9 : 7)}
              textAnchor="middle"
              fontSize={p.isCapital ? 11 : 9}
              fill="#dffbff"
              fontFamily="Share Tech Mono, monospace"
              style={{ pointerEvents: 'none' }}
            >
              {p.name}
            </text>
          </g>
        );
      })}

      {/* ground movements */}
      {state.groundMovements.map((m) => {
        const from = state.provinces[m.from];
        const to = state.provinces[m.to];
        if (!from || !to) return null;
        const x = from.center[0] + (to.center[0] - from.center[0]) * m.progress;
        const y = from.center[1] + (to.center[1] - from.center[1]) * m.progress;
        return (
          <g key={m.id}>
            <line
              x1={from.center[0]}
              y1={from.center[1]}
              x2={to.center[0]}
              y2={to.center[1]}
              stroke={m.isAttack ? '#ff5566' : NATION_COLORS[m.owner]}
              strokeOpacity={0.35}
              strokeDasharray="3 3"
            />
            <rect
              x={x - 3.5}
              y={y - 3.5}
              width={7}
              height={7}
              fill={NATION_COLORS[m.owner]}
              stroke={m.isAttack ? '#ff2222' : '#fff'}
              strokeWidth={1}
              transform={`rotate(45 ${x} ${y})`}
            />
          </g>
        );
      })}

      {/* air missions */}
      {state.airMissions.map((mission) => {
        const from = state.provinces[mission.from];
        const to = state.provinces[mission.to];
        if (!from || !to) return null;
        const x = from.center[0] + (to.center[0] - from.center[0]) * mission.progress;
        const y = from.center[1] + (to.center[1] - from.center[1]) * mission.progress - 18 * Math.sin(Math.PI * mission.progress);
        const angle = (Math.atan2(to.center[1] - from.center[1], to.center[0] - from.center[0]) * 180) / Math.PI;
        return (
          <g key={mission.id}>
            <line x1={from.center[0]} y1={from.center[1]} x2={to.center[0]} y2={to.center[1]} stroke="#ffd35e" strokeOpacity={0.25} strokeDasharray="2 4" />
            <g transform={`translate(${x} ${y}) rotate(${angle})`}>
              <path d="M -6 0 L 6 0 M 0 -4 L 0 4" stroke={NATION_COLORS[mission.owner]} strokeWidth={2} filter="url(#glow)" />
            </g>
          </g>
        );
      })}

      {/* combat events flash */}
      {state.combatEvents.map((e) => {
        const age = state.time - e.timestamp;
        const r = 8 + (age / 4000) * 40;
        const opacity = Math.max(0, 1 - age / 4000);
        return (
          <circle
            key={e.id}
            cx={e.x}
            cy={e.y}
            r={r}
            fill="none"
            stroke={e.result === 'attacker_win' ? '#ff4d4d' : '#5ef2ff'}
            strokeWidth={2}
            opacity={opacity}
          />
        );
      })}

      {selected && (
        <circle cx={selected.center[0]} cy={selected.center[1]} r={9} fill="none" stroke="#fff" strokeWidth={1.4} opacity={0.8} />
      )}
    </svg>
  );
}
