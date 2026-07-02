import { buildInitialProvinces } from './provinceData';
import { resolveAirMission, resolveGroundBattle, terrainSpeedMultiplier } from './combat';
import {
  AIRCRAFT_STATS,
  BUILDING_STATS,
  NATION_NAMES,
  TECH_TREE,
  UNIT_STATS,
  type AircraftType,
  type ActiveMission,
  type BuildingType,
  type CombatEvent,
  type GroundMovement,
  type Nation,
  type NationState,
  type Province,
  type ProductionItem,
  type UnitType,
} from './types';

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface GameState {
  time: number; // ms of simulated game time
  running: boolean;
  speed: number; // 1, 2, 3
  playerNation: Nation;
  nations: Record<Nation, NationState>;
  provinces: Record<string, Province>;
  groundMovements: GroundMovement[];
  airMissions: ActiveMission[];
  combatEvents: CombatEvent[];
  selectedProvinceId: string | null;
  log: string[];
  gameOver: { winner: Nation | null; reason: string } | null;
}

type Listener = () => void;

let idCounter = 1;
function nextId(prefix: string) {
  return `${prefix}_${idCounter++}_${Date.now().toString(36)}`;
}

function initialNationState(id: Nation, isPlayer: boolean, difficulty: Difficulty): NationState {
  return {
    id,
    isPlayer,
    difficulty,
    money: 800,
    energy: 300,
    research: 0,
    researchPoints: 150,
    techs: new Set<string>(),
    aiCooldowns: {},
  };
}

export class GameEngine {
  state: GameState;
  private listeners = new Set<Listener>();
  private rafHandle: number | null = null;
  private lastTs: number | null = null;
  private aiTimer = 0;

  constructor(playerNation: Nation, difficulty: Difficulty) {
    const provincesArr = buildInitialProvinces();
    const provinces: Record<string, Province> = {};
    for (const p of provincesArr) provinces[p.id] = p;

    const nations = {
      ALB: initialNationState('ALB', playerNation === 'ALB', difficulty),
      KOS: initialNationState('KOS', playerNation === 'KOS', difficulty),
      MKD: initialNationState('MKD', playerNation === 'MKD', difficulty),
    } as Record<Nation, NationState>;

    this.state = {
      time: 0,
      running: true,
      speed: 1,
      playerNation,
      nations,
      provinces,
      groundMovements: [],
      airMissions: [],
      combatEvents: [],
      selectedProvinceId: null,
      log: [`Campaign started. You command ${NATION_NAMES[playerNation]}.`],
      gameOver: null,
    };
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const l of this.listeners) l();
  }

  start() {
    if (this.rafHandle != null) return;
    const loop = (ts: number) => {
      if (this.lastTs == null) this.lastTs = ts;
      const dt = Math.min(ts - this.lastTs, 250);
      this.lastTs = ts;
      if (this.state.running && !this.state.gameOver) {
        this.tick(dt * this.state.speed);
      }
      this.rafHandle = requestAnimationFrame(loop);
    };
    this.rafHandle = requestAnimationFrame(loop);
  }

  stop() {
    if (this.rafHandle != null) cancelAnimationFrame(this.rafHandle);
    this.rafHandle = null;
  }

  log(msg: string) {
    this.state.log = [msg, ...this.state.log].slice(0, 60);
  }

  techBonus(nation: Nation, unitOrAircraft: string): number {
    const techs = this.state.nations[nation].techs;
    let bonus = 0;
    if (unitOrAircraft === 'infantry') {
      if (techs.has('inf1')) bonus += 0.15;
      if (techs.has('inf2')) bonus += 0.15;
    }
    if (unitOrAircraft === 'tank' && techs.has('tank1')) bonus += 0.2;
    if (unitOrAircraft === 'artillery' && techs.has('art1')) bonus += 0.2;
    if (unitOrAircraft === 'fighter' && techs.has('air1')) bonus += 0.15;
    if (unitOrAircraft === 'bomber' && techs.has('air2')) bonus += 0.25;
    return bonus;
  }

  private tick(dtMs: number) {
    this.state.time += dtMs;

    this.tickEconomy(dtMs);
    this.tickProduction(dtMs);
    this.tickMovements(dtMs);
    this.tickAirMissions(dtMs);
    this.tickRadar();

    this.aiTimer += dtMs;
    if (this.aiTimer > 1400) {
      this.aiTimer = 0;
      this.runAI();
    }

    this.checkGameOver();
    this.state.combatEvents = this.state.combatEvents.filter((e) => this.state.time - e.timestamp < 4000);

    this.emit();
  }

  private ownedProvinces(nation: Nation): Province[] {
    return Object.values(this.state.provinces).filter((p) => p.owner === nation);
  }

  private tickEconomy(dtMs: number) {
    const seconds = dtMs / 1000;
    for (const nation of Object.keys(this.state.nations) as Nation[]) {
      const ns = this.state.nations[nation];
      let moneyGain = 0;
      let energyGain = 0;
      let researchGain = 0;
      let popCapacity = 0;
      for (const p of this.ownedProvinces(nation)) {
        const factoryLvl = p.buildings.factory ?? 0;
        const researchLvl = p.buildings.research_center ?? 0;
        const base = p.population / 40;
        moneyGain += base * (1 + factoryLvl * 0.35) * (p.isCapital ? 1.5 : 1);
        energyGain += p.population / 90 + factoryLvl * 0.8;
        researchGain += researchLvl * 0.9 + (p.isCapital ? 0.4 : 0);
        popCapacity += p.populationCap;

        // population growth
        if (p.population < p.populationCap) {
          p.population = Math.min(p.populationCap, p.population + (p.populationCap * 0.008 * seconds));
        }
      }
      ns.money += moneyGain * seconds;
      ns.energy = Math.min(9999, ns.energy + energyGain * seconds);
      ns.researchPoints += researchGain * seconds;
    }
  }

  private tickProduction(dtMs: number) {
    for (const p of Object.values(this.state.provinces)) {
      if (p.productionQueue.length === 0) continue;
      const item = p.productionQueue[0];
      const elapsed = this.state.time - item.startedAt;
      if (elapsed >= item.durationMs) {
        this.completeProduction(p, item);
        p.productionQueue.shift();
      }
    }
  }

  private completeProduction(p: Province, item: ProductionItem) {
    if (item.kind === 'unit') {
      const type = item.type as UnitType;
      const existing = p.units.find((u) => u.type === type);
      if (existing) existing.count += 1;
      else p.units.push({ type, count: 1 });
      this.log(`${NATION_NAMES[item.owner]}: ${type} produced in ${p.name}.`);
    } else if (item.kind === 'aircraft') {
      const type = item.type as AircraftType;
      const existing = p.aircraft.find((a) => a.type === type);
      if (existing) existing.count += 1;
      else p.aircraft.push({ type, count: 1 });
      this.log(`${NATION_NAMES[item.owner]}: ${type} squadron ready in ${p.name}.`);
    } else if (item.kind === 'building') {
      const type = item.type as BuildingType;
      p.buildings[type] = (p.buildings[type] ?? 0) + 1;
      if (type === 'anti_air' || type === 'missile_defense' || type === 'radar_station') {
        p.airDefenseRating = Math.min(100, p.airDefenseRating + (type === 'missile_defense' ? 22 : type === 'anti_air' ? 15 : 10));
      }
      if (type === 'military_base') {
        p.defenseLevel = Math.min(100, p.defenseLevel + 12);
      }
      this.log(`${NATION_NAMES[item.owner]}: ${BUILDING_STATS[type].description.split(',')[0]} built in ${p.name} (${type}).`);
    }
  }

  private tickMovements(dtMs: number) {
    const stillMoving: GroundMovement[] = [];
    for (const m of this.state.groundMovements) {
      const elapsed = this.state.time - m.startedAt;
      m.progress = Math.min(1, elapsed / m.durationMs);
      if (m.progress >= 1) {
        this.resolveGroundMovement(m);
      } else {
        stillMoving.push(m);
      }
    }
    this.state.groundMovements = stillMoving;
  }

  private resolveGroundMovement(m: GroundMovement) {
    const target = this.state.provinces[m.to];
    if (!target) return;
    if (!m.isAttack || target.owner === m.owner) {
      // reinforcement
      for (const u of m.units) {
        const existing = target.units.find((x) => x.type === u.type);
        if (existing) existing.count += u.count;
        else target.units.push({ ...u });
      }
      this.log(`${NATION_NAMES[m.owner]} reinforced ${target.name}.`);
      return;
    }
    // Attack!
    const result = resolveGroundBattle(
      m.units,
      target.units,
      target,
      (t) => this.techBonus(m.owner, t),
      (t) => this.techBonus(target.owner, t)
    );
    target.lastCombatFlashUntil = this.state.time + 2500;
    this.state.combatEvents.push({
      id: nextId('cbt'),
      provinceId: target.id,
      attacker: m.owner,
      defender: target.owner,
      kind: 'ground',
      result: result.attackerWins ? 'attacker_win' : 'defender_win',
      timestamp: this.state.time,
      x: target.center[0],
      y: target.center[1],
    });

    // apply losses
    target.units = target.units
      .map((u) => {
        const loss = result.defenderLosses.find((l) => l.type === u.type)?.count ?? 0;
        return { ...u, count: u.count - loss };
      })
      .filter((u) => u.count > 0);

    const survivingAttackers = m.units
      .map((u) => {
        const loss = result.attackerLosses.find((l) => l.type === u.type)?.count ?? 0;
        return { ...u, count: u.count - loss };
      })
      .filter((u) => u.count > 0);

    if (result.attackerWins) {
      const prevOwner = target.owner;
      target.owner = m.owner;
      target.units = survivingAttackers;
      target.defenseLevel = Math.max(0, target.defenseLevel - 20);
      target.productionQueue = [];
      this.log(`${NATION_NAMES[m.owner]} captured ${target.name} from ${NATION_NAMES[prevOwner]}!`);
    } else {
      this.log(`${NATION_NAMES[target.owner]} repelled ${NATION_NAMES[m.owner]}'s attack on ${target.name}.`);
    }
  }

  private tickAirMissions(dtMs: number) {
    const stillFlying: ActiveMission[] = [];
    for (const mission of this.state.airMissions) {
      const elapsed = this.state.time - mission.startedAt;
      mission.progress = Math.min(1, elapsed / mission.durationMs);
      if (mission.progress >= 1) {
        this.resolveAirMissionOutcome(mission);
      } else {
        stillFlying.push(mission);
      }
    }
    this.state.airMissions = stillFlying;
  }

  private resolveAirMissionOutcome(mission: ActiveMission) {
    const target = this.state.provinces[mission.to];
    const origin = this.state.provinces[mission.from];
    if (!target) return;

    if (mission.kind === 'recon') {
      target.visibleTo[mission.owner] = true;
      target.radarScanUntil = this.state.time + 15000;
      this.log(`${NATION_NAMES[mission.owner]} recon revealed ${target.name}.`);
      this.returnAircraft(origin, mission);
      return;
    }

    const outcome = resolveAirMission([mission.aircraft], target, (t) => this.techBonus(mission.owner, t));
    this.state.combatEvents.push({
      id: nextId('air'),
      provinceId: target.id,
      attacker: mission.owner,
      defender: target.owner,
      kind: mission.kind === 'bombing' ? 'bombing' : 'air',
      result: outcome.success ? 'attacker_win' : 'defender_win',
      timestamp: this.state.time,
      x: target.center[0],
      y: target.center[1],
    });
    target.lastCombatFlashUntil = this.state.time + 2000;

    const lostCount = Math.round(mission.aircraft.count * outcome.aircraftLostFrac);
    mission.aircraft.count = Math.max(0, mission.aircraft.count - lostCount);

    if (outcome.success) {
      if (mission.kind === 'bombing') {
        target.defenseLevel = Math.max(0, target.defenseLevel - 18);
        target.population = Math.max(50, target.population - target.population * 0.06);
        const groundLoss = target.units.map((u) => ({ type: u.type, count: Math.round(u.count * 0.2) }));
        target.units = target.units
          .map((u) => ({ ...u, count: u.count - (groundLoss.find((g) => g.type === u.type)?.count ?? 0) }))
          .filter((u) => u.count > 0);
        this.log(`${NATION_NAMES[mission.owner]} bombers struck ${target.name}, weakening its defenses.`);
      } else {
        target.airDefenseRating = Math.max(0, target.airDefenseRating - 10);
        this.log(`${NATION_NAMES[mission.owner]} achieved air superiority over ${target.name}.`);
      }
    } else {
      this.log(`${NATION_NAMES[mission.owner]}'s air mission over ${target.name} was repelled by air defenses.`);
    }

    if (mission.aircraft.count > 0) {
      this.returnAircraft(origin, mission);
    }
  }

  private returnAircraft(origin: Province | undefined, mission: ActiveMission) {
    if (!origin) return;
    const existing = origin.aircraft.find((a) => a.type === mission.aircraft.type);
    if (existing) existing.count += mission.aircraft.count;
    else if (mission.aircraft.count > 0) origin.aircraft.push({ ...mission.aircraft });
  }

  private tickRadar() {
    for (const p of Object.values(this.state.provinces)) {
      if (p.radarScanUntil && this.state.time > p.radarScanUntil) {
        p.radarScanUntil = undefined;
      }
    }
  }

  private checkGameOver() {
    const remaining = new Set(Object.values(this.state.provinces).map((p) => p.owner));
    if (remaining.size === 1) {
      const winner = [...remaining][0];
      this.state.gameOver = { winner, reason: `${NATION_NAMES[winner]} has unified the Balkan Frontier.` };
      return;
    }
    const playerAlive = Object.values(this.state.provinces).some((p) => p.owner === this.state.playerNation);
    if (!playerAlive) {
      this.state.gameOver = { winner: null, reason: 'Your nation has fallen.' };
    }
  }

  // ---------- Player / AI shared actions ----------

  canAfford(nation: Nation, cost: number, energyCost = 0): boolean {
    const ns = this.state.nations[nation];
    return ns.money >= cost && ns.energy >= energyCost;
  }

  queueUnit(provinceId: string, type: UnitType): boolean {
    const p = this.state.provinces[provinceId];
    if (!p) return false;
    const ns = this.state.nations[p.owner];
    const stats = UNIT_STATS[type];
    if (ns.money < stats.cost) return false;
    ns.money -= stats.cost;
    const speedMul = p.buildings.military_base ? 1 - Math.min(0.4, (p.buildings.military_base ?? 0) * 0.08) : 1;
    p.productionQueue.push({
      id: nextId('prod'),
      kind: 'unit',
      type,
      startedAt: this.state.time,
      durationMs: stats.buildTimeMs * speedMul,
      owner: p.owner,
    });
    this.emit();
    return true;
  }

  queueAircraft(provinceId: string, type: AircraftType): boolean {
    const p = this.state.provinces[provinceId];
    if (!p) return false;
    if (!p.buildings.air_base) return false;
    const ns = this.state.nations[p.owner];
    const stats = AIRCRAFT_STATS[type];
    if (ns.money < stats.cost) return false;
    ns.money -= stats.cost;
    p.productionQueue.push({
      id: nextId('prod'),
      kind: 'aircraft',
      type,
      startedAt: this.state.time,
      durationMs: stats.buildTimeMs,
      owner: p.owner,
    });
    this.emit();
    return true;
  }

  queueBuilding(provinceId: string, type: BuildingType): boolean {
    const p = this.state.provinces[provinceId];
    if (!p) return false;
    const stats = BUILDING_STATS[type];
    const currentLevel = p.buildings[type] ?? 0;
    if (currentLevel >= stats.maxLevel) return false;
    const ns = this.state.nations[p.owner];
    const cost = stats.cost * (1 + currentLevel * 0.5);
    if (ns.money < cost) return false;
    ns.money -= cost;
    p.productionQueue.push({
      id: nextId('prod'),
      kind: 'building',
      type,
      startedAt: this.state.time,
      durationMs: stats.buildTimeMs,
      owner: p.owner,
    });
    this.emit();
    return true;
  }

  researchTech(nation: Nation, techId: string): boolean {
    const ns = this.state.nations[nation];
    const tech = TECH_TREE.find((t) => t.id === techId);
    if (!tech) return false;
    if (ns.techs.has(techId)) return false;
    if (tech.requires && !ns.techs.has(tech.requires)) return false;
    if (ns.researchPoints < tech.cost) return false;
    ns.researchPoints -= tech.cost;
    ns.techs.add(techId);
    this.log(`${NATION_NAMES[nation]} completed research: ${tech.name}.`);
    this.emit();
    return true;
  }

  sendGroundForces(fromId: string, toId: string, units: { type: UnitType; count: number }[]): boolean {
    const from = this.state.provinces[fromId];
    const to = this.state.provinces[toId];
    if (!from || !to) return false;
    if (!from.neighbors.includes(toId)) return false;
    for (const u of units) {
      const stack = from.units.find((x) => x.type === u.type);
      if (!stack || stack.count < u.count) return false;
    }
    for (const u of units) {
      const stack = from.units.find((x) => x.type === u.type)!;
      stack.count -= u.count;
    }
    from.units = from.units.filter((u) => u.count > 0);
    const speedMul = terrainSpeedMultiplier(to.terrain);
    const baseDuration = 6000 / speedMul;
    this.state.groundMovements.push({
      id: nextId('mv'),
      from: fromId,
      to: toId,
      owner: from.owner,
      units,
      progress: 0,
      durationMs: baseDuration,
      startedAt: this.state.time,
      isAttack: to.owner !== from.owner,
    });
    this.emit();
    return true;
  }

  sendAirMission(fromId: string, toId: string, type: AircraftType, count: number, kind: ActiveMission['kind']): boolean {
    const from = this.state.provinces[fromId];
    const to = this.state.provinces[toId];
    if (!from || !to) return false;
    const stack = from.aircraft.find((a) => a.type === type);
    if (!stack || stack.count < count) return false;
    stack.count -= count;
    from.aircraft = from.aircraft.filter((a) => a.count > 0);
    const stats = AIRCRAFT_STATS[type];
    const duration = 4000 / (stats.speed / 2);
    this.state.airMissions.push({
      id: nextId('msn'),
      from: fromId,
      to: toId,
      aircraft: { type, count },
      kind,
      owner: from.owner,
      progress: 0,
      durationMs: duration,
      startedAt: this.state.time,
    });
    this.emit();
    return true;
  }

  selectProvince(id: string | null) {
    this.state.selectedProvinceId = id;
    this.emit();
  }

  setSpeed(speed: number) {
    this.state.speed = speed;
    this.emit();
  }

  togglePause() {
    this.state.running = !this.state.running;
    this.emit();
  }

  // ---------- AI ----------
  private runAI() {
    for (const nation of Object.keys(this.state.nations) as Nation[]) {
      const ns = this.state.nations[nation];
      if (ns.isPlayer) continue;
      this.runNationAI(nation);
    }
  }

  private runNationAI(nation: Nation) {
    const ns = this.state.nations[nation];
    const owned = this.ownedProvinces(nation);
    if (owned.length === 0) return;
    const diffMul = ns.difficulty === 'easy' ? 0.55 : ns.difficulty === 'hard' ? 1.5 : 1;

    for (const p of owned) {
      // Economy: build factories/research/military base opportunistically
      const roll = Math.random();
      if (p.productionQueue.length === 0) {
        if (roll < 0.18 * diffMul && ns.money > 350) {
          const options: BuildingType[] = ['factory', 'research_center', 'military_base', 'radar_station'];
          if (p.strategicValue >= 7) options.push('air_base', 'anti_air');
          const choice = options[Math.floor(Math.random() * options.length)];
          this.queueBuilding(p.id, choice);
        } else if (roll < 0.4 * diffMul && ns.money > 150) {
          const border = p.neighbors.some((nid) => this.state.provinces[nid]?.owner !== nation);
          const unitType: UnitType = border
            ? Math.random() < 0.5
              ? 'tank'
              : 'infantry'
            : Math.random() < 0.7
              ? 'infantry'
              : 'artillery';
          this.queueUnit(p.id, unitType);
        } else if (roll < 0.48 && p.buildings.air_base && ns.money > 300) {
          const type: AircraftType = Math.random() < 0.6 ? 'fighter' : Math.random() < 0.8 ? 'bomber' : 'recon';
          this.queueAircraft(p.id, type);
        }
      }
      // air defense reinforcement on weak provinces
      if (p.airDefenseRating < 25 && p.productionQueue.length === 0 && ns.money > 220 && Math.random() < 0.2) {
        this.queueBuilding(p.id, 'anti_air');
      }
    }

    // Research
    if (ns.researchPoints > 150 && Math.random() < 0.3 * diffMul) {
      const available = TECH_TREE.filter((t) => !ns.techs.has(t.id) && (!t.requires || ns.techs.has(t.requires)));
      if (available.length) {
        const pick = available[Math.floor(Math.random() * available.length)];
        this.researchTech(nation, pick.id);
      }
    }

    // Military strategy: find weakest adjacent enemy province and attack, or reinforce threatened border
    for (const p of owned) {
      const groundPower = p.units.reduce((s, u) => s + UNIT_STATS[u.type].attack * u.count, 0);
      if (groundPower < 8) continue;
      const enemyNeighbors = p.neighbors
        .map((nid) => this.state.provinces[nid])
        .filter((n) => n && n.owner !== nation);
      if (enemyNeighbors.length === 0) continue;

      // evaluate weakest target
      let weakest: Province | null = null;
      let weakestScore = Infinity;
      for (const target of enemyNeighbors) {
        const defPower =
          target.units.reduce((s, u) => s + UNIT_STATS[u.type].defense * u.count, 0) *
          (target.terrain === 'mountain' ? 1.5 : 1) *
          (1 + target.defenseLevel / 100);
        const score = defPower - target.strategicValue * 2;
        if (score < weakestScore) {
          weakestScore = score;
          weakest = target;
        }
      }
      if (!weakest) continue;
      const defPower =
        weakest.units.reduce((s, u) => s + UNIT_STATS[u.type].defense * u.count, 0) *
        (weakest.terrain === 'mountain' ? 1.5 : 1) *
        (1 + weakest.defenseLevel / 100);

      const attackThreshold = 1.15 / diffMul;
      if (groundPower > defPower * attackThreshold && Math.random() < 0.35 * diffMul) {
        const units = p.units.filter((u) => u.count > 0).map((u) => ({ type: u.type, count: Math.max(1, Math.floor(u.count * 0.7)) }));
        if (units.length && units.some((u) => u.count > 0)) {
          this.sendGroundForces(p.id, weakest.id, units.filter((u) => u.count > 0));
        }
      }
    }

    // Air strategy: bomb provinces with weak air defense
    if (Math.random() < 0.22 * diffMul) {
      const airbases = owned.filter((p) => p.aircraft.some((a) => a.count > 0));
      for (const base of airbases) {
        const bombers = base.aircraft.find((a) => a.type === 'bomber' && a.count > 0);
        const fighters = base.aircraft.find((a) => a.type === 'fighter' && a.count > 0);
        const squadron = bombers && bombers.count >= 2 ? bombers : fighters;
        if (!squadron) continue;
        const enemyProvinces = Object.values(this.state.provinces).filter((p) => p.owner !== nation);
        if (!enemyProvinces.length) continue;
        const weakAir = enemyProvinces.reduce((min, p) => (p.airDefenseRating < min.airDefenseRating ? p : min));
        if (weakAir.airDefenseRating < 60) {
          this.sendAirMission(base.id, weakAir.id, squadron.type, Math.max(1, Math.floor(squadron.count * 0.6)), squadron.type === 'bomber' ? 'bombing' : 'air_superiority');
          break;
        }
      }
    }
  }
}
