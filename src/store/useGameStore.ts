import { create } from 'zustand';
import { DifficultyKey } from '../config/difficultyConfig';
import { AttachmentSlot, WEAPONS, ATTACHMENTS } from '../config/weaponCatalog';
import { DeviceMode } from '../hooks/useDeviceControls';

export type ScreenRoute = 'MENU' | 'LOADOUT' | 'PLAYING' | 'DEBRIEF';

export interface SuitUpgrades {
batteryCapacityLevel: number;
sonarRangeLevel: number;
servoStealthLevel: number;
armorPlatingLevel: number;
}

export interface MissionTelemetry {
shotsFired: number;
shotsHit: number;
stealthKills: number;
combatKills: number;
scrapCollected: number;
elapsedSeconds: number;
terminalsHacked: number;
}

interface PersistedSaveData {
currentAct: number;
currentLevel: number;
highestUnlockedLevel: number;
difficulty: DifficultyKey;
scrap: number;
unlockedWeapons: string[];
equippedWeaponId: string;
unlockedAttachments: string[];
equippedAttachments: Record<string, Partial<Record<AttachmentSlot, string>>>;
suitUpgrades: SuitUpgrades;
devicePreferences: {
mode: DeviceMode;
sensitivity: number;
invertY: boolean;
};
}

interface GameStore extends PersistedSaveData {
activeScreen: ScreenRoute;
isPaused: boolean;
isHackingActive: boolean;
activeTerminalId: string | null;

health: number;
maxHealth: number;
battery: number;
flashlightOn: boolean;
sonarCooldownRemaining: number;
lastSonarTimestamp: number;
alarmTriggered: boolean;
missionStats: MissionTelemetry;

setScreen: (screen: ScreenRoute) => void;
selectLevel: (level: number) => void;
setDifficulty: (diff: DifficultyKey) => void;
setDeviceMode: (mode: DeviceMode) => void;
updateSensitivity: (val: number) => void;

unlockWeapon: (weaponId: string) => boolean;
equipWeapon: (weaponId: string) => void;
unlockAttachment: (attachmentId: string) => boolean;
equipAttachment: (weaponId: string, slot: AttachmentSlot, attachmentId?: string) => void;
upgradeSuitStat: (stat: keyof SuitUpgrades) => boolean;

startMission: (levelNumber?: number) => void;
triggerSonarPing: (cooldownSec: number) => boolean;
toggleFlashlight: () => void;
consumeBattery: (amount: number) => void;
applyDamage: (amount: number) => void;
addScrap: (amount: number) => void;
openHackingTerminal: (terminalId: string) => void;
completeHackingTerminal: (success: boolean, triggerAlarmOnFail: boolean) => void;
recordShot: (hit: boolean) => void;
recordKill: (isStealth: boolean) => void;
completeMissionSuccess: () => void;
handlePlayerDeath: (isPermadeath: boolean) => void;
saveToDisk: () => void;
}

const STORAGE_KEY = 'METRO_2099_SAVE_V1';

const DEFAULT_SAVE: PersistedSaveData = {
currentAct: 1,
currentLevel: 1,
highestUnlockedLevel: 1,
difficulty: 'MEDIUM',
scrap: 150,
unlockedWeapons: ['mk23_whisper'],
equippedWeaponId: 'mk23_whisper',
unlockedAttachments: [],
equippedAttachments: {
mk23_whisper: {},
},
suitUpgrades: {
batteryCapacityLevel: 1,
sonarRangeLevel: 1,
servoStealthLevel: 1,
armorPlatingLevel: 1,
},
devicePreferences: {
mode: 'AUTO',
sensitivity: 1.0,
invertY: false,
},
};

function encodeSave(data: PersistedSaveData): string {
const raw = JSON.stringify(data);
let checksum = 0;
for (let i = 0; i < raw.length; i++) {
checksum = (checksum * 31 + raw.charCodeAt(i)) >>> 0;
}
return btoa(JSON.stringify({ payload: raw, sig: checksum.toString(16) }));
}

function decodeSave(encoded: string | null): PersistedSaveData {
if (!encoded) return DEFAULT_SAVE;
try {
const parsed = JSON.parse(atob(encoded));
let checksum = 0;
for (let i = 0; i < parsed.payload.length; i++) {
  checksum = (checksum * 31 + parsed.payload.charCodeAt(i)) >>> 0;
}
if (checksum.toString(16) !== parsed.sig) {
  console.warn('Save integrity mismatch. Restoring clean profile.');
  return DEFAULT_SAVE;
}
return { ...DEFAULT_SAVE, ...JSON.parse(parsed.payload) };
} catch {
return DEFAULT_SAVE;
}
}

const initialSave =
typeof window !== 'undefined' ? decodeSave(localStorage.getItem(STORAGE_KEY)) : DEFAULT_SAVE;

export const useGameStore = create<GameStore>((set, get) => ({
...initialSave,
activeScreen: 'MENU',
isPaused: false,
isHackingActive: false,
activeTerminalId: null,

health: 100 + (initialSave.suitUpgrades.armorPlatingLevel - 1) * 20,
maxHealth: 100 + (initialSave.suitUpgrades.armorPlatingLevel - 1) * 20,
battery: 100,
flashlightOn: true,
sonarCooldownRemaining: 0,
lastSonarTimestamp: -999,
alarmTriggered: false,
missionStats: {
shotsFired: 0,
shotsHit: 0,
stealthKills: 0,
combatKills: 0,
scrapCollected: 0,
elapsedSeconds: 0,
terminalsHacked: 0,
},

saveToDisk: () => {
const s = get();
const snapshot: PersistedSaveData = {
  currentAct: s.currentAct,
  currentLevel: s.currentLevel,
  highestUnlockedLevel: s.highestUnlockedLevel,
  difficulty: s.difficulty,
  scrap: s.scrap,
  unlockedWeapons: s.unlockedWeapons,
  equippedWeaponId: s.equippedWeaponId,
  unlockedAttachments: s.unlockedAttachments,
  equippedAttachments: s.equippedAttachments,
  suitUpgrades: s.suitUpgrades,
  devicePreferences: s.devicePreferences,
};
localStorage.setItem(STORAGE_KEY, encodeSave(snapshot));
},

setScreen: (activeScreen) => set({ activeScreen, isPaused: false }),

selectLevel: (level) => {
const clamped = Math.max(1, Math.min(level, get().highestUnlockedLevel));
set({
  currentLevel: clamped,
  currentAct: Math.min(10, Math.ceil(clamped / 10)),
});
get().saveToDisk();
},

setDifficulty: (difficulty) => {
set({ difficulty });
get().saveToDisk();
},

setDeviceMode: (mode) => {
set((s) => ({ devicePreferences: { ...s.devicePreferences, mode } }));
get().saveToDisk();
},

updateSensitivity: (sensitivity) => {
set((s) => ({ devicePreferences: { ...s.devicePreferences, sensitivity } }));
get().saveToDisk();
},

unlockWeapon: (weaponId) => {
const weapon = WEAPONS[weaponId];
const s = get();
if (!weapon || s.unlockedWeapons.includes(weaponId) || s.scrap < weapon.scrapCost) {
  return false;
}
set({
  scrap: s.scrap - weapon.scrapCost,
  unlockedWeapons: [...s.unlockedWeapons, weaponId],
  equippedWeaponId: weaponId,
  equippedAttachments: { ...s.equippedAttachments, [weaponId]: {} },
});
get().saveToDisk();
return true;
},

equipWeapon: (weaponId) => {
if (!get().unlockedWeapons.includes(weaponId)) return;
set({ equippedWeaponId: weaponId });
get().saveToDisk();
},

unlockAttachment: (attachmentId) => {
const att = ATTACHMENTS[attachmentId];
const s = get();
if (!att || s.unlockedAttachments.includes(attachmentId) || s.scrap < att.scrapCost) {
  return false;
}
set({
  scrap: s.scrap - att.scrapCost,
  unlockedAttachments: [...s.unlockedAttachments, attachmentId],
});
get().saveToDisk();
return true;
},

equipAttachment: (weaponId, slot, attachmentId) => {
const s = get();
if (attachmentId && !s.unlockedAttachments.includes(attachmentId)) return;
const currentWeaponSlots = s.equippedAttachments[weaponId] || {};
set({
  equippedAttachments: {
    ...s.equippedAttachments,
    [weaponId]: {
      ...currentWeaponSlots,
      [slot]: attachmentId,
    },
  },
});
get().saveToDisk();
},

upgradeSuitStat: (stat) => {
const s = get();
const currentLvl = s.suitUpgrades[stat];
const cost = currentLvl * 160;
if (currentLvl >= 5 || s.scrap < cost) return false;
const nextUpgrades = { ...s.suitUpgrades, [stat]: currentLvl + 1 };
const newMaxHealth = 100 + (nextUpgrades.armorPlatingLevel - 1) * 20;
set({
  scrap: s.scrap - cost,
  suitUpgrades: nextUpgrades,
  maxHealth: newMaxHealth,
  health: newMaxHealth,
});
get().saveToDisk();
return true;
},

startMission: (levelNumber) => {
const s = get();
const targetLevel = levelNumber ?? s.currentLevel;
const maxHp = 100 + (s.suitUpgrades.armorPlatingLevel - 1) * 20;
set({
  currentLevel: targetLevel,
  currentAct: Math.min(10, Math.ceil(targetLevel / 10)),
  activeScreen: 'PLAYING',
  isPaused: false,
  isHackingActive: false,
  activeTerminalId: null,
  health: maxHp,
  maxHealth: maxHp,
  battery: 100,
  flashlightOn: true,
  sonarCooldownRemaining: 0,
  lastSonarTimestamp: -999,
  alarmTriggered: false,
  missionStats: {
    shotsFired: 0,
    shotsHit: 0,
    stealthKills: 0,
    combatKills: 0,
    scrapCollected: 0,
    elapsedSeconds: 0,
    terminalsHacked: 0,
  },
});
},

triggerSonarPing: (cooldownSec) => {
const s = get();
if (s.sonarCooldownRemaining > 0) return false;
set({
  sonarCooldownRemaining: cooldownSec,
  lastSonarTimestamp: performance.now() / 1000,
});
return true;
},

toggleFlashlight: () => {
const s = get();
if (s.battery <= 0) {
  set({ flashlightOn: false });
  return;
}
set({ flashlightOn: !s.flashlightOn });
},

consumeBattery: (amount) => {
const s = get();
if (!s.flashlightOn || amount <= 0) return;
const capacityMult = 1 + (s.suitUpgrades.batteryCapacityLevel - 1) * 0.2;
const nextBattery = Math.max(0, s.battery - amount / capacityMult);
set({
  battery: nextBattery,
  flashlightOn: nextBattery > 0,
});
},

applyDamage: (amount) => {
set((s) => ({ health: Math.max(0, s.health - amount) }));
},

addScrap: (amount) => {
set((s) => ({
  scrap: s.scrap + amount,
  missionStats: {
    ...s.missionStats,
    scrapCollected: s.missionStats.scrapCollected + amount,
  },
}));
},

openHackingTerminal: (terminalId) => {
if (document.pointerLockElement) {
  document.exitPointerLock();
}
set({ isHackingActive: true, activeTerminalId: terminalId });
},

completeHackingTerminal: (success, triggerAlarmOnFail) => {
set((s) => ({
  isHackingActive: false,
  activeTerminalId: null,
  alarmTriggered: success ? s.alarmTriggered : s.alarmTriggered || triggerAlarmOnFail,
  missionStats: {
    ...s.missionStats,
    terminalsHacked: success
      ? s.missionStats.terminalsHacked + 1
      : s.missionStats.terminalsHacked,
  },
}));
},

recordShot: (hit) => {
set((s) => ({
  missionStats: {
    ...s.missionStats,
    shotsFired: s.missionStats.shotsFired + 1,
    shotsHit: s.missionStats.shotsHit + (hit ? 1 : 0),
  },
}));
},

recordKill: (isStealth) => {
set((s) => ({
  missionStats: {
    ...s.missionStats,
    stealthKills: s.missionStats.stealthKills + (isStealth ? 1 : 0),
    combatKills: s.missionStats.combatKills + (isStealth ? 0 : 1),
  },
}));
},

completeMissionSuccess: () => {
const s = get();
const nextLevel = s.currentLevel + 1;
const nextUnlocked = Math.max(s.highestUnlockedLevel, nextLevel);
set({
  activeScreen: 'DEBRIEF',
  highestUnlockedLevel: nextUnlocked,
  currentLevel: nextLevel,
  currentAct: Math.min(10, Math.ceil(nextLevel / 10)),
});
if (document.pointerLockElement) {
  document.exitPointerLock();
}
get().saveToDisk();
},

handlePlayerDeath: (isPermadeath) => {
if (document.pointerLockElement) {
  document.exitPointerLock();
}
if (isPermadeath) {
  set((s) => ({
    scrap: Math.max(0, s.scrap - s.missionStats.scrapCollected),
    activeScreen: 'MENU',
  }));
  get().saveToDisk();
} else {
  get().startMission(get().currentLevel);
}
},
}));
