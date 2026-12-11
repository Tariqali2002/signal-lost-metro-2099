import React, { useCallback } from 'react';
import * as THREE from 'three';
import { SpawnEntity } from '../engine/SectorGenerator';
import { EnemyUnit, EnemyRuntimeData } from './EnemyUnit';
import { AcousticPulse } from './PlayerController';
import { useGameStore } from '../store/useGameStore';
import { DIFFICULTY_CONFIGS } from '../config/difficultyConfig';

interface EnemyManagerProps {
  enemies: SpawnEntity[];
  playerPositionRef: React.MutableRefObject<THREE.Vector3>;
  acousticPulseRef: React.MutableRefObject<AcousticPulse | null>;
  runtimeRegistryRef: React.MutableRefObject<Map<string, EnemyRuntimeData>>;
}

export const EnemyManager: React.FC<EnemyManagerProps> = ({
  enemies,
  playerPositionRef,
  acousticPulseRef,
  runtimeRegistryRef,
}) => {
  const applyDamage = useGameStore((s) => s.applyDamage);
  const handlePlayerDeath = useGameStore((s) => s.handlePlayerDeath);
  const difficulty = useGameStore((s) => s.difficulty);

  const handleDamagePlayer = useCallback(
    (dmg: number) => {
      applyDamage(dmg);
      const remainingHp = useGameStore.getState().health;
      if (remainingHp <= 0) {
        const isPermadeath = DIFFICULTY_CONFIGS[difficulty].checkpointMode === 'PERMADEATH';
        handlePlayerDeath(isPermadeath);
      }
    },
    [applyDamage, handlePlayerDeath, difficulty]
  );

  return (
    <group name="enemy-squad-manager">
      {enemies.map((entity) => (
        <EnemyUnit
          key={entity.id}
          entity={entity}
          playerPositionRef={playerPositionRef}
          acousticPulseRef={acousticPulseRef}
          runtimeRegistryRef={runtimeRegistryRef}
          onDamagePlayer={handleDamagePlayer}
        />
      ))}
    </group>
  );
};

export function evaluateBulletHit(
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  damage: number,
  registry: Map<string, EnemyRuntimeData>,
  onKill: (isStealth: boolean) => void
): boolean {
  let closestEnemy: EnemyRuntimeData | null = null;
  let closestDist = 45;

  const ray = new THREE.Ray(origin, direction);
  const targetCenter = new THREE.Vector3();

  registry.forEach((enemy) => {
    if (enemy.state === 'DEAD' || enemy.hp <= 0) return;
    targetCenter.set(enemy.position.x, enemy.position.y + 0.2, enemy.position.z);
    const distToRay = ray.distanceSqToPoint(targetCenter);
    const hitRadiusSq = enemy.archetype === 'HEAVY_JUGGERNAUT' ? 0.85 : 0.55;

    if (distToRay <= hitRadiusSq) {
      const distFromOrigin = origin.distanceTo(targetCenter);
      if (distFromOrigin < closestDist) {
        closestDist = distFromOrigin;
        closestEnemy = enemy;
      }
    }
  });

  if (closestEnemy) {
    const target = closestEnemy as EnemyRuntimeData;
    const wasUnaware = target.state === 'PATROL' || target.state === 'INVESTIGATE';
    const finalDamage = wasUnaware ? Math.round(damage * 1.75) : damage;
    target.hp = Math.max(0, target.hp - finalDamage);
    if (target.hp === 0) {
      target.state = 'DEAD';
      onKill(wasUnaware);
    } else {
      target.state = 'COMBAT';
    }
    return true;
  }

  return false;
}