import React, { useRef, useState, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { RigidBody, CapsuleCollider, RapierRigidBody } from '@react-three/rapier';
import { UnifiedInputState } from '../hooks/useDeviceControls';
import { useGameStore } from '../store/useGameStore';
import { DIFFICULTY_CONFIGS } from '../config/difficultyConfig';
import { WeaponRig, useComputedWeaponStats } from './WeaponRig';
import { soundSynth } from '../engine/SoundSynth';

export interface AcousticPulse {
  origin: THREE.Vector3;
  radius: number;
  timestamp: number;
}

interface PlayerControllerProps {
  spawnPosition: [number, number, number];
  inputRef: React.MutableRefObject<UnifiedInputState>;
  consumeFrameImpulses: () => void;
  playerPositionRef: React.MutableRefObject<THREE.Vector3>;
  acousticPulseRef: React.MutableRefObject<AcousticPulse | null>;
  onAmmoChange?: (current: number, max: number, mode: string, reloading: boolean) => void;
  onShootRay?: (origin: THREE.Vector3, direction: THREE.Vector3, damage: number) => boolean;
  onInteractRay?: (origin: THREE.Vector3, direction: THREE.Vector3) => void;
  baseFov: number;
}

export const PlayerController: React.FC<PlayerControllerProps> = ({
  spawnPosition,
  inputRef,
  consumeFrameImpulses,
  playerPositionRef,
  acousticPulseRef,
  onAmmoChange,
  onShootRay,
  onInteractRay,
  baseFov,
}) => {
  const rigidBodyRef = useRef<RapierRigidBody>(null);
  const weaponGroupRef = useRef<THREE.Group>(null);
  const spotlightRef = useRef<THREE.SpotLight>(null);
  const spotTargetRef = useRef<THREE.Object3D>(new THREE.Object3D());

  const { camera, scene } = useThree();

  const difficulty = useGameStore((s) => s.difficulty);
  const equippedWeaponId = useGameStore((s) => s.equippedWeaponId);
  const flashlightOn = useGameStore((s) => s.flashlightOn);
  const battery = useGameStore((s) => s.battery);
  const sensitivity = useGameStore((s) => s.devicePreferences.sensitivity);
  const invertY = useGameStore((s) => s.devicePreferences.invertY);
  const isHackingActive = useGameStore((s) => s.isHackingActive);
  const isPaused = useGameStore((s) => s.isPaused);

  const triggerSonarPing = useGameStore((s) => s.triggerSonarPing);
  const toggleFlashlight = useGameStore((s) => s.toggleFlashlight);
  const consumeBattery = useGameStore((s) => s.consumeBattery);
  const recordShot = useGameStore((s) => s.recordShot);

  const diffConfig = DIFFICULTY_CONFIGS[difficulty];
  const weaponStats = useComputedWeaponStats(equippedWeaponId);

  // Camera Euler angles
  const yawRef = useRef(0);
  const pitchRef = useRef(0);

  // Weapon runtime state
  const [ammo, setAmmo] = useState(weaponStats.magSize);
  const [fireModeIdx, setFireModeIdx] = useState(0);
  const [isReloading, setIsReloading] = useState(false);

  const lastShotTimeRef = useRef(0);
  const triggerWasDownRef = useRef(false);
  const burstRemainingRef = useRef(0);
  const recoilKickRef = useRef(0);
  const recoilPitchOffsetRef = useRef(0);
  const muzzleFlashRef = useRef(0);
  const adsProgressRef = useRef(0);
  const stepTimerRef = useRef(0);

  useEffect(() => {
    setAmmo(weaponStats.magSize);
    setFireModeIdx(0);
    setIsReloading(false);
  }, [equippedWeaponId, weaponStats.magSize]);

  useEffect(() => {
    scene.add(spotTargetRef.current);
    return () => {
      scene.remove(spotTargetRef.current);
    };
  }, [scene]);

  useEffect(() => {
    onAmmoChange?.(
      ammo,
      weaponStats.magSize,
      weaponStats.fireModes[fireModeIdx] || 'SEMI',
      isReloading
    );
  }, [ammo, weaponStats.magSize, weaponStats.fireModes, fireModeIdx, isReloading, onAmmoChange]);

  const startReload = () => {
    if (isReloading || ammo >= weaponStats.magSize) return;
    setIsReloading(true);
    soundSynth.playReloadClick();
    window.setTimeout(() => {
      setAmmo(weaponStats.magSize);
      setIsReloading(false);
      soundSynth.playReloadClick();
    }, weaponStats.reloadSec * 1000);
  };

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const body = rigidBodyRef.current;
    if (!body) return;

    // Tick Sonar cooldown in store
    const currentCooldown = useGameStore.getState().sonarCooldownRemaining;
    if (currentCooldown > 0) {
      useGameStore.setState({ sonarCooldownRemaining: Math.max(0, currentCooldown - dt) });
    }

    if (isPaused || isHackingActive) {
      body.setLinvel({ x: 0, y: body.linvel().y, z: 0 }, true);
      consumeFrameImpulses();
      return;
    }

    const input = inputRef.current;

    // 1. Camera Look (Yaw / Pitch)
    const sensMult = sensitivity;
    yawRef.current -= input.lookDeltaX * sensMult;
    const ySign = invertY ? 1 : -1;
    pitchRef.current = THREE.MathUtils.clamp(
      pitchRef.current + input.lookDeltaY * sensMult * ySign,
      -Math.PI / 2.2,
      Math.PI / 2.2
    );

    // Recover recoil smoothly
    recoilKickRef.current = THREE.MathUtils.lerp(recoilKickRef.current, 0, dt * 14);
    recoilPitchOffsetRef.current = THREE.MathUtils.lerp(recoilPitchOffsetRef.current, 0, dt * 10);
    muzzleFlashRef.current = Math.max(0, muzzleFlashRef.current - dt * 18);

    const effectivePitch = THREE.MathUtils.clamp(
      pitchRef.current + recoilPitchOffsetRef.current,
      -Math.PI / 2.1,
      Math.PI / 2.1
    );

    const euler = new THREE.Euler(effectivePitch, yawRef.current, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);

    // 2. Movement Velocity (Mobility + Sprint + Crouch + ADS)
    const mobilityFactor = 0.75 + (weaponStats.mobility / 100) * 0.35;
    let moveSpeed = 4.6 * mobilityFactor;
    if (input.crouch) moveSpeed *= 0.52;
    else if (input.ads) moveSpeed *= 0.65;
    else if (input.sprint && input.moveZ > 0.2) moveSpeed *= 1.55;

    const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yawRef.current);
    const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), yawRef.current);

    const wishDir = new THREE.Vector3()
      .addScaledVector(forward, input.moveZ)
      .addScaledVector(right, input.moveX);

    if (wishDir.lengthSq() > 1) wishDir.normalize();

    const currentVel = body.linvel();
    body.setLinvel(
      {
        x: wishDir.x * moveSpeed,
        y: currentVel.y,
        z: wishDir.z * moveSpeed,
      },
      true
    );

    // Sync Camera & Player Position Ref
    const pos = body.translation();
    const eyeHeight = input.crouch ? 0.95 : 1.55;
    const horizSpeed = Math.hypot(wishDir.x * moveSpeed, wishDir.z * moveSpeed);

    // Subtle tactical head-bob & footstep acoustics
    let bobY = 0;
    if (horizSpeed > 0.4) {
      stepTimerRef.current += dt * horizSpeed * 1.9;
      bobY = Math.sin(stepTimerRef.current) * 0.035;
      if (Math.sin(stepTimerRef.current) < -0.92 && Math.cos(stepTimerRef.current) > 0) {
        soundSynth.playFootstep(input.sprint);
        if (!input.crouch) {
          acousticPulseRef.current = {
            origin: new THREE.Vector3(pos.x, pos.y, pos.z),
            radius: input.sprint ? 14 : 6,
            timestamp: performance.now() / 1000,
          };
        }
      }
    }

    camera.position.set(pos.x, pos.y + eyeHeight - 1.0 + bobY, pos.z);
    playerPositionRef.current.set(pos.x, pos.y, pos.z);

    // 3. ADS Smooth FoV Zoom
    const targetAds = input.ads && !isReloading ? 1 : 0;
    adsProgressRef.current = THREE.MathUtils.lerp(adsProgressRef.current, targetAds, dt * 12);
    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = THREE.MathUtils.lerp(baseFov, weaponStats.adsZoomFov, adsProgressRef.current);
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
    }

    // Attach First-Person Weapon Rig to Camera Transform
    if (weaponGroupRef.current) {
      weaponGroupRef.current.position.copy(camera.position);
      weaponGroupRef.current.quaternion.copy(camera.quaternion);
    }

    // 4. Flashlight & Battery Drain
    if (input.flashlightPressed) {
      toggleFlashlight();
    }
    if (flashlightOn && diffConfig.batteryDrainPerSec > 0) {
      consumeBattery(diffConfig.batteryDrainPerSec * dt);
    }
    if (spotlightRef.current) {
      spotlightRef.current.position.copy(camera.position);
      const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      spotTargetRef.current.position.copy(camera.position).addScaledVector(lookDir, 10);
      spotTargetRef.current.updateMatrixWorld();
      spotlightRef.current.target = spotTargetRef.current;
      // Flicker when battery < 15%
      const lowFlicker = battery < 15 ? 0.65 + Math.sin(state.clock.elapsedTime * 38) * 0.35 : 1.0;
      spotlightRef.current.intensity = flashlightOn && battery > 0 ? 18 * lowFlicker : 0;
    }

    // 5. Sonar Ping Action
    if (input.sonarPressed) {
      const fired = triggerSonarPing(diffConfig.sonarCooldownSec);
      if (fired) {
        soundSynth.playSonarPing();
        acousticPulseRef.current = {
          origin: playerPositionRef.current.clone(),
          radius: diffConfig.sonarAlertRadius,
          timestamp: performance.now() / 1000,
        };
      }
    }

    // 6. Interact / Hack Raycast
    if (input.interactPressed && onInteractRay) {
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      onInteractRay(camera.position.clone(), dir);
    }

    // 7. Fire Mode & Reload
    if (input.fireModePressed && weaponStats.fireModes.length > 1) {
      setFireModeIdx((prev) => (prev + 1) % weaponStats.fireModes.length);
      soundSynth.playReloadClick();
    }
    if (input.reloadPressed) {
      startReload();
    }

    // 8. Ballistic Firing Engine
    const currentMode = weaponStats.fireModes[fireModeIdx] || 'SEMI';
    const fireIntervalSec = 60 / weaponStats.fireRateRPM;
    const nowSec = performance.now() / 1000;

    if (input.fire && !triggerWasDownRef.current && currentMode === 'BURST') {
      burstRemainingRef.current = 3;
    }

    const wantsToFire =
      currentMode === 'AUTO'
        ? input.fire
        : currentMode === 'BURST'
        ? burstRemainingRef.current > 0
        : input.fire && !triggerWasDownRef.current;

    if (wantsToFire && !isReloading && nowSec - lastShotTimeRef.current >= fireIntervalSec) {
      if (ammo <= 0) {
        if (!triggerWasDownRef.current) soundSynth.playDryFire();
      } else {
        lastShotTimeRef.current = nowSec;
        if (currentMode === 'BURST') burstRemainingRef.current -= 1;

        setAmmo((prev) => Math.max(0, prev - 1));
        soundSynth.playGunshot(weaponStats.hasSilencer);

        // Apply Recoil Kick
        const recoilStrength = (weaponStats.recoil / 100) * diffConfig.recoilMultiplier;
        recoilKickRef.current = Math.min(1.0, recoilKickRef.current + recoilStrength * 0.65);
        recoilPitchOffsetRef.current += recoilStrength * (input.ads ? 0.032 : 0.052);
        yawRef.current += (Math.random() - 0.5) * recoilStrength * 0.025;
        muzzleFlashRef.current = 1.0;

        // Emit Gunshot Noise for AI Detection
        acousticPulseRef.current = {
          origin: playerPositionRef.current.clone(),
          radius: weaponStats.noiseRadius,
          timestamp: nowSec,
        };

        // Cast Hitscan Bullet Ray
        const aimDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
        const spread = input.ads ? 0.003 : 0.022;
        aimDir.x += (Math.random() - 0.5) * spread;
        aimDir.y += (Math.random() - 0.5) * spread;
        aimDir.z += (Math.random() - 0.5) * spread;
        aimDir.normalize();

        const didHit = onShootRay ? onShootRay(camera.position.clone(), aimDir, weaponStats.damage) : false;
        recordShot(didHit);
      }
    }

    triggerWasDownRef.current = input.fire;
    consumeFrameImpulses();
  });

  return (
    <>
      <RigidBody
        ref={rigidBodyRef}
        position={spawnPosition}
        enabledRotations={[false, false, false]}
        linearDamping={0.5}
        mass={75}
        type="dynamic"
        colliders={false}
      >
        <CapsuleCollider args={[0.55, 0.35]} />
      </RigidBody>

      <spotLight
        ref={spotlightRef}
        color="#E0F7FF"
        angle={0.48}
        penumbra={0.55}
        distance={34}
        decay={1.4}
        castShadow
      />

      <group ref={weaponGroupRef}>
        <WeaponRig
          weaponId={equippedWeaponId}
          recoilKickRef={recoilKickRef}
          muzzleFlashRef={muzzleFlashRef}
          adsProgressRef={adsProgressRef}
          isReloading={isReloading}
        />
      </group>
    </>
  );
};
