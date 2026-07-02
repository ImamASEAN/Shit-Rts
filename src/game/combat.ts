import { AIRCRAFT_STATS, UNIT_STATS, type AircraftStack, type Province, type UnitStack } from './types';

export function groundStrength(units: UnitStack[], techBonus: (t: string) => number, mode: 'attack' | 'defense'): number {
  let total = 0;
  for (const u of units) {
    const s = UNIT_STATS[u.type];
    const base = mode === 'attack' ? s.attack : s.defense;
    const bonus = techBonus(u.type);
    total += base * (1 + bonus) * u.count;
  }
  return total;
}

export function terrainDefenseMultiplier(terrain: Province['terrain']): number {
  switch (terrain) {
    case 'mountain':
      return 1.5;
    case 'coast':
      return 1.1;
    case 'lake':
      return 1.15;
    default:
      return 1.0;
  }
}

export function terrainSpeedMultiplier(terrain: Province['terrain']): number {
  switch (terrain) {
    case 'mountain':
      return 0.65;
    case 'plain':
      return 1.25;
    default:
      return 1.0;
  }
}

export function resolveGroundBattle(
  attackerUnits: UnitStack[],
  defenderUnits: UnitStack[],
  defenderProvince: Province,
  attackerTechBonus: (t: string) => number,
  defenderTechBonus: (t: string) => number
): { attackerWins: boolean; attackerLosses: UnitStack[]; defenderLosses: UnitStack[]; atkPower: number; defPower: number } {
  const atkPower = groundStrength(attackerUnits, attackerTechBonus, 'attack');
  let defPower = groundStrength(defenderUnits, defenderTechBonus, 'defense');
  defPower *= terrainDefenseMultiplier(defenderProvince.terrain);
  defPower *= 1 + defenderProvince.defenseLevel / 100;

  const atkWins = atkPower > defPower;
  const ratio = Math.min(atkPower, defPower) / Math.max(atkPower, defPower, 1);
  // Loser loses more, winner loses proportional to how close the fight was
  const winnerLossFrac = 0.15 * ratio;
  const loserLossFrac = 0.55 + 0.35 * ratio;

  const attackerLosses = attackerUnits.map((u) => ({
    type: u.type,
    count: Math.min(u.count, Math.round(u.count * (atkWins ? winnerLossFrac : loserLossFrac))),
  }));
  const defenderLosses = defenderUnits.map((u) => ({
    type: u.type,
    count: Math.min(u.count, Math.round(u.count * (atkWins ? loserLossFrac : winnerLossFrac))),
  }));

  return { attackerWins: atkWins, attackerLosses, defenderLosses, atkPower, defPower };
}

export function airStrength(aircraft: AircraftStack[], techBonus: (t: string) => number): number {
  let total = 0;
  for (const a of aircraft) {
    const s = AIRCRAFT_STATS[a.type];
    total += s.attack * (1 + techBonus(a.type)) * a.count;
  }
  return total;
}

export function resolveAirMission(
  attackerAircraft: AircraftStack[],
  targetProvince: Province,
  attackerTechBonus: (t: string) => number
): { success: boolean; power: number; defense: number; aircraftLostFrac: number } {
  const power = airStrength(attackerAircraft, attackerTechBonus);
  const defense = targetProvince.airDefenseRating * 1.2;
  const success = power > defense;
  const aircraftLostFrac = success ? Math.min(0.3, defense / (power + 1)) : Math.min(0.7, 0.3 + defense / (power + 1));
  return { success, power, defense, aircraftLostFrac };
}
