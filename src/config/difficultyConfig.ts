export type DifficultyKey = 'EASY' | 'MEDIUM' | 'HARD' | 'EXPERT';

export interface DifficultyConfig {
id: DifficultyKey;
codename: string;
tagline: string;
recoilMultiplier: number;
enemyDamageMultiplier: number;
aiReactionTimeSec: number;
aiTacticalFlanking: boolean;
batteryDrainPerSec: number;
sonarCooldownSec: number;
sonarAlertRadius: number;
lootMultiplier: number;
showMinimap: boolean;
zeroHudMode: boolean;
hackTimerSec: number | null;
failedHackTriggersAlarm: boolean;
checkpointMode: 'AUTO' | 'SINGLE_MID' | 'LEVEL_START' | 'PERMADEATH';
}

export const DIFFICULTY_CONFIGS: Record<DifficultyKey, DifficultyConfig> = {
EASY: {
id: 'EASY',
codename: 'ROOKIE',
tagline: 'Recon simulation. Infinite suit power & tactical auto-saves.',
recoilMultiplier: 0.6,
enemyDamageMultiplier: 0.75,
aiReactionTimeSec: 1.2,
aiTacticalFlanking: false,
batteryDrainPerSec: 0,
sonarCooldownSec: 6,
sonarAlertRadius: 14,
lootMultiplier: 2.0,
showMinimap: true,
zeroHudMode: false,
hackTimerSec: null,
failedHackTriggersAlarm: false,
checkpointMode: 'AUTO',
},
MEDIUM: {
id: 'MEDIUM',
codename: 'OPERATIVE',
tagline: 'Standard Metro deployment. Balanced resource management.',
recoilMultiplier: 1.0,
enemyDamageMultiplier: 1.0,
aiReactionTimeSec: 0.7,
aiTacticalFlanking: true,
batteryDrainPerSec: 0.65,
sonarCooldownSec: 12,
sonarAlertRadius: 24,
lootMultiplier: 1.0,
showMinimap: true,
zeroHudMode: false,
hackTimerSec: 25,
failedHackTriggersAlarm: false,
checkpointMode: 'SINGLE_MID',
},
HARD: {
id: 'HARD',
codename: 'VETERAN',
tagline: 'Radar disabled. Hostiles flank in coordinated squads.',
recoilMultiplier: 1.4,
enemyDamageMultiplier: 1.35,
aiReactionTimeSec: 0.4,
aiTacticalFlanking: true,
batteryDrainPerSec: 1.15,
sonarCooldownSec: 25,
sonarAlertRadius: 36,
lootMultiplier: 0.5,
showMinimap: false,
zeroHudMode: false,
hackTimerSec: 16,
failedHackTriggersAlarm: true,
checkpointMode: 'LEVEL_START',
},
EXPERT: {
id: 'EXPERT',
codename: 'GHOST',
tagline: 'Zero HUD. Lethal ballistics. Permadeath sector wipe.',
recoilMultiplier: 1.75,
enemyDamageMultiplier: 2.0,
aiReactionTimeSec: 0.25,
aiTacticalFlanking: true,
batteryDrainPerSec: 1.85,
sonarCooldownSec: 30,
sonarAlertRadius: 48,
lootMultiplier: 0.2,
showMinimap: false,
zeroHudMode: true,
hackTimerSec: 12,
failedHackTriggersAlarm: true,
checkpointMode: 'PERMADEATH',
},
};
