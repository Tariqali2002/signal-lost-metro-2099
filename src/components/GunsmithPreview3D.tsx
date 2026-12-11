import React, { useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { WeaponRig } from './WeaponRig';

interface GunsmithPreview3DProps {
  weaponId: string;
}

const RotatingGunBench: React.FC<{ weaponId: string }> = ({ weaponId }) => {
  const groupRef = useRef<THREE.Group>(null);
  const zeroRef = useRef(0);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.45;
    }
  });

  return (
    <group ref={groupRef} scale={[2.4, 2.4, 2.4]} position={[0, 0.05, 0]}>
      {/* Center the WeaponRig for workbench inspection */}
      <group position={[-0.22, 0.2, 0.42]}>
        <WeaponRig
          weaponId={weaponId}
          recoilKickRef={zeroRef}
          muzzleFlashRef={zeroRef}
          adsProgressRef={zeroRef}
          isReloading={false}
        />
      </group>
    </group>
  );
};

export const GunsmithPreview3D: React.FC<GunsmithPreview3DProps> = ({ weaponId }) => {
  return (
    <div className="w-full h-64 sm:h-80 rounded-lg border border-[#1E2D3D] bg-[#070B10] overflow-hidden relative">
      <Canvas camera={{ position: [0, 0.35, 1.45], fov: 45 }} dpr={[1, 2]}>
        <color attach="background" args={['#070B10']} />
        <ambientLight intensity={0.8} />
        <spotLight position={[2, 3, 2]} intensity={25} color="#00F0FF" angle={0.6} penumbra={0.5} />
        <pointLight position={[-2, -1, -2]} intensity={8} color="#FFB800" />
        <gridHelper args={[4, 16, '#00F0FF', '#13202E']} position={[0, -0.35, 0]} />
        <RotatingGunBench weaponId={weaponId} />
        <OrbitControls enableZoom={false} enablePan={false} />
      </Canvas>
      <div className="absolute bottom-2 right-3 text-[11px] font-mono text-cyan-400/80 pointer-events-none">
        DRAG TO INSPECT // 360° WORKBENCH
      </div>
    </div>
  );
};
