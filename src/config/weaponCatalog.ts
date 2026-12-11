export type AttachmentSlot = 'OPTIC' | 'MUZZLE' | 'UNDERBARREL' | 'MAGAZINE';

export interface WeaponAttachment {
id: string;
name: string;
slot: AttachmentSlot;
scrapCost: number;
description: string;
modifiers: {
damageDelta?: number;
fireRateDelta?: number;
recoilMultiplier?: number;
mobilityDelta?: number;
magSizeBonus?: number;
noiseRadiusMultiplier?: number;
adsZoomFov?: number;
enablesLaserSight?: boolean;
};
}

export interface WeaponBlueprint {
id: string;
name: string;
category: 'SIDEARM' | 'SMG' | 'RIFLE' | 'RAIL_CARBINE';
scrapCost: number;
baseStats: {
damage: number;
fireRateRPM: number;
recoil: number;
mobility: number;
magSize: number;
reloadSec: number;
noiseRadius: number;
fireModes: ('SEMI' | 'BURST' | 'AUTO')[];
};
compatibleAttachments: string[];
}

export const ATTACHMENTS: Record<string, WeaponAttachment> = {
holo_sight: {
id: 'holo_sight',
name: 'VX-9 Holographic Sight',
slot: 'OPTIC',
scrapCost: 120,
description: 'Crisp cyan reticle with 1.4x low-light optical clarity.',
modifiers: { adsZoomFov: 56, mobilityDelta: -2 },
},
thermal_optic: {
id: 'thermal_optic',
name: 'FLIR-2099 Micro Thermal',
slot: 'OPTIC',
scrapCost: 340,
description: 'Highlights warm targets through smoke and fog during ADS.',
modifiers: { adsZoomFov: 48, mobilityDelta: -6 },
},
monolith_silencer: {
id: 'monolith_silencer',
name: 'Cryo-Baffle Suppressor',
slot: 'MUZZLE',
scrapCost: 180,
description: 'Reduces gunshot acoustic signature by 72% and tames vertical climb.',
modifiers: { noiseRadiusMultiplier: 0.28, recoilMultiplier: 0.88, mobilityDelta: -4 },
},
compensator_brake: {
id: 'compensator_brake',
name: 'Vektor Muzzle Brake',
slot: 'MUZZLE',
scrapCost: 150,
description: 'Redirects gases to slash recoil by 24%, but increases acoustic flash.',
modifiers: { recoilMultiplier: 0.76, noiseRadiusMultiplier: 1.25 },
},
tac_laser_light: {
id: 'tac_laser_light',
name: 'IR-Cyan Laser + High-Lumen Diode',
slot: 'UNDERBARREL',
scrapCost: 140,
description: 'Projects visible targeting laser for hip-fire precision.',
modifiers: { enablesLaserSight: true, recoilMultiplier: 0.92 },
},
ext_drum_mag: {
id: 'ext_drum_mag',
name: 'Polymer Extended Casket Mag',
slot: 'MAGAZINE',
scrapCost: 200,
description: '+15 rounds capacity at the cost of slight handling speed.',
modifiers: { magSizeBonus: 15, mobilityDelta: -7 },
},
};

export const WEAPONS: Record<string, WeaponBlueprint> = {
mk23_whisper: {
id: 'mk23_whisper',
name: 'MK-23 "WRAITH" PISTOL',
category: 'SIDEARM',
scrapCost: 0,
baseStats: {
  damage: 34,
  fireRateRPM: 380,
  recoil: 24,
  mobility: 96,
  magSize: 15,
  reloadSec: 1.3,
  noiseRadius: 18,
  fireModes: ['SEMI'],
},
compatibleAttachments: ['holo_sight', 'monolith_silencer', 'tac_laser_light'],
},
spectre_smg: {
id: 'spectre_smg',
name: 'KR-7 SPECTRE PDW',
category: 'SMG',
scrapCost: 280,
baseStats: {
  damage: 26,
  fireRateRPM: 780,
  recoil: 38,
  mobility: 88,
  magSize: 30,
  reloadSec: 1.75,
  noiseRadius: 28,
  fireModes: ['AUTO', 'BURST', 'SEMI'],
},
compatibleAttachments: [
  'holo_sight',
  'thermal_optic',
  'monolith_silencer',
  'compensator_brake',
  'tac_laser_light',
  'ext_drum_mag',
],
},
valkyrie_ar: {
id: 'valkyrie_ar',
name: 'AR-99 VALKYRIE CARBINE',
category: 'RIFLE',
scrapCost: 520,
baseStats: {
  damage: 42,
  fireRateRPM: 620,
  recoil: 52,
  mobility: 74,
  magSize: 30,
  reloadSec: 2.1,
  noiseRadius: 42,
  fireModes: ['AUTO', 'SEMI'],
},
compatibleAttachments: [
  'holo_sight',
  'thermal_optic',
  'monolith_silencer',
  'compensator_brake',
  'tac_laser_light',
  'ext_drum_mag',
],
},
};
