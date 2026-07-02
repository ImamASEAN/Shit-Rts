import { useState } from 'react';
import type { GameEngine, GameState } from '../game/engine';
import {
  AIRCRAFT_STATS,
  BUILDING_STATS,
  NATION_COLORS,
  NATION_NAMES,
  TECH_TREE,
  UNIT_STATS,
  type AircraftType,
  type BuildingType,
  type Nation,
  type UnitType,
} from '../game/types';

type Tab = 'overview' | 'military' | 'air' | 'research';

export default function SidePanel({ engine, state, playerNation }: { engine: GameEngine; state: GameState; playerNation: Nation }) {
  const [tab, setTab] = useState<Tab>('overview');
  const selected = state.selectedProvinceId ? state.provinces[state.selectedProvinceId] : null;
  const isOwn = selected?.owner === playerNation;

  return (
    <div className="hud-panel h-full flex flex-col w-[340px] border-l border-cyan-500/20 overflow-hidden">
      <div className="flex border-b border-cyan-500/20 text-[10px] tracking-widest">
        {(['overview', 'military', 'air', 'research'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-2 uppercase ${tab === t ? 'text-cyan-100 bg-cyan-400/10 border-b-2 border-cyan-300' : 'text-cyan-600/60'}`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-3 text-xs">
        {!selected && <div className="text-cyan-500/50 text-center mt-10">Select a province on the tactical map.</div>}

        {selected && tab === 'overview' && <Overview engine={engine} state={state} playerNation={playerNation} provinceId={selected.id} />}
        {selected && tab === 'military' && (
          <MilitaryTab engine={engine} state={state} playerNation={playerNation} provinceId={selected.id} isOwn={!!isOwn} />
        )}
        {selected && tab === 'air' && (
          <AirTab engine={engine} state={state} playerNation={playerNation} provinceId={selected.id} isOwn={!!isOwn} />
        )}
        {tab === 'research' && <ResearchTab engine={engine} state={state} playerNation={playerNation} />}
      </div>

      <div className="border-t border-cyan-500/20 max-h-32 overflow-y-auto p-2">
        <div className="text-[9px] tracking-widest text-cyan-500/50 mb-1">COMMAND LOG</div>
        {state.log.slice(0, 12).map((l, i) => (
          <div key={i} className="text-[10px] text-cyan-300/70 leading-tight py-0.5 border-b border-cyan-900/30">
            {l}
          </div>
        ))}
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <div className="text-[10px] tracking-[0.25em] text-cyan-400/70 mb-2 mt-4 first:mt-0">{children}</div>;
}

function Overview({
  engine,
  state,
  playerNation,
  provinceId,
}: {
  engine: GameEngine;
  state: GameState;
  playerNation: Nation;
  provinceId: string;
}) {
  const p = state.provinces[provinceId];
  const isOwn = p.owner === playerNation;
  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <div className="font-display font-bold text-cyan-100 text-base">{p.name}</div>
          <div className="text-cyan-500/60">{p.isCapital ? 'CAPITAL' : 'PROVINCE'} · {p.terrain.toUpperCase()}</div>
        </div>
        <div
          className="px-2 py-1 rounded text-[10px] font-bold"
          style={{ background: NATION_COLORS[p.owner] + '30', color: NATION_COLORS[p.owner], border: `1px solid ${NATION_COLORS[p.owner]}` }}
        >
          {NATION_NAMES[p.owner]}
        </div>
      </div>

      <SectionTitle>STATUS</SectionTitle>
      <Row label="Population" value={`${Math.round(p.population)} / ${p.populationCap}`} />
      <Row label="Strategic value" value={`${p.strategicValue}/10`} />
      <Row label="Defense level" value={`${p.defenseLevel}/100`} />
      <Row label="Air defense" value={`${p.airDefenseRating}/100`} />
      <Row label="Coastal" value={p.isCoastal ? 'Yes' : 'No'} />

      <SectionTitle>GARRISON</SectionTitle>
      {p.units.length === 0 && <div className="text-cyan-600/50">No ground forces stationed.</div>}
      {p.units.map((u) => (
        <Row key={u.type} label={u.type} value={`x${u.count}`} />
      ))}

      <SectionTitle>AIR WING</SectionTitle>
      {p.aircraft.length === 0 && <div className="text-cyan-600/50">No aircraft stationed.</div>}
      {p.aircraft.map((a) => (
        <Row key={a.type} label={a.type} value={`x${a.count}`} />
      ))}

      <SectionTitle>BUILDINGS</SectionTitle>
      {Object.keys(p.buildings).length === 0 && <div className="text-cyan-600/50">No infrastructure built.</div>}
      {Object.entries(p.buildings).map(([b, lvl]) => (
        <Row key={b} label={b.replace('_', ' ')} value={`Lv.${lvl}`} />
      ))}

      {isOwn && (
        <>
          <SectionTitle>CONSTRUCT BUILDING</SectionTitle>
          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(BUILDING_STATS) as BuildingType[]).map((b) => {
              const stats = BUILDING_STATS[b];
              const lvl = p.buildings[b] ?? 0;
              const cost = Math.round(stats.cost * (1 + lvl * 0.5));
              const maxed = lvl >= stats.maxLevel;
              return (
                <button
                  key={b}
                  disabled={maxed}
                  onClick={() => engine.queueBuilding(p.id, b)}
                  className="border border-cyan-800/50 rounded px-1.5 py-1.5 text-left hover:border-cyan-400/60 disabled:opacity-30"
                >
                  <div className="text-cyan-200 text-[10px] font-bold">{b.replace('_', ' ')}</div>
                  <div className="text-cyan-500/60 text-[9px]">{maxed ? 'MAX' : `$${cost}`}</div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {p.productionQueue.length > 0 && (
        <>
          <SectionTitle>PRODUCTION QUEUE</SectionTitle>
          {p.productionQueue.map((item) => {
            const elapsed = state.time - item.startedAt;
            const pct = Math.min(100, Math.round((elapsed / item.durationMs) * 100));
            return (
              <div key={item.id} className="mb-1.5">
                <div className="flex justify-between text-[10px] text-cyan-300">
                  <span>
                    {item.kind}: {item.type}
                  </span>
                  <span>{pct}%</span>
                </div>
                <div className="h-1 bg-cyan-950 rounded overflow-hidden">
                  <div className="h-full bg-cyan-400" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-0.5">
      <span className="text-cyan-500/60 capitalize">{label}</span>
      <span className="text-cyan-100">{value}</span>
    </div>
  );
}

function MilitaryTab({
  engine,
  state,
  playerNation,
  provinceId,
  isOwn,
}: {
  engine: GameEngine;
  state: GameState;
  playerNation: Nation;
  provinceId: string;
  isOwn: boolean;
}) {
  const p = state.provinces[provinceId];
  const [selectedUnits, setSelectedUnits] = useState<Record<UnitType, number>>({ infantry: 0, tank: 0, artillery: 0 });
  const [target, setTarget] = useState<string>('');

  if (!isOwn) {
    return (
      <div>
        <SectionTitle>ENEMY GARRISON</SectionTitle>
        {p.units.map((u) => (
          <Row key={u.type} label={u.type} value={`x${u.count}`} />
        ))}
        <div className="text-cyan-600/50 mt-3">You can only issue orders from your own provinces. Select a neighboring friendly province to attack this one.</div>
      </div>
    );
  }

  const neighbors = p.neighbors.map((id) => state.provinces[id]).filter(Boolean);

  return (
    <div>
      <SectionTitle>PRODUCE UNITS</SectionTitle>
      <div className="grid grid-cols-1 gap-1.5">
        {(Object.keys(UNIT_STATS) as UnitType[]).map((t) => {
          const s = UNIT_STATS[t];
          return (
            <button
              key={t}
              onClick={() => engine.queueUnit(p.id, t)}
              className="flex justify-between items-center border border-cyan-800/50 rounded px-2 py-1.5 hover:border-cyan-400/60"
            >
              <span className="capitalize text-cyan-200 font-bold">{t}</span>
              <span className="text-cyan-500/60 text-[10px]">
                ${s.cost} · ATK {s.attack} · DEF {s.defense}
              </span>
            </button>
          );
        })}
      </div>

      <SectionTitle>DEPLOY / ATTACK</SectionTitle>
      <div className="space-y-1 mb-2">
        {p.units.map((u) => (
          <div key={u.type} className="flex items-center justify-between">
            <span className="capitalize text-cyan-300">
              {u.type} <span className="text-cyan-600/60">({u.count} avail.)</span>
            </span>
            <input
              type="number"
              min={0}
              max={u.count}
              value={selectedUnits[u.type]}
              onChange={(e) =>
                setSelectedUnits((s) => ({ ...s, [u.type]: Math.max(0, Math.min(u.count, Number(e.target.value) || 0)) }))
              }
              className="w-16 bg-black/40 border border-cyan-800/50 rounded px-1 text-right text-cyan-100"
            />
          </div>
        ))}
      </div>

      <select
        value={target}
        onChange={(e) => setTarget(e.target.value)}
        className="w-full bg-black/40 border border-cyan-800/50 rounded px-2 py-1.5 mb-2 text-cyan-100"
      >
        <option value="">Select target province…</option>
        {neighbors.map((n) => (
          <option key={n.id} value={n.id}>
            {n.name} ({n.owner === playerNation ? 'friendly — reinforce' : `${NATION_NAMES[n.owner]} — attack`})
          </option>
        ))}
      </select>

      <button
        disabled={!target || Object.values(selectedUnits).every((v) => v === 0)}
        onClick={() => {
          const units = (Object.entries(selectedUnits) as [UnitType, number][]).filter(([, c]) => c > 0).map(([type, count]) => ({ type, count }));
          if (engine.sendGroundForces(p.id, target, units)) {
            setSelectedUnits({ infantry: 0, tank: 0, artillery: 0 });
          }
        }}
        className="w-full py-2 rounded font-display font-bold tracking-widest text-black bg-cyan-300 hover:bg-cyan-200 disabled:opacity-30 disabled:hover:bg-cyan-300"
      >
        MOVE OUT
      </button>
    </div>
  );
}

function AirTab({
  engine,
  state,
  playerNation,
  provinceId,
  isOwn,
}: {
  engine: GameEngine;
  state: GameState;
  playerNation: Nation;
  provinceId: string;
  isOwn: boolean;
}) {
  const p = state.provinces[provinceId];
  const [count, setCount] = useState(1);
  const [type, setType] = useState<AircraftType>('fighter');
  const [target, setTarget] = useState('');
  const [kind, setKind] = useState<'air_superiority' | 'bombing' | 'recon'>('air_superiority');

  if (!isOwn) {
    return <div className="text-cyan-600/50">Aircraft can only be launched from your own airbases.</div>;
  }

  if (!p.buildings.air_base) {
    return (
      <div>
        <div className="text-cyan-600/50 mb-3">This province has no Air Base. Build one from the Overview tab to enable aircraft production.</div>
      </div>
    );
  }

  const allProvinces = Object.values(state.provinces);
  const availableStack = p.aircraft.find((a) => a.type === type);

  return (
    <div>
      <SectionTitle>PRODUCE AIRCRAFT</SectionTitle>
      <div className="grid grid-cols-1 gap-1.5 mb-2">
        {(Object.keys(AIRCRAFT_STATS) as AircraftType[]).map((t) => {
          const s = AIRCRAFT_STATS[t];
          return (
            <button
              key={t}
              onClick={() => engine.queueAircraft(p.id, t)}
              className="flex justify-between items-center border border-cyan-800/50 rounded px-2 py-1.5 hover:border-cyan-400/60"
            >
              <span className="capitalize text-cyan-200 font-bold">{t}</span>
              <span className="text-cyan-500/60 text-[10px]">
                ${s.cost} · ATK {s.attack} · HP {s.health}
              </span>
            </button>
          );
        })}
      </div>

      <SectionTitle>LAUNCH MISSION</SectionTitle>
      <select value={type} onChange={(e) => setType(e.target.value as AircraftType)} className="w-full bg-black/40 border border-cyan-800/50 rounded px-2 py-1.5 mb-2 text-cyan-100">
        {p.aircraft.map((a) => (
          <option key={a.type} value={a.type}>
            {a.type} ({a.count} available)
          </option>
        ))}
      </select>

      <select value={kind} onChange={(e) => setKind(e.target.value as any)} className="w-full bg-black/40 border border-cyan-800/50 rounded px-2 py-1.5 mb-2 text-cyan-100">
        <option value="air_superiority">Air Superiority</option>
        <option value="bombing">Bombing Run</option>
        <option value="recon">Reconnaissance</option>
      </select>

      <select value={target} onChange={(e) => setTarget(e.target.value)} className="w-full bg-black/40 border border-cyan-800/50 rounded px-2 py-1.5 mb-2 text-cyan-100">
        <option value="">Select target province…</option>
        {allProvinces
          .filter((tp) => tp.id !== p.id)
          .map((tp) => (
            <option key={tp.id} value={tp.id}>
              {tp.name} ({NATION_NAMES[tp.owner]}) — AirDef {tp.airDefenseRating}
            </option>
          ))}
      </select>

      <input
        type="number"
        min={1}
        max={availableStack?.count ?? 1}
        value={count}
        onChange={(e) => setCount(Math.max(1, Math.min(availableStack?.count ?? 1, Number(e.target.value) || 1)))}
        className="w-full bg-black/40 border border-cyan-800/50 rounded px-2 py-1.5 mb-2 text-cyan-100"
      />

      <button
        disabled={!target || !availableStack || availableStack.count < count}
        onClick={() => engine.sendAirMission(p.id, target, type, count, kind)}
        className="w-full py-2 rounded font-display font-bold tracking-widest text-black bg-amber-300 hover:bg-amber-200 disabled:opacity-30"
      >
        LAUNCH
      </button>
    </div>
  );
}

function ResearchTab({ engine, state, playerNation }: { engine: GameEngine; state: GameState; playerNation: Nation }) {
  const ns = state.nations[playerNation];
  const branches: Record<string, typeof TECH_TREE> = { military: [], air: [], defense: [] };
  for (const t of TECH_TREE) branches[t.branch].push(t);

  return (
    <div>
      <div className="text-cyan-400/70 mb-3">
        Research points: <span className="text-cyan-100 font-bold">{Math.floor(ns.researchPoints)}</span>
      </div>
      {Object.entries(branches).map(([branch, techs]) => (
        <div key={branch}>
          <SectionTitle>{branch.toUpperCase()}</SectionTitle>
          <div className="space-y-1.5">
            {techs.map((t) => {
              const done = ns.techs.has(t.id);
              const lockedByReq = t.requires ? !ns.techs.has(t.requires) : false;
              return (
                <button
                  key={t.id}
                  disabled={done || lockedByReq || ns.researchPoints < t.cost}
                  onClick={() => engine.researchTech(playerNation, t.id)}
                  className={`w-full text-left border rounded px-2 py-1.5 ${
                    done ? 'border-green-500/50 bg-green-500/10' : 'border-cyan-800/50 hover:border-cyan-400/60'
                  } disabled:opacity-40`}
                >
                  <div className="flex justify-between">
                    <span className="text-cyan-100 font-bold">{t.name}</span>
                    <span className="text-cyan-500/60">{done ? 'DONE' : `${t.cost} RP`}</span>
                  </div>
                  <div className="text-cyan-500/60 text-[10px]">{t.effectDesc}</div>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
