import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../store/useGameStore';
import { WEAPONS, ATTACHMENTS } from '../config/weaponCatalog';

export interface ComputedWeaponStats {
  damage: number;
  fireRateRPM: number;
  recoil: number;
  mobility: number;
  magSize: number;
  reloadSec: number;
  noiseRadius: number;
  adsZoomFov: number;
  hasLaser: boolean;
  hasSilencer: boolean;
  hasHolo: boolean;
  hasThermal: boolean;
  hasDrumMag: boolean;
  fireModes: ('SEMI' | 'BURST' | 'AUTO')[];
}

export function useComputedWeaponStats(weaponId: string): ComputedWeaponStats {
  const equippedAttachments = useGameStore((s) => s.equippedAttachments[weaponId] || {});

  return useMemo(() => {
    const base = WEAPONS[weaponId]?.baseStats ?? WEAPONS.mk23_whisper.baseStats;
    let damage = base.damage;
    let fireRateRPM = base.fireRateRPM;
    let recoil = base.recoil;
    let mobility = base.mobility;
    let magSize = base.magSize;
    let noiseRadius = base.noiseRadius;
    let adsZoomFov = 62;
    let hasLaser = false;

    const slotValues = Object.values(equippedAttachments);
    for (const attId of slotValues) {
      if (!attId || !ATTACHMENTS[attId]) continue;
      const mod = ATTACHMENTS[attId].modifiers;
      if (mod.damageDelta) damage += mod.damageDelta;
      if (mod.fireRateDelta) fireRateRPM += mod.fireRateDelta;
      if (mod.recoilMultiplier) recoil *= mod.recoilMultiplier;
      if (mod.mobilityDelta) mobility += mod.mobilityDelta;
      if (mod.magSizeBonus) magSize += mod.magSizeBonus;
      if (mod.noiseRadiusMultiplier) noiseRadius *= mod.noiseRadiusMultiplier;
      if (mod.adsZoomFov) adsZoomFov = mod.adsZoomFov;
      if (mod.enablesLaserSight) hasLaser = true;
    }

    return {
      damage: Math.round(damage),
      fireRateRPM: Math.round(fireRateRPM),
      recoil: Math.max(5, Math.min(100, Math.round(recoil))),
      mobility: Math.max(20, Math.min(100, Math.round(mobility))),
      magSize: Math.round(magSize),
      reloadSec: base.reloadSec,
      noiseRadius: Math.round(noiseRadius),
      adsZoomFov,
      hasLaser,
      hasSilencer: equippedAttachments.MUZZLE === 'monolith_silencer',
      hasHolo: equippedAttachments.OPTIC === 'holo_sight',
      hasThermal: equippedAttachments.OPTIC === 'thermal_optic',
      hasDrumMag: equippedAttachments.MAGAZINE === 'ext_drum_mag',
      fireModes: base.fireModes,
    };
  }, [weaponId, equippedAttachments]);
}

interface WeaponRigProps {
  weaponId: string;
  recoilKickRef: React.MutableRefObject<number>;
  muzzleFlashRef: React.MutableRefObject<number>;
  adsProgressRef: React.MutableRefObject<number>;
  isReloading: boolean;
}

export const WeaponRig: React.FC<WeaponRigProps> = ({
  weaponId,
  recoilKickRef,
  muzzleFlashRef,
  adsProgressRef,
  isReloading,
}) => {
  const stats = useComputedWeaponStats(weaponId);
  const isRifle = weaponId === 'valkyrie_ar';
  const isSmg = weaponId === 'spectre_smg';
  const barrelLength = isRifle ? 0.52 : isSmg ? 0.36 : 0.24;

  // Interpolate hip-fire to ADS offset
  const adsT = adsProgressRef.current;
  const kick = recoilKickRef.current;
  const posX = THREE.MathUtils.lerp(0.22, 0.0, adsT);
  const posY = THREE.MathUtils.lerp(-0.2, -0.135, adsT) - (isReloading ? 0.14 : 0);
  const posZ = THREE.MathUtils.lerp(-0.42, -0.32, adsT) + kick * 0.08;
  const rotX = kick * 0.22 - (isReloading ? 0.45 : 0);

  return (
    <group position={[posX, posY, posZ]} rotation={[rotX, 0, 0]}>
      {/* Receiver Body */}
      <mesh castShadow>
        <boxGeometry args={[0.055, 0.085, 0.32]} />
        <meshStandardMaterial color="#18222F" metalness={0.85} roughness={0.28} />
      </mesh>

      {/* Upper Picatinny Rail */}
      <mesh position={[0, 0.048, -0.02]}>
        <boxGeometry args={[0.036, 0.014, 0.28]} />
        <meshStandardMaterial color="#0F1722" metalness={0.9} roughness={0.35} />
      </mesh>

      {/* Barrel */}
      <mesh position={[0, 0.018, -0.16 - barrelLength / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.012, 0.014, barrelLength, 12]} />
        <meshStandardMaterial color="#273549" metalness={0.92} roughness={0.2} />
      </mesh>

      {/* Magazine */}
      <mesh position={[0, -0.095, -0.03]} rotation={[0.16, 0, 0]}>
        <boxGeometry args={[0.038, stats.hasDrumMag ? 0.19 : 0.13, stats.hasDrumMag ? 0.085 : 0.055]} />
        <meshStandardMaterial color="#111822" metalness={0.6} roughness={0.5} />
      </mesh>

      {/* Optic Attachment */}
      {(stats.hasHolo || stats.hasThermal) && (
        <group position={[0, 0.075, 0.02]}>
          <mesh>
            <boxGeometry args={[0.046, 0.042, 0.075]} />
            <meshStandardMaterial color="#0E151E" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.004, 0]}>
            <planeGeometry args={[0.032, 0.026]} />
            <meshBasicMaterial
              color={stats.hasThermal ? '#FF2A55' : '#00F0FF'}
              transparent
              opacity={0.45}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}

      {/* Muzzle Attachment (Silencer or Brake) */}
      {stats.hasSilencer ? (
        <mesh
          position={[0, 0.018, -0.16 - barrelLength - 0.09]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.022, 0.022, 0.18, 16]} />
          <meshStandardMaterial color="#0D131A" metalness={0.88} roughness={0.35} />
        </mesh>
      ) : (
        <mesh position={[0, 0.018, -0.16 - barrelLength - 0.02]}>
          <boxGeometry args={[0.028, 0.028, 0.045]} />
          <meshStandardMaterial color="#334155" metalness={0.9} roughness={0.25} />
        </mesh>
      )}

      {/* Underbarrel Tactical Laser */}
      {stats.hasLaser && (
        <group position={[0.032, -0.01, -0.14]}>
          <mesh>
            <boxGeometry args={[0.024, 0.024, 0.06]} />
            <meshStandardMaterial color="#0F172A" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, -9.0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.0018, 0.0018, 18, 6]} />
            <meshBasicMaterial color="#00F0FF" transparent opacity={0.55} />
          </mesh>
        </group>
      )}

      {/* Dynamic Muzzle Flash */}
      {muzzleFlashRef.current > 0.05 && !stats.hasSilencer && (
        <pointLight
          position={[0, 0.02, -0.16 - barrelLength - 0.08]}
          color="#FFB800"
          intensity={muzzleFlashRef.current * 8}
          distance={7}
        />
      )}
    </group>
  );
};
