export type RoomBiome =
| 'SUBWAY_TUNNEL'
| 'FLOODED_CONCOURSE'
| 'MAINTENANCE_BUNKER'
| 'CRYO_BIO_LAB'
| 'FUSION_REACTOR'
| 'SUBTERRANEAN_DOCKS';

export interface ActTheme {
actNumber: number;
title: string;
biome: RoomBiome;
fogColor: string;
fogDensity: number;
ambientLightHex: string;
enemyArchetypes: ('STALKER' | 'TROOPER' | 'HEAVY_JUGGERNAUT' | 'DRONE')[];
baseRoomCount: number;
hackTerminalsRequired: number;
}

export interface SectorDefinition {
levelNumber: number;
actNumber: number;
sectorInAct: number;
isInfiniteMode: boolean;
seed: number;
sectorCode: string;
title: string;
biome: RoomBiome;
fogColor: string;
fogDensity: number;
ambientLightHex: string;
roomCount: number;
enemyCount: number;
scrapNodes: number;
hackTerminals: number;
enemyArchetypes: ('STALKER' | 'TROOPER' | 'HEAVY_JUGGERNAUT' | 'DRONE')[];
}

export const ACT_THEMES: ActTheme[] = [
{ actNumber: 1, title: 'LINE 04: BLACKOUT', biome: 'SUBWAY_TUNNEL', fogColor: '#05080C', fogDensity: 0.055, ambientLightHex: '#0A131C', enemyArchetypes: ['STALKER'], baseRoomCount: 6, hackTerminalsRequired: 1 },
{ actNumber: 2, title: 'SUNKEN ATRIUM', biome: 'FLOODED_CONCOURSE', fogColor: '#040B10', fogDensity: 0.062, ambientLightHex: '#081822', enemyArchetypes: ['STALKER', 'TROOPER'], baseRoomCount: 7, hackTerminalsRequired: 1 },
{ actNumber: 3, title: 'IRON BULKHEADS', biome: 'MAINTENANCE_BUNKER', fogColor: '#090806', fogDensity: 0.058, ambientLightHex: '#18140E', enemyArchetypes: ['TROOPER'], baseRoomCount: 8, hackTerminalsRequired: 2 },
{ actNumber: 4, title: 'STASIS VAULT IX', biome: 'CRYO_BIO_LAB', fogColor: '#040C12', fogDensity: 0.065, ambientLightHex: '#091E2C', enemyArchetypes: ['STALKER', 'DRONE'], baseRoomCount: 8, hackTerminalsRequired: 2 },
{ actNumber: 5, title: 'ABYSSAL FREIGHT', biome: 'SUBTERRANEAN_DOCKS', fogColor: '#05090D', fogDensity: 0.068, ambientLightHex: '#0C1720', enemyArchetypes: ['TROOPER', 'DRONE'], baseRoomCount: 9, hackTerminalsRequired: 2 },
{ actNumber: 6, title: 'THERMAL CONDUIT', biome: 'FUSION_REACTOR', fogColor: '#0E0607', fogDensity: 0.060, ambientLightHex: '#200D10', enemyArchetypes: ['TROOPER', 'HEAVY_JUGGERNAUT'], baseRoomCount: 9, hackTerminalsRequired: 3 },
{ actNumber: 7, title: 'NECROPOLIS JUNCTION', biome: 'SUBWAY_TUNNEL', fogColor: '#040609', fogDensity: 0.075, ambientLightHex: '#080D14', enemyArchetypes: ['STALKER', 'HEAVY_JUGGERNAUT'], baseRoomCount: 10, hackTerminalsRequired: 3 },
{ actNumber: 8, title: 'QUARTZ CONTAINMENT', biome: 'CRYO_BIO_LAB', fogColor: '#030A10', fogDensity: 0.072, ambientLightHex: '#081A26', enemyArchetypes: ['DRONE', 'HEAVY_JUGGERNAUT'], baseRoomCount: 10, hackTerminalsRequired: 3 },
{ actNumber: 9, title: 'CITADEL DEEP CORE', biome: 'MAINTENANCE_BUNKER', fogColor: '#0A0507', fogDensity: 0.078, ambientLightHex: '#1A0B10', enemyArchetypes: ['STALKER', 'TROOPER', 'DRONE'], baseRoomCount: 11, hackTerminalsRequired: 4 },
{ actNumber: 10, title: 'ZERO SIGNAL NEXUS', biome: 'FUSION_REACTOR', fogColor: '#050308', fogDensity: 0.082, ambientLightHex: '#120A1E', enemyArchetypes: ['STALKER', 'TROOPER', 'HEAVY_JUGGERNAUT', 'DRONE'], baseRoomCount: 12, hackTerminalsRequired: 4 },
];

export function getSectorDefinition(levelNumber: number): SectorDefinition {
const safeLevel = Math.max(1, Math.floor(levelNumber));
const isInfiniteMode = safeLevel > 100;

const todayUtc = new Date().toISOString().slice(0, 10).replace(/-/g, '');
const dailyOffset = isInfiniteMode ? parseInt(todayUtc, 10) % 99991 : 0;

const actIndex = isInfiniteMode
? (safeLevel + dailyOffset) % ACT_THEMES.length
: Math.min(9, Math.floor((safeLevel - 1) / 10));

const act = ACT_THEMES[actIndex];
const sectorInAct = isInfiniteMode ? safeLevel - 100 : ((safeLevel - 1) % 10) + 1;
const seed = safeLevel * 7919 + dailyOffset;

const scalingFactor = Math.min(2.5, 1 + safeLevel * 0.015);
const roomCount = Math.min(18, act.baseRoomCount + Math.floor(sectorInAct * 0.4));
const enemyCount = Math.floor((3 + sectorInAct * 1.1) * scalingFactor);
const scrapNodes = Math.floor(roomCount * 1.4);

return {
levelNumber: safeLevel,
actNumber: act.actNumber,
sectorInAct,
isInfiniteMode,
seed,
sectorCode: isInfiniteMode
  ? `INF-${String(sectorInAct).padStart(3, '0')}`
  : `ACT${String(act.actNumber).padStart(2, '0')}-S${String(sectorInAct).padStart(2, '0')}`,
title: isInfiniteMode ? `VOID ANOMALY // ${act.title}` : act.title,
biome: act.biome,
fogColor: act.fogColor,
fogDensity: act.fogDensity,
ambientLightHex: act.ambientLightHex,
roomCount,
enemyCount,
scrapNodes,
hackTerminals: act.hackTerminalsRequired,
enemyArchetypes: act.enemyArchetypes,
};
}
