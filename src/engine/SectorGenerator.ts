import { SectorDefinition } from '../config/levelBlueprints';

export type ModuleType =
| 'SPAWN_AIRLOCK'
| 'TUNNEL_STRAIGHT'
| 'JUNCTION_HUB'
| 'FLOODED_HALL'
| 'PILLAR_CHAMBER'
| 'EXTRACTION_GATE';

export interface SectorModule {
id: string;
type: ModuleType;
position: [number, number, number];
size: [number, number, number];
hasWaterFloor: boolean;
pillars: [number, number, number][];
}

export interface SpawnEntity {
id: string;
position: [number, number, number];
patrolPoints: [number, number, number][];
archetype: 'STALKER' | 'TROOPER' | 'HEAVY_JUGGERNAUT' | 'DRONE';
}

export interface InteractiveNode {
id: string;
kind: 'HACK_TERMINAL' | 'SCRAP_CACHE' | 'EXTRACTION_BEACON';
position: [number, number, number];
scrapValue?: number;
}

export interface GeneratedSectorLayout {
modules: SectorModule[];
playerSpawn: [number, number, number];
enemies: SpawnEntity[];
interactives: InteractiveNode[];
}

function createRng(seed: number) {
let a = seed >>> 0;
return function () {
a |= 0;
a = (a + 0x6d2b79f5) | 0;
let t = Math.imul(a ^ (a >>> 15), 1 | a);
t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
}

export function generateModularSector(sector: SectorDefinition): GeneratedSectorLayout {
const rng = createRng(sector.seed);
const modules: SectorModule[] = [];
const enemies: SpawnEntity[] = [];
const interactives: InteractiveNode[] = [];

let cursorX = 0;
let cursorZ = 0;
let prevDepth = 0;

for (let i = 0; i < sector.roomCount; i++) {
const isFirst = i === 0;
const isLast = i === sector.roomCount - 1;

let type: ModuleType = 'TUNNEL_STRAIGHT';
let width = 10;
let height = 5.5;
let depth = 16;

if (isFirst) {
  type = 'SPAWN_AIRLOCK';
  width = 10;
  depth = 12;
} else if (isLast) {
  type = 'EXTRACTION_GATE';
  width = 14;
  depth = 14;
} else {
  const roll = rng();
  if (roll < 0.35) {
    type = 'TUNNEL_STRAIGHT';
    width = 8;
    depth = 18;
  } else if (roll < 0.7) {
    type = 'PILLAR_CHAMBER';
    width = 18;
    depth = 18;
  } else {
    type = 'FLOODED_HALL';
    width = 16;
    depth = 20;
  }
}

if (!isFirst) {
  cursorZ -= prevDepth / 2 + depth / 2;
  const lateralShift = (rng() - 0.5) * 4;
  cursorX += lateralShift;
}

const pillars: [number, number, number][] = [];
if (type === 'PILLAR_CHAMBER' || type === 'FLOODED_HALL') {
  const offsetX = width * 0.28;
  const offsetZ = depth * 0.28;
  pillars.push(
    [cursorX - offsetX, height / 2, cursorZ - offsetZ],
    [cursorX + offsetX, height / 2, cursorZ - offsetZ],
    [cursorX - offsetX, height / 2, cursorZ + offsetZ],
    [cursorX + offsetX, height / 2, cursorZ + offsetZ]
  );
}

modules.push({
  id: `mod_${i}`,
  type,
  position: [cursorX, 0, cursorZ],
  size: [width, height, depth],
  hasWaterFloor:
    type === 'FLOODED_HALL' || sector.biome === 'FLOODED_CONCOURSE',
  pillars,
});

prevDepth = depth;
}

const combatRooms = modules.slice(1);
for (let e = 0; e < sector.enemyCount; e++) {
const room = combatRooms[e % combatRooms.length];
const [rx, , rz] = room.position;
const [rw, , rd] = room.size;
const spawnX = rx + (rng() - 0.5) * (rw * 0.6);
const spawnZ = rz + (rng() - 0.5) * (rd * 0.6);
const archetype =
  sector.enemyArchetypes[Math.floor(rng() * sector.enemyArchetypes.length)];

enemies.push({
  id: `enemy_${e}`,
  position: [spawnX, 1.0, spawnZ],
  patrolPoints: [
    [spawnX, 1.0, spawnZ],
    [rx - rw * 0.3, 1.0, rz + rd * 0.25],
    [rx + rw * 0.3, 1.0, rz - rd * 0.25],
  ],
  archetype,
});
}

for (let h = 0; h < sector.hackTerminals; h++) {
const roomIdx = Math.min(
  modules.length - 2,
  Math.max(1, Math.floor(((h + 1) / (sector.hackTerminals + 1)) * modules.length))
);
const room = modules[roomIdx];
interactives.push({
  id: `term_${h}`,
  kind: 'HACK_TERMINAL',
  position: [room.position[0] + room.size[0] * 0.38, 1.1, room.position[2]],
});
}

for (let s = 0; s < sector.scrapNodes; s++) {
const room = combatRooms[Math.floor(rng() * combatRooms.length)];
interactives.push({
  id: `scrap_${s}`,
  kind: 'SCRAP_CACHE',
  position: [
    room.position[0] + (rng() - 0.5) * (room.size[0] * 0.7),
    0.45,
    room.position[2] + (rng() - 0.5) * (room.size[2] * 0.7),
  ],
  scrapValue: Math.floor(25 + rng() * 40),
});
}

const finalRoom = modules[modules.length - 1];
interactives.push({
id: 'extraction_gate',
kind: 'EXTRACTION_BEACON',
position: [finalRoom.position[0], 1.2, finalRoom.position[2]],
});

return {
modules,
playerSpawn: [0, 1.2, 0],
enemies,
interactives,
};
}
