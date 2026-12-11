import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { GeneratedSectorLayout } from './SectorGenerator';
import { createSonarWorldMaterial } from './SonarShaderMaterial';
import { useGameStore } from '../store/useGameStore';

interface ModularSectorMeshProps {
layout: GeneratedSectorLayout;
playerPositionRef: React.MutableRefObject<THREE.Vector3>;
sonarMaterialRef: React.MutableRefObject<THREE.ShaderMaterial | null>;
}

export const ModularSectorMesh: React.FC<ModularSectorMeshProps> = ({
layout,
playerPositionRef,
sonarMaterialRef,
}) => {
const lastSonarTimestamp = useGameStore((s) => s.lastSonarTimestamp);
const sonarRangeLevel = useGameStore((s) => s.suitUpgrades.sonarRangeLevel);

const worldMaterial = useMemo(() => {
const mat = createSonarWorldMaterial('#101720', '#00F0FF');
sonarMaterialRef.current = mat;
return mat;
}, [sonarMaterialRef]);

const maxSonarRadius = 38 + (sonarRangeLevel - 1) * 6;
const pingOriginRef = useRef(new THREE.Vector3());
const prevPingTimeRef = useRef(-999);

useFrame(() => {
const now = performance.now() / 1000;
if (lastSonarTimestamp !== prevPingTimeRef.current) {
  prevPingTimeRef.current = lastSonarTimestamp;
  pingOriginRef.current.copy(playerPositionRef.current);
  worldMaterial.uniforms.uSonarOrigin.value.copy(pingOriginRef.current);
}

const elapsed = now - lastSonarTimestamp;
const waveSpeed = 24.0;
const currentRadius = elapsed * waveSpeed;

if (elapsed >= 0 && currentRadius <= maxSonarRadius) {
  worldMaterial.uniforms.uSonarRadius.value = currentRadius;
  worldMaterial.uniforms.uSonarMaxRadius.value = maxSonarRadius;
  worldMaterial.uniforms.uSonarIntensity.value = 1.0;
} else {
  worldMaterial.uniforms.uSonarIntensity.value = 0.0;
}
});

return (
<group name="sector-architecture">
  {layout.modules.map((mod) => {
    const [x, , z] = mod.position;
    const [w, h, d] = mod.size;
    const wallThickness = 0.6;

    return (
      <RigidBody key={mod.id} type="fixed" colliders={false}>
        <CuboidCollider args={[w / 2, 0.25, d / 2]} position={[x, -0.25, z]} />
        <mesh position={[x, -0.25, z]} material={worldMaterial} receiveShadow>
          <boxGeometry args={[w, 0.5, d]} />
        </mesh>

        <mesh position={[x, h + 0.25, z]} material={worldMaterial}>
          <boxGeometry args={[w, 0.5, d]} />
        </mesh>

        <CuboidCollider
          args={[wallThickness / 2, h / 2, d / 2]}
          position={[x - w / 2, h / 2, z]}
        />
        <mesh position={[x - w / 2, h / 2, z]} material={worldMaterial}>
          <boxGeometry args={[wallThickness, h, d]} />
        </mesh>

        <CuboidCollider
          args={[wallThickness / 2, h / 2, d / 2]}
          position={[x + w / 2, h / 2, z]}
        />
        <mesh position={[x + w / 2, h / 2, z]} material={worldMaterial}>
          <boxGeometry args={[wallThickness, h, d]} />
        </mesh>

        {mod.hasWaterFloor && (
          <mesh position={[x, 0.04, z]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[w - 0.8, d - 0.8]} />
            <meshStandardMaterial
              color="#051824"
              roughness={0.12}
              metalness={0.85}
              transparent
              opacity={0.78}
            />
          </mesh>
        )}

        {mod.pillars.map(([px, py, pz], idx) => (
          <React.Fragment key={idx}>
            <CuboidCollider args={[0.65, h / 2, 0.65]} position={[px, py, pz]} />
            <mesh position={[px, py, pz]} material={worldMaterial} castShadow>
              <boxGeometry args={[1.3, h, 1.3]} />
            </mesh>
          </React.Fragment>
        ))}
      </RigidBody>
    );
  })}
</group>
);
};
