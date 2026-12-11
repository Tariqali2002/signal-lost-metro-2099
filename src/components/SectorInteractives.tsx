import React, { useState, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { InteractiveNode } from '../engine/SectorGenerator';
import { createThermalHighlightMaterial } from '../engine/SonarShaderMaterial';
import { useGameStore } from '../store/useGameStore';
import { DIFFICULTY_CONFIGS } from '../config/difficultyConfig';
import { soundSynth } from '../engine/SoundSynth';

interface SectorInteractivesProps {
  nodes: InteractiveNode[];
  totalTerminalsRequired: number;
  playerPositionRef: React.MutableRefObject<THREE.Vector3>;
  onPromptChange?: (promptText: string | null) => void;
}

export const SectorInteractives: React.FC<SectorInteractivesProps> = ({
  nodes,
  totalTerminalsRequired,
  playerPositionRef,
  onPromptChange,
}) => {
  const [collectedIds, setCollectedIds] = useState<Set<string>>(new Set());
  const [hackedIds, setHackedIds] = useState<Set<string>>(new Set());

  const difficulty = useGameStore((s) => s.difficulty);
  const terminalsHacked = useGameStore((s) => s.missionStats.terminalsHacked);
  const lastSonarTimestamp = useGameStore((s) => s.lastSonarTimestamp);
  const sonarRangeLevel = useGameStore((s) => s.suitUpgrades.sonarRangeLevel);
  const activeTerminalId = useGameStore((s) => s.activeTerminalId);

  const addScrap = useGameStore((s) => s.addScrap);
  const openHackingTerminal = useGameStore((s) => s.openHackingTerminal);
  const completeMissionSuccess = useGameStore((s) => s.completeMissionSuccess);

  const lootMultiplier = DIFFICULTY_CONFIGS[difficulty].lootMultiplier;
  const maxSonarRadius = 38 + (sonarRangeLevel - 1) * 6;

  const lootThermalMat = useMemo(() => createThermalHighlightMaterial('#FFB800'), []);
  const pingOriginRef = useRef(new THREE.Vector3());
  const prevPingTimeRef = useRef(-999);
  const lastPromptRef = useRef<string | null>(null);

  React.useEffect(() => {
    if (terminalsHacked > hackedIds.size && activeTerminalId === null) {
      const unhacked = nodes.find((n) => n.kind === 'HACK_TERMINAL' && !hackedIds.has(n.id));
      if (unhacked) {
        setHackedIds((prev) => new Set(prev).add(unhacked.id));
      }
    }
  }, [terminalsHacked, activeTerminalId, hackedIds, nodes]);

  useFrame(() => {
    const nowSec = performance.now() / 1000;
    if (lastSonarTimestamp !== prevPingTimeRef.current) {
      prevPingTimeRef.current = lastSonarTimestamp;
      pingOriginRef.current.copy(playerPositionRef.current);
      lootThermalMat.uniforms.uSonarOrigin.value.copy(pingOriginRef.current);
    }
    const elapsed = nowSec - lastSonarTimestamp;
    const waveRadius = elapsed * 24.0;
    if (elapsed >= 0 && waveRadius <= maxSonarRadius) {
      lootThermalMat.uniforms.uSonarRadius.value = waveRadius;
      lootThermalMat.uniforms.uSonarIntensity.value = 1.0;
    } else {
      lootThermalMat.uniforms.uSonarIntensity.value = 0.0;
    }

    const pPos = playerPositionRef.current;
    let nearestPrompt: string | null = null;

    for (const node of nodes) {
      const dist = Math.hypot(pPos.x - node.position[0], pPos.z - node.position[2]);

      if (node.kind === 'SCRAP_CACHE' && !collectedIds.has(node.id) && dist < 1.8) {
        setCollectedIds((prev) => new Set(prev).add(node.id));
        const earned = Math.max(5, Math.round((node.scrapValue || 30) * lootMultiplier));
        addScrap(earned);
        soundSynth.playReloadClick();
      } else if (node.kind === 'HACK_TERMINAL' && !hackedIds.has(node.id) && dist < 2.6) {
        nearestPrompt = '[E / HACK] BYPASS SECURITY TERMINAL';
      } else if (node.kind === 'EXTRACTION_BEACON' && dist < 3.0) {
        if (terminalsHacked >= totalTerminalsRequired) {
          nearestPrompt = '[E / EXTRACT] SEAL AIRLOCK & EXTRACT';
        } else {
          nearestPrompt = `AIRLOCK LOCKED // HACK ${terminalsHacked}/${totalTerminalsRequired} TERMINALS`;
        }
      }
    }

    if (nearestPrompt !== lastPromptRef.current) {
      lastPromptRef.current = nearestPrompt;
      onPromptChange?.(nearestPrompt);
    }
  });

  React.useEffect(() => {
    const handleInteractTrigger = () => {
      const pPos = playerPositionRef.current;
      for (const node of nodes) {
        const dist = Math.hypot(pPos.x - node.position[0], pPos.z - node.position[2]);
        if (node.kind === 'HACK_TERMINAL' && !hackedIds.has(node.id) && dist < 2.8) {
          openHackingTerminal(node.id);
          return;
        }
        if (
          node.kind === 'EXTRACTION_BEACON' &&
          dist < 3.2 &&
          terminalsHacked >= totalTerminalsRequired
        ) {
          completeMissionSuccess();
          return;
        }
      }
    };

    window.addEventListener('metro2099:interact', handleInteractTrigger);
    return () => window.removeEventListener('metro2099:interact', handleInteractTrigger);
  }, [
    nodes,
    hackedIds,
    terminalsHacked,
    totalTerminalsRequired,
    playerPositionRef,
    openHackingTerminal,
    completeMissionSuccess,
  ]);

  const extractionReady = terminalsHacked >= totalTerminalsRequired;

  return (
    <group name="sector-interactives">
      {nodes.map((node) => {
        if (node.kind === 'SCRAP_CACHE') {
          if (collectedIds.has(node.id)) return null;
          return (
            <group key={node.id} position={node.position}>
              <mesh castShadow>
                <boxGeometry args={[0.55, 0.38, 0.42]} />
                <meshStandardMaterial color="#FFB800" metalness={0.7} roughness={0.3} />
              </mesh>
              <mesh material={lootThermalMat} scale={[1.15, 1.15, 1.15]}>
                <boxGeometry args={[0.55, 0.38, 0.42]} />
              </mesh>
            </group>
          );
        }

        if (node.kind === 'HACK_TERMINAL') {
          const isHacked = hackedIds.has(node.id);
          return (
            <group key={node.id} position={node.position}>
              <mesh castShadow>
                <boxGeometry args={[0.8, 1.8, 0.5]} />
                <meshStandardMaterial color="#16202C" metalness={0.85} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0.35, 0.27]}>
                <planeGeometry args={[0.58, 0.42]} />
                <meshBasicMaterial color={isHacked ? '#00F0FF' : '#FFB800'} />
              </mesh>
              <pointLight
                position={[0, 0.4, 0.6]}
                color={isHacked ? '#00F0FF' : '#FFB800'}
                intensity={4}
                distance={6}
              />
            </group>
          );
        }

        if (node.kind === 'EXTRACTION_BEACON') {
          return (
            <group key={node.id} position={node.position}>
              <mesh position={[0, -1.1, 0]}>
                <cylinderGeometry args={[2.2, 2.4, 0.18, 24]} />
                <meshStandardMaterial color="#0F1722" metalness={0.9} roughness={0.2} />
              </mesh>
              <mesh position={[0, 0.8, 0]}>
                <cylinderGeometry args={[1.6, 1.6, 3.8, 24, 1, true]} />
                <meshBasicMaterial
                  color={extractionReady ? '#00F0FF' : '#FF2A55'}
                  transparent
                  opacity={0.22}
                  side={THREE.DoubleSide}
                />
              </mesh>
              <pointLight
                position={[0, 1.2, 0]}
                color={extractionReady ? '#00F0FF' : '#FF2A55'}
                intensity={14}
                distance={14}
              />
            </group>
          );
        }

        return null;
      })}
    </group>
  );
};
