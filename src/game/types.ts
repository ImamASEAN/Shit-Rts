export type Nation = 'ALB' | 'KOS' | 'MKD';

export const NATION_NAMES: Record<Nation, string> = {
  ALB: 'Albania',
  KOS: 'Kosovo',
  MKD: 'North Macedonia',
};

export const NATION_COLORS: Record<Nation, string> = {
  ALB: '#ff2d55', // red (Albanian flag)
  KOS: '#2d7dff', // blue (Kosovo flag)
  MKD: '#ffb02d', // amber/red-gold (Macedonian sun)
};

export type Terrain = 'mountain' | 'plain' | 'coast' | 'lake';

export type UnitType = 'infantry' | 'tank' | 'artillery';
export type AircraftType = 'fighter' | 'bomber' | 'recon';
export type BuildingType =
  | 'factory'
  | 'research_center'
  | 'military_base'
  | 'radar_station'
  | 'air_base'
  | 'anti_air'
  | 'missile_defense';

export interface UnitStack {
  type: UnitType;
  count: number;
}

export interface AircraftStack {
  type: AircraftType;
  count: number;
}

export interface ActiveMission {
  id: string;
  from: string; // province id
  to: string; // province id
  aircraft: AircraftStack;
  kind: 'air_superiority' | 'bombing' | 'recon';
  owner: Nation;
  progress: number; // 0..1
  durationMs: number;
  startedAt: number;
}

export interface GroundMovement {
  id: string;
  from: string;
  to: string;
  owner: Nation;
  units: UnitStack[];
  progress: number;
  durationMs: number;
  startedAt: number;
  isAttack: boolean;
}

export interface Province {
  id: string;
  name: string;
  nationHome: Nation; // the nation this province naturally belongs to (for map coloring reference)
  owner: Nation;
  terrain: Terrain;
  isCapital: boolean;
  isCoastal: boolean;
  population: number;
  populationCap: number;
  basePop: number;
  strategicValue: number; // 1-10
  defenseLevel: number; // 0-100 (fortification)
  airDefenseRating: number; // 0-100
  buildings: Partial<Record<BuildingType, number>>;
  units: UnitStack[];
  aircraft: AircraftStack[];
  points: [number, number][]; // svg polygon
  center: [number, number];
  neighbors: string[];
  radarScanUntil?: number;
  lastCombatFlashUntil?: number;
  visibleTo: Partial<Record<Nation, boolean>>;
  productionQueue: ProductionItem[];
}

export interface ProductionItem {
  id: string;
  kind: 'unit' | 'aircraft' | 'building';
  type: string;
  startedAt: number;
  durationMs: number;
  owner: Nation;
}

export interface NationState {
  id: Nation;
  isPlayer: boolean;
  difficulty: 'easy' | 'normal' | 'hard';
  money: number;
  energy: number;
  research: number;
  researchPoints: number;
  techs: Set<string>;
  aiCooldowns: Record<string, number>;
}

export interface CombatEvent {
  id: string;
  provinceId: string;
  attacker: Nation;
  defender: Nation;
  kind: 'ground' | 'air' | 'bombing';
  result: 'attacker_win' | 'defender_win';
  timestamp: number;
  x: number;
  y: number;
}

export const UNIT_STATS: Record<
  UnitType,
  { cost: number; attack: number; defense: number; speed: number; buildTimeMs: number; upkeepEnergy: number }
> = {
  infantry: { cost: 50, attack: 4, defense: 5, speed: 1.0, buildTimeMs: 6000, upkeepEnergy: 0.5 },
  tank: { cost: 150, attack: 12, defense: 8, speed: 1.4, buildTimeMs: 12000, upkeepEnergy: 1.5 },
  artillery: { cost: 200, attack: 18, defense: 3, speed: 0.6, buildTimeMs: 15000, upkeepEnergy: 1.5 },
};

export const AIRCRAFT_STATS: Record<
  AircraftType,
  { cost: number; attack: number; health: number; speed: number; range: number; buildTimeMs: number }
> = {
  fighter: { cost: 250, attack: 15, health: 40, speed: 3.0, range: 9999, buildTimeMs: 14000 },
  bomber: { cost: 400, attack: 30, health: 30, speed: 2.0, range: 9999, buildTimeMs: 20000 },
  recon: { cost: 120, attack: 0, health: 20, speed: 3.5, range: 9999, buildTimeMs: 8000 },
};

export const BUILDING_STATS: Record<
  BuildingType,
  { cost: number; buildTimeMs: number; maxLevel: number; description: string }
> = {
  factory: { cost: 300, buildTimeMs: 10000, maxLevel: 5, description: '+income, +production speed' },
  research_center: { cost: 350, buildTimeMs: 12000, maxLevel: 5, description: '+research points' },
  military_base: { cost: 250, buildTimeMs: 10000, maxLevel: 5, description: '+ground defense, faster unit build' },
  radar_station: { cost: 200, buildTimeMs: 9000, maxLevel: 3, description: '+vision, detects aircraft' },
  air_base: { cost: 400, buildTimeMs: 14000, maxLevel: 3, description: 'enables aircraft production' },
  anti_air: { cost: 220, buildTimeMs: 9000, maxLevel: 5, description: '+air defense, damages raiders' },
  missile_defense: { cost: 450, buildTimeMs: 16000, maxLevel: 3, description: 'intercepts aircraft & missiles' },
};

export interface TechDef {
  id: string;
  name: string;
  branch: 'military' | 'air' | 'defense';
  cost: number;
  requires?: string;
  effectDesc: string;
}

export const TECH_TREE: TechDef[] = [
  { id: 'inf1', name: 'Infantry Doctrine I', branch: 'military', cost: 150, effectDesc: '+15% infantry attack' },
  { id: 'inf2', name: 'Infantry Doctrine II', branch: 'military', cost: 300, requires: 'inf1', effectDesc: '+15% infantry attack' },
  { id: 'tank1', name: 'Armor Plating', branch: 'military', cost: 250, effectDesc: '+20% tank defense' },
  { id: 'art1', name: 'Guided Artillery', branch: 'military', cost: 300, effectDesc: '+20% artillery attack' },
  { id: 'air1', name: 'Advanced Avionics', branch: 'air', cost: 250, effectDesc: '+15% fighter attack' },
  { id: 'air2', name: 'Heavy Payload', branch: 'air', cost: 350, requires: 'air1', effectDesc: '+25% bomber attack' },
  { id: 'radar1', name: 'Improved Radar', branch: 'air', cost: 200, effectDesc: '+25% detection range' },
  { id: 'def1', name: 'Reinforced AA', branch: 'defense', cost: 250, effectDesc: '+20% anti-air power' },
  { id: 'def2', name: 'Missile Interceptors', branch: 'defense', cost: 400, requires: 'def1', effectDesc: '+25% missile defense' },
];
