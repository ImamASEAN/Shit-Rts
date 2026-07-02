import rawMap from '../data/map_data.json';
import type { Nation, Province, Terrain } from './types';

interface RawMapData {
  countries: Record<string, [number, number][]>;
  provinces: Record<string, Record<string, [number, number][]>>;
  cities: Record<string, Record<string, [number, number]>>;
  neighbors: Record<string, string[]>;
}

const MAP = rawMap as unknown as RawMapData;

// Hand-assigned geographic metadata (real-world grounded: coastline, mountain
// ranges, Lake Ohrid, Kosovo plain, etc.) layered on top of the real
// coordinate-derived province shapes.
interface ProvinceMeta {
  terrain: Terrain;
  isCapital: boolean;
  isCoastal: boolean;
  basePop: number;
  strategicValue: number;
}

const META: Record<string, ProvinceMeta> = {
  ALB_Tirana: { terrain: 'plain', isCapital: true, isCoastal: false, basePop: 900, strategicValue: 10 },
  ALB_Durres: { terrain: 'coast', isCapital: false, isCoastal: true, basePop: 500, strategicValue: 8 },
  ALB_Shkoder: { terrain: 'mountain', isCapital: false, isCoastal: false, basePop: 350, strategicValue: 6 },
  ALB_Vlore: { terrain: 'coast', isCapital: false, isCoastal: true, basePop: 400, strategicValue: 7 },
  ALB_Korce: { terrain: 'mountain', isCapital: false, isCoastal: false, basePop: 300, strategicValue: 6 },

  KOS_Pristina: { terrain: 'plain', isCapital: true, isCoastal: false, basePop: 700, strategicValue: 10 },
  KOS_Prizren: { terrain: 'plain', isCapital: false, isCoastal: false, basePop: 400, strategicValue: 7 },
  KOS_Peja: { terrain: 'mountain', isCapital: false, isCoastal: false, basePop: 280, strategicValue: 6 },
  KOS_Mitrovica: { terrain: 'mountain', isCapital: false, isCoastal: false, basePop: 300, strategicValue: 7 },

  MKD_Skopje: { terrain: 'plain', isCapital: true, isCoastal: false, basePop: 800, strategicValue: 10 },
  MKD_Ohrid: { terrain: 'lake', isCapital: false, isCoastal: false, basePop: 320, strategicValue: 8 },
  MKD_Bitola: { terrain: 'mountain', isCapital: false, isCoastal: false, basePop: 350, strategicValue: 6 },
  MKD_Tetovo: { terrain: 'mountain', isCapital: false, isCoastal: false, basePop: 330, strategicValue: 6 },
};

function nationOf(code: string): Nation {
  return code.split('_')[0] as Nation;
}

function centroid(points: [number, number][]): [number, number] {
  let x = 0,
    y = 0;
  for (const [px, py] of points) {
    x += px;
    y += py;
  }
  return [x / points.length, y / points.length];
}

export function buildInitialProvinces(): Province[] {
  const provinces: Province[] = [];
  for (const nation of Object.keys(MAP.provinces) as Nation[]) {
    for (const [name, points] of Object.entries(MAP.provinces[nation])) {
      const id = `${nation}_${name}`;
      const meta = META[id];
      if (!meta || points.length < 3) continue;
      provinces.push({
        id,
        name: name.replace(/_/g, ' '),
        nationHome: nation,
        owner: nation,
        terrain: meta.terrain,
        isCapital: meta.isCapital,
        isCoastal: meta.isCoastal,
        population: Math.round(meta.basePop * 0.6),
        populationCap: meta.basePop * 2,
        basePop: meta.basePop,
        strategicValue: meta.strategicValue,
        defenseLevel: meta.isCapital ? 30 : 10,
        airDefenseRating: 0,
        buildings: meta.isCapital ? { military_base: 1, factory: 1 } : {},
        units: [{ type: 'infantry', count: meta.isCapital ? 6 : 3 }],
        aircraft: [],
        points,
        center: centroid(points),
        neighbors: MAP.neighbors[id] ?? [],
        visibleTo: { [nation]: true } as Partial<Record<Nation, boolean>>,
        productionQueue: [],
      });
    }
  }
  return provinces;
}

export function getCountryOutline(nation: Nation): [number, number][] {
  return MAP.countries[nation] ?? [];
}

export const SVG_VIEWBOX = { width: 1000, height: 1000 };
