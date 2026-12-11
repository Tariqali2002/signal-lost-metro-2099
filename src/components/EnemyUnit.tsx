import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { SpawnEntity } from '../engine/SectorGenerator';
import { createThermalHighlightMaterial } from '../engine/SonarShaderMaterial';
import { useGameStore } from '../store/useGameStore';
import { DIFFICULTY_CONFIGS } from '../config/difficultyConfig';
import { AcousticPulse } from './PlayerController';
import { soundSynth } from '../engine/SoundSynth';

export type AIState = 'PATROL' | 'INVESTIGATE' | 'FLANK' | 'COMBAT' | 'DEAD';

export interface EnemyRuntimeData {
id: string;
position: THREE.Vector3;
state: AIState;
hp: number;
maxHp: number;
archetype: SpawnEntity['archetype'];
}

interface EnemyUnitProps {
entity: SpawnEntity;
playerPositionRef: React.MutableRefObject<THREE.Vector3>;
acousticPulseRef: React.MutableRefObject<AcousticPulse | null>;
runtimeRegistryRef: React.MutableRefObject<Map<string, EnemyRuntimeData>>;
onDamagePlayer: (dmg: number) => void;
}

const ARCHETYPE_SPECS: Record<
SpawnEntity['archetype'],
{
maxHp: number;
speed: number;
damage: number;
fireCooldown: number;
visionRange: number;
scale: [number, number, number];
bodyColor: string;
visorColor: string;
}
> = {
STALKER: {
maxHp: 65,
speed: 4.4,
damage: 14,
fireCooldown: 0.9,
visionRange: 16,
scale: [0.65, 1.55, 0.65],
bodyColor: '#1B2430',
visorColor: '#FF2A55',
},
TROOPER: {
maxHp: 100,
speed: 3.1,
damage: 18,
fireCooldown: 1.15,
visionRange: 22,
scale: [0.78, 1.75, 0.78],
bodyColor: '#232F3E',
visorColor: '#FFB800',
},
HEAVY_JUGGERNAUT: {
maxHp: 220,
speed: 2.0,
damage: 28,
fireCooldown: 1.45,
visionRange: 20,
scale: [1.05, 2.0, 1.05],
bodyColor: '#2B1B22',
visorColor: '#FF2A55',
},
DRONE: {
maxHp: 55,
speed: 4.8,
damage: 12,
fireCooldown: 0.75,
visionRange: 26,
scale: [0.7, 0.55, 0.7],
bodyColor: '#13222F',
visorColor: '#00F0FF',
},
};

export const EnemyUnit: React.FC<EnemyUnitProps> = ({
entity,
playerPositionRef,
acousticPulseRef,
runtimeRegistryRef,
onDamagePlayer,
}) => {
const groupRef = useRef<THREE.Group>(null);
const spec = ARCHETYPE_SPECS[entity.archetype];

const difficulty = useGameStore((s) => s.difficulty);
const flashlightOn = useGameStore((s) => s.flashlightOn);
const alarmTriggered = useGameStore((s) => s.alarmTriggered);
const lastSonarTimestamp = useGameStore((s) => s.lastSonarTimestamp);
const sonarRangeLevel = useGameStore((s) => s.suitUpgrades.sonarRangeLevel);
const servoStealthLevel = useGameStore((s) => s.suitUpgrades.servoStealthLevel);
const isPaused = useGameStore((s) => s.isPaused);
const isHackingActive = useGameStore((s) => s.isHackingActive);

const diffConfig = DIFFICULTY_CONFIGS[difficulty];
const maxSonarRadius = 38 + (sonarRangeLevel - 1) * 6;

const thermalMaterial = useMemo(() => createThermalHighlightMaterial('#FF2A55'), []);

const posRef = useRef(new THREE.Vector3(...entity.position));
const stateRef = useRef<AIState>('PATROL');
const hpRef = useRef(spec.maxHp);
const patrolIndexRef = useRef(0);
const investigateTargetRef = useRef(new THREE.Vector3(...entity.position));
const flankSignRef = useRef(Math.random() > 0.5 ? 1 : -1);
const reactionTimerRef = useRef(0);
const attackCooldownRef = useRef(0);
const lastHeardPulseTimeRef = useRef(-999);
const pingOriginRef = useRef(new THREE.Vector3());
const prevPingTimeRef = useRef(-999);

React.useEffect(() => {
const entry: EnemyRuntimeData = {
  id: entity.id,
  position: posRef.current,
  state: 'PATROL',
  hp: spec.maxHp,
  maxHp: spec.maxHp,
  archetype: entity.archetype,
};
runtimeRegistryRef.current.set(entity.id, entry);
return () => {
  runtimeRegistryRef.current.delete(entity.id);
};
}, [entity.id, entity.archetype, spec.maxHp, runtimeRegistryRef]);

useFrame((_, delta) => {
const dt = Math.min(delta, 0.05);
const registryEntry = runtimeRegistryRef.current.get(entity.id);
if (!registryEntry) return;

hpRef.current = registryEntry.hp;
if (hpRef.current <= 0) {
  stateRef.current = 'DEAD';
  registryEntry.state = 'DEAD';
  if (groupRef.current) groupRef.current.visible = false;
  return;
}

const nowSec = performance.now() / 1000;
if (lastSonarTimestamp !== prevPingTimeRef.current) {
  prevPingTimeRef.current = lastSonarTimestamp;
  pingOriginRef.current.copy(playerPositionRef.current);
  thermalMaterial.uniforms.uSonarOrigin.value.copy(pingOriginRef.current);
}
const sonarElapsed = nowSec - lastSonarTimestamp;
const waveRadius = sonarElapsed * 24.0;
if (sonarElapsed >= 0 && waveRadius <= maxSonarRadius) {
  thermalMaterial.uniforms.uSonarRadius.value = waveRadius;
  thermalMaterial.uniforms.uSonarIntensity.value = 1.0;
} else {
  thermalMaterial.uniforms.uSonarIntensity.value = 0.0;
}

if (isPaused || isHackingActive) return;

const currentPos = posRef.current;
const playerPos = playerPositionRef.current;
const toPlayer = new THREE.Vector3().subVectors(playerPos, currentPos);
toPlayer.y = 0;
const distToPlayer = toPlayer.length();
const dirToPlayer = distToPlayer > 0.001 ? toPlayer.clone().normalize() : new THREE.Vector3(0, 0, 1);

const pulse = acousticPulseRef.current;
const stealthDampening = Math.max(0.4, 1 - (servoStealthLevel - 1) * 0.12);
if (pulse && pulse.timestamp !== lastHeardPulseTimeRef.current) {
  lastHeardPulseTimeRef.current = pulse.timestamp;
  const distToSound = currentPos.distanceTo(pulse.origin);
  if (distToSound <= pulse.radius * stealthDampening) {
    investigateTargetRef.current.copy(pulse.origin);
    if (stateRef.current === 'PATROL') {
      stateRef.current = 'INVESTIGATE';
    }
  }
}

if (alarmTriggered && stateRef.current === 'PATROL') {
  investigateTargetRef.current.copy(playerPos);
  stateRef.current = 'INVESTIGATE';
}

const effectiveVisionRange = spec.visionRange * (flashlightOn ? 1.65 : 0.72);
let canSeePlayer = false;
if (distToPlayer <= effectiveVisionRange && groupRef.current) {
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(groupRef.current.quaternion);
  const dot = forward.dot(dirToPlayer);
  if (dot > 0.55 || distToPlayer < 3.2) {
    canSeePlayer = true;
  }
}

if (canSeePlayer) {
  reactionTimerRef.current += dt;
  if (reactionTimerRef.current >= diffConfig.aiReactionTimeSec) {
    stateRef.current =
      diffConfig.aiTacticalFlanking && distToPlayer > 7 && distToPlayer < 18
        ? 'FLANK'
        : 'COMBAT';
  }
} else {
  reactionTimerRef.current = Math.max(0, reactionTimerRef.current - dt * 0.5);
  if (stateRef.current === 'COMBAT' || stateRef.current === 'FLANK') {
    investigateTargetRef.current.copy(playerPos);
    stateRef.current = 'INVESTIGATE';
  }
}

const moveTarget = new THREE.Vector3();
let moveSpeed = spec.speed;

if (stateRef.current === 'PATROL') {
  const wp = entity.patrolPoints[patrolIndexRef.current % entity.patrolPoints.length];
  moveTarget.set(wp[0], currentPos.y, wp[2]);
  moveSpeed = spec.speed * 0.5;
  if (currentPos.distanceTo(moveTarget) < 0.8) {
    patrolIndexRef.current = (patrolIndexRef.current + 1) % entity.patrolPoints.length;
  }
} else if (stateRef.current === 'INVESTIGATE') {
  moveTarget.copy(investigateTargetRef.current);
  moveTarget.y = currentPos.y;
  moveSpeed = spec.speed * 0.85;
  if (currentPos.distanceTo(moveTarget) < 1.2) {
    stateRef.current = 'PATROL';
  }
} else if (stateRef.current === 'FLANK') {
  const perp = new THREE.Vector3(-dirToPlayer.z, 0, dirToPlayer.x).multiplyScalar(
    flankSignRef.current * 4.5
  );
  moveTarget.copy(playerPos).add(perp);
  moveTarget.y = currentPos.y;
  moveSpeed = spec.speed * 1.1;
} else if (stateRef.current === 'COMBAT') {
  const preferredDist = entity.archetype === 'STALKER' ? 1.8 : 6.5;
  if (distToPlayer > preferredDist) {
    moveTarget.copy(playerPos);
    moveTarget.y = currentPos.y;
  } else {
    moveTarget.copy(currentPos);
  }
}

const stepVec = new THREE.Vector3().subVectors(moveTarget, currentPos);
stepVec.y = 0;
if (stepVec.lengthSq() > 0.05) {
  stepVec.normalize();
  currentPos.addScaledVector(stepVec, moveSpeed * dt);
}

const lookDir =
  stateRef.current === 'COMBAT' || stateRef.current === 'FLANK' ? dirToPlayer : stepVec;
if (groupRef.current) {
  const hoverOffset =
    entity.archetype === 'DRONE' ? 1.55 + Math.sin(nowSec * 4) * 0.12 : spec.scale[1] / 2;
  groupRef.current.position.set(currentPos.x, hoverOffset, currentPos.z);
  if (lookDir.lengthSq() > 0.001) {
    const targetAngle = Math.atan2(lookDir.x, lookDir.z);
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      targetAngle,
      dt * 8
    );
  }
}

attackCooldownRef.current = Math.max(0, attackCooldownRef.current - dt);
if (
  (stateRef.current === 'COMBAT' || stateRef.current === 'FLANK') &&
  canSeePlayer &&
  attackCooldownRef.current <= 0
) {
  const maxAttackDist = entity.archetype === 'STALKER' ? 2.4 : 22;
  if (distToPlayer <= maxAttackDist) {
    attackCooldownRef.current = spec.fireCooldown;
    soundSynth.playGunshot(false);
    const hitChance = Math.max(0.35, 0.85 - distToPlayer * 0.02);
    if (Math.random() < hitChance) {
      onDamagePlayer(Math.round(spec.damage * diffConfig.enemyDamageMultiplier));
    }
  }
}

registryEntry.state = stateRef.current;
});

return (
<group ref={groupRef} position={entity.position} name={entity.id}>
  <mesh castShadow>
    <boxGeometry args={spec.scale} />
    <meshStandardMaterial color={spec.bodyColor} roughness={0.45} metalness={0.75} />
  </mesh>

  <mesh position={[0, spec.scale[1] * 0.32, spec.scale[2] * 0.51]}>
    <boxGeometry args={[spec.scale[0] * 0.65, 0.12, 0.04]} />
    <meshBasicMaterial color={spec.visorColor} />
  </mesh>

  <mesh material={thermalMaterial} scale={[1.06, 1.04, 1.06]}>
    <boxGeometry args={spec.scale} />
  </mesh>
</group>
);
};
