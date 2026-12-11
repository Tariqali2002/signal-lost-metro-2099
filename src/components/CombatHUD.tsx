import React, { useEffect, useState } from 'react';
import * as THREE from 'three';
import { Radio, BatteryCharging, HeartPulse, Coins, LogOut, ShieldAlert } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { DIFFICULTY_CONFIGS } from '../config/difficultyConfig';
import { SectorDefinition } from '../config/levelBlueprints';
import { EnemyRuntimeData } from './EnemyUnit';

interface CombatHUDProps {
  sector: SectorDefinition;
  playerPositionRef: React.MutableRefObject<THREE.Vector3>;
  enemyRegistryRef: React.MutableRefObject<Map<string, EnemyRuntimeData>>;
  ammo: number;
  maxAmmo: number;
  fireMode: string;
  isReloading: boolean;
  interactionPrompt: string | null;
  effectiveMode: 'DESKTOP' | 'MOBILE';
  isPointerLocked: boolean;
  onRequestPointerLock: () => void;
}

export const CombatHUD: React.FC<CombatHUDProps> = ({
  sector,
  playerPositionRef,
  enemyRegistryRef,
  ammo,
  maxAmmo,
  fireMode,
  isReloading,
  interactionPrompt,
  effectiveMode,
  isPointerLocked,
  onRequestPointerLock,
}) => {
  const health = useGameStore((s) => s.health);
  const maxHealth = useGameStore((s) => s.maxHealth);
  const battery = useGameStore((s) => s.battery);
  const flashlightOn = useGameStore((s) => s.flashlightOn);
  const sonarCooldownRemaining = useGameStore((s) => s.sonarCooldownRemaining);
  const lastSonarTimestamp = useGameStore((s) => s.lastSonarTimestamp);
  const scrap = useGameStore((s) => s.scrap);
  const difficulty = useGameStore((s) => s.difficulty);
  const alarmTriggered = useGameStore((s) => s.alarmTriggered);
  const terminalsHacked = useGameStore((s) => s.missionStats.terminalsHacked);
  const isHackingActive = useGameStore((s) => s.isHackingActive);
  const setScreen = useGameStore((s) => s.setScreen);

  const diffConfig = DIFFICULTY_CONFIGS[difficulty];
  const [radarBlips, setRadarBlips] = useState<{ x: number; y: number; alerted: boolean }[]>([]);

  // Update radar blips at ~12Hz for smooth performance
  useEffect(() => {
    if (!diffConfig.showMinimap || diffConfig.zeroHudMode) return;
    const interval = window.setInterval(() => {
      const pPos = playerPositionRef.current;
      const range = 28;
      const blips: { x: number; y: number; alerted: boolean }[] = [];
      enemyRegistryRef.current.forEach((enemy) => {
        if (enemy.state === 'DEAD' || enemy.hp <= 0) return;
        const dx = (enemy.position.x - pPos.x) / range;
        const dz = (enemy.position.z - pPos.z) / range;
        const dist = Math.hypot(dx, dz);
        if (dist <= 1) {
          blips.push({
            x: dx * 38,
            y: dz * 38,
            alerted: enemy.state === 'COMBAT' || enemy.state === 'FLANK',
          });
        }
      });
      setRadarBlips(blips);
    }, 85);
    return () => window.clearInterval(interval);
  }, [diffConfig.showMinimap, diffConfig.zeroHudMode, playerPositionRef, enemyRegistryRef]);

  // EXPERT (GHOST) MODE: Strict Zero HUD (no crosshair, no ammo numbers, no radar)
  if (diffConfig.zeroHudMode) {
    return (
      <div className="fixed inset-0 z-10 pointer-events-none select-none">
        {!isHackingActive && (
          <button
            type="button"
            onClick={() => setScreen('MENU')}
            style={{
              top: 'max(14px, env(safe-area-inset-top))',
              right: 'max(14px, env(safe-area-inset-right))',
            }}
            className="fixed pointer-events-auto px-3 py-1.5 rounded bg-[#0F171E]/60 border border-[#1E2D3D]/60 text-[11px] font-mono text-slate-400 hover:text-slate-100"
          >
            ABORT
          </button>
        )}
      </div>
    );
  }

  const hpPercent = Math.max(0, Math.min(100, (health / maxHealth) * 100));
  const batPercent = Math.max(0, Math.min(100, battery));
  const sonarRecent = performance.now() / 1000 - lastSonarTimestamp < 1.8;
  const lowHealthVignette = hpPercent < 35;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Damage Crimson Vignette */}
      {lowHealthVignette && (
        <div
          className="fixed inset-0 pointer-events-none animate-pulse"
          style={{
            background:
              'radial-gradient(circle at center, transparent 52%, rgba(255, 42, 85, 0.36) 100%)',
          }}
        />
      )}

      {/* Sonar Thermal Pulse Overlay Border */}
      {sonarRecent && (
        <div className="fixed inset-0 pointer-events-none border-2 border-[#00F0FF]/50 shadow-[inset_0_0_45px_rgba(0,240,255,0.22)]" />
      )}

      {/* Top-Left: Circular Tactical Radar Minimap (Auto-hidden on Hard/Expert) */}
      {diffConfig.showMinimap && (
        <div
          style={{
            top: 'max(14px, env(safe-area-inset-top))',
            left: 'max(14px, env(safe-area-inset-left))',
          }}
          className="fixed w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#0F171E]/80 backdrop-blur-md border border-[#00F0FF]/40 flex items-center justify-center shadow-[0_0_24px_rgba(0,0,0,0.65)]"
        >
          <div className="w-12 h-12 rounded-full border border-[#00F0FF]/15" />
          <div className="w-1.5 h-1.5 rounded-full bg-[#00F0FF] z-10" />
          {radarBlips.map((b, idx) => (
            <div
              key={idx}
              style={{
                transform: `translate(${b.x}px, ${b.y}px)`,
              }}
              className={`absolute w-2 h-2 rounded-full ${
                b.alerted ? 'bg-[#FF2A55] animate-ping' : 'bg-[#FFB800]'
              }`}
            />
          ))}
          <span className="absolute -bottom-5 text-[10px] font-mono tracking-wider text-[#00F0FF]/80">
            RADAR
          </span>
        </div>
      )}

      {/* Top-Center: Sector Header, Suit Battery & Objective Tracker */}
      <div
        style={{ top: 'max(14px, env(safe-area-inset-top))' }}
        className="fixed left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 w-[92vw] max-w-md"
      >
        <div className="w-full rounded-lg bg-[#0F171E]/80 backdrop-blur-md border border-[#1E2D3D] px-3.5 py-2 flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold text-[#00F0FF]">{sector.sectorCode}</span>
              <span className="text-[11px] font-mono text-slate-400 truncate max-w-[140px] sm:max-w-[190px]">
                {sector.title}
              </span>
            </div>
            <div className="text-[11px] font-mono text-[#FFB800] mt-0.5">
              {terminalsHacked >= sector.hackTerminals
                ? 'OBJ: PROCEED TO EXTRACTION AIRLOCK'
                : `OBJ: DECRYPT TERMINALS [${terminalsHacked}/${sector.hackTerminals}]`}
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono">
            <div className="flex items-center gap-1 text-[#FFB800]">
              <Coins className="w-3.5 h-3.5" />
              <span>{scrap}</span>
            </div>
            {alarmTriggered && (
              <div className="flex items-center gap-1 text-[#FF2A55] animate-pulse">
                <ShieldAlert className="w-4 h-4" />
                <span className="hidden sm:inline">ALARM</span>
              </div>
            )}
          </div>
        </div>

        {/* Suit Health & Battery Bars */}
        <div className="w-full grid grid-cols-2 gap-2">
          <div className="rounded bg-[#0F171E]/75 backdrop-blur-md border border-[#1E2D3D] px-2.5 py-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono mb-1">
              <span className="flex items-center gap-1 text-slate-300">
                <HeartPulse className="w-3 h-3 text-[#FF2A55]" /> HP
              </span>
              <span className={hpPercent < 35 ? 'text-[#FF2A55]' : 'text-slate-200'}>
                {Math.ceil(health)}/{maxHealth}
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
              <div
                style={{ width: `${hpPercent}%` }}
                className={`h-full transition-all duration-150 ${
                  hpPercent < 35 ? 'bg-[#FF2A55]' : 'bg-emerald-400'
                }`}
              />
            </div>
          </div>

          <div className="rounded bg-[#0F171E]/75 backdrop-blur-md border border-[#1E2D3D] px-2.5 py-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono mb-1">
              <span className="flex items-center gap-1 text-slate-300">
                <BatteryCharging className="w-3 h-3 text-[#00F0FF]" />
                {diffConfig.batteryDrainPerSec === 0 ? 'INF' : `${Math.round(batPercent)}%`}
              </span>
              <span className="text-[#00F0FF]">{flashlightOn ? 'LIGHT ON' : 'LIGHT OFF'}</span>
            </div>
            <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
              <div
                style={{ width: `${diffConfig.batteryDrainPerSec === 0 ? 100 : batPercent}%` }}
                className="h-full bg-[#00F0FF] transition-all duration-150"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Top-Right: Abort / Hub Return Button */}
      {!isHackingActive && (
        <button
          type="button"
          onClick={() => setScreen('MENU')}
          style={{
            top: 'max(14px, env(safe-area-inset-top))',
            right: 'max(14px, env(safe-area-inset-right))',
          }}
          className="fixed pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F171E]/80 backdrop-blur-md border border-[#1E2D3D] text-xs font-mono text-slate-300 hover:border-[#FF2A55] hover:text-[#FF2A55]"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">HUB</span>
        </button>
      )}

      {/* Center Reticle & Contextual Interaction Prompt */}
      <div className="fixed inset-0 flex flex-col items-center justify-center pointer-events-none">
        <div className="w-5 h-5 rounded-full border border-[#00F0FF]/70 flex items-center justify-center">
          <div className="w-1 h-1 rounded-full bg-[#00F0FF]" />
        </div>

        {interactionPrompt && (
          <div className="mt-8 px-4 py-1.5 rounded bg-[#0F171E]/90 border border-[#FFB800] text-xs font-mono font-semibold text-[#FFB800] shadow-[0_0_20px_rgba(255,184,0,0.25)]">
            {interactionPrompt}
          </div>
        )}

        {effectiveMode === 'DESKTOP' && !isPointerLocked && !isHackingActive && (
          <button
            type="button"
            onClick={onRequestPointerLock}
            className="mt-6 pointer-events-auto px-5 py-2.5 rounded-lg bg-[#00F0FF]/20 border border-[#00F0FF] text-xs font-mono font-bold text-[#00F0FF] hover:bg-[#00F0FF]/30"
          >
            CLICK TO LOCK MOUSE & ENGAGE
          </button>
        )}
      </div>

      {/* Bottom-Right (Desktop): Ammo Counter, Fire Mode & Sonar Status */}
      {effectiveMode === 'DESKTOP' && (
        <div
          style={{
            right: 'max(20px, env(safe-area-inset-right))',
            bottom: 'max(20px, env(safe-area-inset-bottom))',
          }}
          className="fixed rounded-xl bg-[#0F171E]/80 backdrop-blur-md border border-[#1E2D3D] px-4 py-3 font-mono text-right"
        >
          <div className="flex items-center justify-end gap-2 text-xs text-[#00F0FF] mb-1">
            <Radio className="w-3.5 h-3.5" />
            <span>
              SONAR [Q]:{' '}
              {sonarCooldownRemaining > 0 ? `${sonarCooldownRemaining.toFixed(1)}s` : 'READY'}
            </span>
          </div>
          <div className="text-2xl font-bold tracking-tight text-slate-100">
            {isReloading ? (
              <span className="text-sm text-[#FFB800] animate-pulse">RELOADING...</span>
            ) : (
              <>
                <span className={ammo <= Math.ceil(maxAmmo * 0.25) ? 'text-[#FF2A55]' : ''}>
                  {String(ammo).padStart(2, '0')}
                </span>
                <span className="text-sm text-slate-400"> / {maxAmmo}</span>
              </>
            )}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            MODE [B]: <span className="text-cyan-300">{fireMode}</span> | [R] REL | [F] LIGHT | [E] USE
          </div>
        </div>
      )}

      {/* Bottom-Left (Desktop): Compact Keybind Telemetry */}
      {effectiveMode === 'DESKTOP' && (
        <div
          style={{
            left: 'max(20px, env(safe-area-inset-left))',
            bottom: 'max(20px, env(safe-area-inset-bottom))',
          }}
          className="fixed rounded-lg bg-[#0F171E]/70 backdrop-blur-md border border-[#1E2D3D] px-3 py-2 text-[11px] font-mono text-slate-400"
        >
          WASD MOVE · SHIFT SPRINT · C CROUCH · RMB ADS · LMB FIRE
        </div>
      )}
    </div>
  );
};
