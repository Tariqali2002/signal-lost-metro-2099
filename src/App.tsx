import React, { useMemo, useRef, useState, useCallback, useEffect } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { BootSplash3D } from './components/BootSplash3D';
import {
  Play,
  Wrench,
  Radio,
  Shield,
  Monitor,
  Smartphone,
  Cpu,
  Coins,
  Award,
  ArrowRight,
  Lock,
  Sparkles,
} from 'lucide-react';
import { useGameStore } from './store/useGameStore';
import { DIFFICULTY_CONFIGS, DifficultyKey } from './config/difficultyConfig';
import { getSectorDefinition, ACT_THEMES } from './config/levelBlueprints';
import { WEAPONS, ATTACHMENTS, AttachmentSlot } from './config/weaponCatalog';
import { generateModularSector } from './engine/SectorGenerator';
import { ModularSectorMesh } from './engine/ModularSectorMesh';
import { PlayerController, AcousticPulse } from './components/PlayerController';
import { useComputedWeaponStats } from './components/WeaponRig';
import { GunsmithPreview3D } from './components/GunsmithPreview3D';
import { EnemyManager, evaluateBulletHit } from './components/EnemyManager';
import { EnemyRuntimeData } from './components/EnemyUnit';
import { SectorInteractives } from './components/SectorInteractives';
import { CombatHUD } from './components/CombatHUD';
import { TouchControls } from './components/TouchControls';
import { HackingOverlay } from './components/HackingOverlay';
import { useDeviceControls, DeviceMode } from './hooks/useDeviceControls';
import { soundSynth } from './engine/SoundSynth';

const AmbientGlassBackdrop: React.FC = () => (
  <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
    {/* Neon Cyan & Crimson Ambient Glows for Frosted Glass Refraction */}
    <div className="absolute -top-28 -left-24 w-80 h-80 sm:w-[28rem] sm:h-[28rem] rounded-full bg-[#00F0FF]/15 blur-[110px]" />
    <div className="absolute top-1/3 -right-28 w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-[#FF2A55]/12 blur-[120px]" />
    <div className="absolute -bottom-24 left-1/4 w-80 h-80 rounded-full bg-indigo-500/12 blur-[110px]" />
    <div
      className="absolute inset-0 opacity-20"
      style={{
        backgroundImage:
          'linear-gradient(to right, rgba(30, 45, 61, 0.7) 1px, transparent 1px), linear-gradient(to bottom, rgba(30, 45, 61, 0.7) 1px, transparent 1px)',
        backgroundSize: '42px 42px',
      }}
    />
  </div>
);

const GunsmithWorkbenchScreen: React.FC = () => {
  const scrap = useGameStore((s) => s.scrap);
  const unlockedWeapons = useGameStore((s) => s.unlockedWeapons);
  const equippedWeaponId = useGameStore((s) => s.equippedWeaponId);
  const unlockedAttachments = useGameStore((s) => s.unlockedAttachments);
  const equippedAttachments = useGameStore((s) => s.equippedAttachments);
  const suitUpgrades = useGameStore((s) => s.suitUpgrades);

  const unlockWeapon = useGameStore((s) => s.unlockWeapon);
  const equipWeapon = useGameStore((s) => s.equipWeapon);
  const unlockAttachment = useGameStore((s) => s.unlockAttachment);
  const equipAttachment = useGameStore((s) => s.equipAttachment);
  const upgradeSuitStat = useGameStore((s) => s.upgradeSuitStat);
  const setScreen = useGameStore((s) => s.setScreen);

  const activeWeapon = WEAPONS[equippedWeaponId] || WEAPONS.mk23_whisper;
  const stats = useComputedWeaponStats(activeWeapon.id);
  const currentSlots = equippedAttachments[activeWeapon.id] || {};

  const suitItems: {
    key: keyof typeof suitUpgrades;
    label: string;
    effectText: string;
  }[] = [
    { key: 'armorPlatingLevel', label: 'SUB-DERMAL ARMOR', effectText: '+20 MAX HP / LVL' },
    { key: 'batteryCapacityLevel', label: 'CRYO-CELL BATTERY', effectText: '+20% POWER / LVL' },
    { key: 'sonarRangeLevel', label: 'SONAR TRANSDUCER', effectText: '+6M PING / LVL' },
    { key: 'servoStealthLevel', label: 'SERVO DAMPENERS', effectText: '-12% NOISE / LVL' },
  ];

  return (
    <div className="relative min-h-[100dvh] w-full bg-[#070A0F] text-slate-100 overflow-y-auto overscroll-y-contain px-4 pt-5 pb-24 sm:p-8">
      <AmbientGlassBackdrop />

      <div className="relative z-10 max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/[0.04] backdrop-blur-xl border border-white/10 p-4 sm:p-5 mb-6 shadow-[0_8px_32px_rgba(0,0,0,0.45)]">
          <div>
            <div className="text-[11px] font-mono tracking-wider text-[#00F0FF]">
              OPERATOR ARMORY & MODULAR BENCH
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold tracking-wide mt-0.5">
              LOADOUT & GUNSMITH
            </h1>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFB800]/10 backdrop-blur-md border border-[#FFB800]/40 font-mono text-xs sm:text-sm text-[#FFB800] shadow-[0_0_20px_rgba(255,184,0,0.12)]">
              <Coins className="w-4 h-4" />
              <span>{scrap} SCRAP</span>
            </div>
            <button
              type="button"
              onClick={() => setScreen('MENU')}
              className="px-4 py-2 rounded-xl bg-[#00F0FF]/15 backdrop-blur-md border border-[#00F0FF]/60 font-mono text-xs font-bold text-[#00F0FF] hover:bg-[#00F0FF]/25 active:scale-95 transition-all"
            >
              COMMAND HUB
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
          {/* Left Column: Weapons & 3D Preview */}
          <div className="lg:col-span-7 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {Object.values(WEAPONS).map((w) => {
                const isUnlocked = unlockedWeapons.includes(w.id);
                const isEquipped = equippedWeaponId === w.id;
                return (
                  <div
                    key={w.id}
                    className={`rounded-2xl p-4 border backdrop-blur-xl transition-all ${
                      isEquipped
                        ? 'bg-[#00F0FF]/[0.08] border-[#00F0FF]/70 shadow-[0_0_28px_rgba(0,240,255,0.18)]'
                        : 'bg-white/[0.03] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="text-[10px] font-mono text-slate-400">{w.category}</div>
                    <div className="text-sm font-bold mt-0.5 text-white">{w.name}</div>
                    <div className="mt-3">
                      {isUnlocked ? (
                        <button
                          type="button"
                          onClick={() => equipWeapon(w.id)}
                          className={`w-full py-2 rounded-xl text-xs font-mono font-bold transition-all active:scale-95 ${
                            isEquipped
                              ? 'bg-[#00F0FF] text-[#070A0F] shadow-[0_0_16px_rgba(0,240,255,0.4)]'
                              : 'bg-white/10 text-slate-200 hover:bg-white/15'
                          }`}
                        >
                          {isEquipped ? 'EQUIPPED' : 'EQUIP'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={scrap < w.scrapCost}
                          onClick={() => unlockWeapon(w.id)}
                          className="w-full py-2 rounded-xl text-xs font-mono font-bold bg-[#FFB800]/15 border border-[#FFB800]/60 text-[#FFB800] disabled:opacity-40 active:scale-95 transition-all"
                        >
                          UNLOCK ({w.scrapCost})
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl overflow-hidden border border-white/10 bg-white/[0.03] backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.45)]">
              <GunsmithPreview3D weaponId={activeWeapon.id} />
            </div>

            {/* Live Stat Bars */}
            <div className="rounded-2xl bg-white/[0.04] backdrop-blur-xl border border-white/10 p-4 grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono text-xs">
              <div>
                <div className="text-slate-400 mb-1.5">DAMAGE: {stats.damage}</div>
                <div className="h-2 bg-black/50 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${Math.min(100, stats.damage * 1.5)}%` }}
                    className="h-full bg-[#FF2A55] shadow-[0_0_10px_#FF2A55]"
                  />
                </div>
              </div>
              <div>
                <div className="text-slate-400 mb-1.5">RPM: {stats.fireRateRPM}</div>
                <div className="h-2 bg-black/50 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${Math.min(100, stats.fireRateRPM / 9)}%` }}
                    className="h-full bg-[#00F0FF] shadow-[0_0_10px_#00F0FF]"
                  />
                </div>
              </div>
              <div>
                <div className="text-slate-400 mb-1.5">RECOIL: {stats.recoil}</div>
                <div className="h-2 bg-black/50 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${stats.recoil}%` }}
                    className="h-full bg-[#FFB800] shadow-[0_0_10px_#FFB800]"
                  />
                </div>
              </div>
              <div>
                <div className="text-slate-400 mb-1.5">MOBILITY: {stats.mobility}</div>
                <div className="h-2 bg-black/50 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${stats.mobility}%` }}
                    className="h-full bg-emerald-400 shadow-[0_0_10px_#34d399]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Attachment Nodes & Suit Upgrades */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl bg-white/[0.04] backdrop-blur-xl border border-white/10 p-4 sm:p-5 shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
              <div className="text-xs font-mono text-[#00F0FF] mb-3">
                COMPATIBLE ATTACHMENTS ({activeWeapon.name})
              </div>
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {activeWeapon.compatibleAttachments.map((attId) => {
                  const att = ATTACHMENTS[attId];
                  if (!att) return null;
                  const owned = unlockedAttachments.includes(att.id);
                  const mounted = currentSlots[att.slot as AttachmentSlot] === att.id;

                  return (
                    <div
                      key={att.id}
                      className="rounded-xl bg-black/40 border border-white/10 p-3 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-100">{att.name}</div>
                        <div className="text-[11px] text-slate-400">{att.description}</div>
                      </div>
                      {owned ? (
                        <button
                          type="button"
                          onClick={() =>
                            equipAttachment(
                              activeWeapon.id,
                              att.slot,
                              mounted ? undefined : att.id
                            )
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-mono shrink-0 active:scale-95 transition-all ${
                            mounted
                              ? 'bg-[#00F0FF] text-[#070A0F] font-bold'
                              : 'bg-white/10 text-slate-200 hover:bg-white/15'
                          }`}
                        >
                          {mounted ? 'MOUNTED' : 'MOUNT'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={scrap < att.scrapCost}
                          onClick={() => unlockAttachment(att.id)}
                          className="px-3 py-1.5 rounded-lg text-xs font-mono bg-[#FFB800]/15 border border-[#FFB800]/60 text-[#FFB800] disabled:opacity-40 shrink-0 active:scale-95 transition-all"
                        >
                          {att.scrapCost}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl bg-white/[0.04] backdrop-blur-xl border border-white/10 p-4 sm:p-5 shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
              <div className="text-xs font-mono text-[#FFB800] mb-3">EXO-SUIT GADGET UPGRADES</div>
              <div className="space-y-2.5">
                {suitItems.map((item) => {
                  const lvl = suitUpgrades[item.key];
                  const cost = lvl * 160;
                  const maxed = lvl >= 5;
                  return (
                    <div
                      key={item.key}
                      className="rounded-xl bg-black/40 border border-white/10 p-3 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-mono font-bold text-slate-100">
                          {item.label} <span className="text-[#00F0FF]">LV.{lvl}/5</span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">{item.effectText}</div>
                      </div>
                      <button
                        type="button"
                        disabled={maxed || scrap < cost}
                        onClick={() => upgradeSuitStat(item.key)}
                        className="px-3 py-1.5 rounded-lg text-xs font-mono bg-[#00F0FF]/15 border border-[#00F0FF]/50 text-[#00F0FF] disabled:opacity-40 active:scale-95 transition-all"
                      >
                        {maxed ? 'MAX' : `UPGRADE (${cost})`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const MainCommandHub: React.FC<{
  effectiveMode: 'DESKTOP' | 'MOBILE';
  onModeChange: (mode: DeviceMode) => void;
}> = ({ effectiveMode, onModeChange }) => {
  const currentLevel = useGameStore((s) => s.currentLevel);
  const highestUnlockedLevel = useGameStore((s) => s.highestUnlockedLevel);
  const difficulty = useGameStore((s) => s.difficulty);
  const scrap = useGameStore((s) => s.scrap);
  const deviceModePref = useGameStore((s) => s.devicePreferences.mode);
  const sensitivity = useGameStore((s) => s.devicePreferences.sensitivity);

  const selectLevel = useGameStore((s) => s.selectLevel);
  const setDifficulty = useGameStore((s) => s.setDifficulty);
  const updateSensitivity = useGameStore((s) => s.updateSensitivity);
  const startMission = useGameStore((s) => s.startMission);
  const setScreen = useGameStore((s) => s.setScreen);

  const activeSector = useMemo(() => getSectorDefinition(currentLevel), [currentLevel]);
  const actList = useMemo(
    () => Array.from({ length: Math.min(10, Math.ceil(highestUnlockedLevel / 10)) }, (_, i) => i + 1),
    [highestUnlockedLevel]
  );

  return (
    <div className="relative min-h-[100dvh] w-full bg-[#070A0F] text-slate-100 overflow-y-auto overscroll-y-contain flex flex-col justify-between px-4 pt-5 pb-24 sm:p-8">
      <AmbientGlassBackdrop />

      <div className="relative z-10 max-w-6xl w-full mx-auto space-y-5 sm:space-y-6">
        {/* Frosted Glass Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white/[0.04] backdrop-blur-xl border border-white/10 p-4 sm:p-6 shadow-[0_8px_32px_rgba(0,0,0,0.45)]">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-mono tracking-[0.2em] text-[#00F0FF]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>OFFLINE TACTICAL SURVIVAL PWA // ZERO-SERVER</span>
            </div>
            <h1 className="text-2xl sm:text-5xl font-extrabold tracking-tight mt-1">
              SIGNAL LOST:{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#00F0FF] via-cyan-200 to-[#00F0FF]">
                METRO 2099
              </span>
            </h1>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
            <div className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#FFB800]/10 backdrop-blur-md border border-[#FFB800]/45 font-mono text-xs text-[#FFB800] shadow-[0_0_20px_rgba(255,184,0,0.12)]">
              <Coins className="w-4 h-4 shrink-0" />
              <span>{scrap} SCRAP</span>
            </div>
            <button
              type="button"
              onClick={() => setScreen('LOADOUT')}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#00F0FF]/12 backdrop-blur-md border border-[#00F0FF]/50 font-mono text-xs font-bold text-[#00F0FF] hover:bg-[#00F0FF]/20 active:scale-95 transition-all"
            >
              <Wrench className="w-4 h-4 shrink-0" />
              <span>GUNSMITH & SUIT</span>
            </button>
          </div>
        </header>

        {/* Main Grid: Mission Launch + Difficulty + 100+ Level Selector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
          {/* Left 7 Cols: Active Sector Briefing & Difficulty Matrix */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl bg-gradient-to-br from-white/[0.07] via-white/[0.03] to-transparent backdrop-blur-xl border border-white/15 p-5 sm:p-6 shadow-[0_12px_40px_rgba(0,0,0,0.5)]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#00F0FF] mb-1.5">
                <span className="px-2.5 py-0.5 rounded-full bg-[#00F0FF]/15 border border-[#00F0FF]/40">
                  {activeSector.sectorCode}
                </span>
                <span className="text-slate-300">
                  {activeSector.isInfiniteMode
                    ? 'DAILY INFINITE SECTOR (101+)'
                    : `ACT ${activeSector.actNumber}/10 · SECTOR ${activeSector.sectorInAct}/10`}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-1">
                {activeSector.title}
              </h2>
              <p className="text-xs font-mono text-slate-300/90 mt-1.5 leading-relaxed">
                BIOME: <span className="text-[#00F0FF]">{activeSector.biome}</span> · ROOMS:{' '}
                {activeSector.roomCount} · HOSTILES: {activeSector.enemyCount} · TERMINALS:{' '}
                {activeSector.hackTerminals}
              </p>

              <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={() => startMission(currentLevel)}
                  className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#00F0FF] to-cyan-300 text-[#070A0F] font-mono text-sm font-extrabold hover:brightness-110 active:scale-[0.98] transition-all shadow-[0_0_28px_rgba(0,240,255,0.45)]"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>DEPLOY TO {activeSector.sectorCode}</span>
                </button>

                {highestUnlockedLevel > 100 && (
                  <button
                    type="button"
                    onClick={() => startMission(101)}
                    className="flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-[#FFB800]/15 backdrop-blur-md border border-[#FFB800]/60 text-[#FFB800] font-mono text-xs font-bold hover:bg-[#FFB800]/25 active:scale-[0.98] transition-all"
                  >
                    <Radio className="w-4 h-4" />
                    <span>DAILY INFINITE RUN</span>
                  </button>
                )}
              </div>
            </div>

            {/* 4 Difficulty Pills */}
            <div className="rounded-2xl bg-white/[0.04] backdrop-blur-xl border border-white/10 p-5 shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
              <div className="flex items-center gap-2 text-xs font-mono text-slate-200 mb-3.5">
                <Shield className="w-4 h-4 text-[#FF2A55]" />
                <span>THREAT PROTOCOL / DIFFICULTY</span>
              </div>
              <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(['EASY', 'MEDIUM', 'HARD', 'EXPERT'] as DifficultyKey[]).map((key) => {
                  const cfg = DIFFICULTY_CONFIGS[key];
                  const selected = difficulty === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setDifficulty(key)}
                      className={`p-3.5 rounded-xl border text-left transition-all active:scale-95 ${
                        selected
                          ? 'bg-[#00F0FF]/15 border-[#00F0FF] text-white shadow-[0_0_20px_rgba(0,240,255,0.2)]'
                          : 'bg-black/40 border-white/10 text-slate-400 hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-mono font-extrabold text-[#00F0FF]">
                        {cfg.codename}
                      </div>
                      <div className="text-[11px] font-mono text-slate-300/80 mt-1 line-clamp-2">
                        {cfg.tagline}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right 5 Cols: Act/Level Selector & Input/Device Calibration */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl bg-white/[0.04] backdrop-blur-xl border border-white/10 p-5 shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
              <div className="flex items-center justify-between text-xs font-mono text-slate-200 mb-3">
                <span className="flex items-center gap-1.5">
                  <Cpu className="w-4 h-4 text-[#00F0FF]" />
                  SECTOR INDEX (UNLOCKED: {highestUnlockedLevel})
                </span>
                <span className="px-2 py-0.5 rounded bg-[#FFB800]/15 text-[#FFB800] font-bold">
                  LV.{currentLevel}
                </span>
              </div>

              {/* Act Pills */}
              <div className="flex flex-wrap gap-1.5 mb-3">
                {actList.map((actNum) => {
                  const isActSelected = Math.min(10, Math.ceil(currentLevel / 10)) === actNum;
                  return (
                    <button
                      key={actNum}
                      type="button"
                      onClick={() => selectLevel((actNum - 1) * 10 + 1)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-all active:scale-95 ${
                        isActSelected
                          ? 'bg-[#00F0FF] text-[#070A0F] border-[#00F0FF] font-extrabold shadow-[0_0_14px_rgba(0,240,255,0.4)]'
                          : 'bg-black/40 text-slate-400 border-white/10 hover:border-white/25'
                      }`}
                    >
                      ACT {actNum}
                    </button>
                  );
                })}
              </div>

              {/* Quick Level Selector Buttons for Current Act */}
              <div className="grid grid-cols-5 gap-2">
                {Array.from({ length: 10 }, (_, idx) => {
                  const actBase = (Math.min(10, Math.ceil(currentLevel / 10)) - 1) * 10;
                  const lvlNum = actBase + idx + 1;
                  const locked = lvlNum > highestUnlockedLevel;
                  const isCurrent = lvlNum === currentLevel;
                  return (
                    <button
                      key={lvlNum}
                      type="button"
                      disabled={locked}
                      onClick={() => selectLevel(lvlNum)}
                      className={`py-2.5 rounded-xl font-mono text-xs border flex items-center justify-center gap-1 transition-all active:scale-95 ${
                        isCurrent
                          ? 'bg-[#00F0FF]/25 border-[#00F0FF] text-[#00F0FF] font-extrabold shadow-[0_0_14px_rgba(0,240,255,0.25)]'
                          : locked
                          ? 'bg-black/30 border-white/5 text-slate-600 cursor-not-allowed'
                          : 'bg-black/40 border-white/10 text-slate-200 hover:border-[#00F0FF]/50'
                      }`}
                    >
                      {locked ? <Lock className="w-3.5 h-3.5" /> : <span>{lvlNum}</span>}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 text-[11px] font-mono text-slate-400">
                ACTIVE ACT: {ACT_THEMES[Math.min(9, Math.ceil(currentLevel / 10) - 1)].title}
              </div>
            </div>

            {/* Adaptive Input Mode & Look Sensitivity */}
            <div className="rounded-2xl bg-white/[0.04] backdrop-blur-xl border border-white/10 p-5 space-y-3.5 shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-200">INPUT PROFILE ({effectiveMode})</span>
                <span className="text-[#00F0FF]">PREF: {deviceModePref}</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(['AUTO', 'DESKTOP', 'MOBILE'] as DeviceMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onModeChange(mode)}
                    className={`py-2.5 rounded-xl text-xs font-mono border flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                      deviceModePref === mode
                        ? 'bg-[#00F0FF]/20 border-[#00F0FF] text-[#00F0FF] font-bold shadow-[0_0_14px_rgba(0,240,255,0.2)]'
                        : 'bg-black/40 border-white/10 text-slate-400 hover:border-white/25'
                    }`}
                  >
                    {mode === 'DESKTOP' && <Monitor className="w-3.5 h-3.5" />}
                    {mode === 'MOBILE' && <Smartphone className="w-3.5 h-3.5" />}
                    <span>{mode}</span>
                  </button>
                ))}
              </div>

              <div className="pt-1">
                <div className="flex justify-between text-[11px] font-mono text-slate-300 mb-1.5">
                  <span>AIM SENSITIVITY</span>
                  <span className="text-[#00F0FF] font-bold">{sensitivity.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min="0.4"
                  max="2.2"
                  step="0.1"
                  value={sensitivity}
                  onChange={(e) => updateSensitivity(parseFloat(e.target.value))}
                  className="w-full h-2 rounded-lg accent-[#00F0FF] cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="relative z-10 max-w-6xl w-full mx-auto pt-6 text-[11px] font-mono text-slate-400/80 flex flex-wrap justify-between gap-2">
        <span>SIGNAL LOST: METRO 2099 // LOCALSTORAGE ENCRYPTED SAVE ENABLED</span>
        <span>SONAR PING [Q] REVEALS THERMAL SIGNATURES & ALERTS PROXIMITY AI</span>
      </footer>
    </div>
  );
};

const DebriefScreen: React.FC = () => {
  const currentLevel = useGameStore((s) => s.currentLevel);
  const missionStats = useGameStore((s) => s.missionStats);
  const startMission = useGameStore((s) => s.startMission);
  const setScreen = useGameStore((s) => s.setScreen);

  const accuracy =
    missionStats.shotsFired > 0
      ? Math.round((missionStats.shotsHit / missionStats.shotsFired) * 100)
      : 0;

  return (
    <div className="relative min-h-[100dvh] w-full bg-[#070A0F] text-slate-100 overflow-y-auto overscroll-y-contain flex items-center justify-center px-4 py-10">
      <AmbientGlassBackdrop />

      <div className="relative z-10 max-w-lg w-full rounded-2xl bg-white/[0.05] backdrop-blur-xl border border-[#00F0FF]/45 p-6 space-y-5 shadow-[0_0_50px_rgba(0,240,255,0.18)]">
        <div className="flex items-center gap-2 text-[#00F0FF] font-mono text-xs">
          <Award className="w-4 h-4" />
          <span>EXTRACTION CONFIRMED // SECTOR CLEARED</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold">MISSION DEBRIEF</h2>

        <div className="grid grid-cols-2 gap-3 font-mono text-xs">
          <div className="p-3.5 rounded-xl bg-black/45 border border-white/10">
            <div className="text-slate-400">ACCURACY</div>
            <div className="text-xl font-bold text-[#00F0FF] mt-1">{accuracy}%</div>
          </div>
          <div className="p-3.5 rounded-xl bg-black/45 border border-white/10">
            <div className="text-slate-400">SCRAP EXTRACTED</div>
            <div className="text-xl font-bold text-[#FFB800] mt-1">
              +{missionStats.scrapCollected}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-black/45 border border-white/10">
            <div className="text-slate-400">STEALTH TAKEDOWNS</div>
            <div className="text-xl font-bold text-emerald-400 mt-1">
              {missionStats.stealthKills}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-black/45 border border-white/10">
            <div className="text-slate-400">COMBAT NEUTRALIZED</div>
            <div className="text-xl font-bold text-[#FF2A55] mt-1">{missionStats.combatKills}</div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            type="button"
            onClick={() => startMission(currentLevel)}
            className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-[#00F0FF] to-cyan-300 text-[#070A0F] font-mono text-xs font-extrabold hover:brightness-110 active:scale-95 transition-all"
          >
            <span>NEXT SECTOR (LV.{currentLevel})</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setScreen('LOADOUT')}
            className="py-3 px-4 rounded-xl bg-white/10 border border-white/15 font-mono text-xs text-slate-200 hover:border-[#00F0FF] active:scale-95 transition-all"
          >
            GUNSMITH
          </button>
          <button
            type="button"
            onClick={() => setScreen('MENU')}
            className="py-3 px-4 rounded-xl bg-white/5 border border-white/10 font-mono text-xs text-slate-300 hover:text-white active:scale-95 transition-all"
          >
            HUB
          </button>
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const handleSplashComplete = useCallback(() => setShowSplash(false), []);

  const activeScreen = useGameStore((s) => s.activeScreen);
  const currentLevel = useGameStore((s) => s.currentLevel);
  const difficulty = useGameStore((s) => s.difficulty);
  const deviceModePref = useGameStore((s) => s.devicePreferences.mode);
  const setDeviceMode = useGameStore((s) => s.setDeviceMode);
  const recordKill = useGameStore((s) => s.recordKill);

  const isPlaying = activeScreen === 'PLAYING';
  const {
    inputRef,
    telemetry,
    setVirtualMoveStick,
    addVirtualLookDelta,
    triggerVirtualAction,
    consumeFrameImpulses,
    requestDesktopPointerLock,
  } = useDeviceControls(deviceModePref, isPlaying);

  const sector = useMemo(() => getSectorDefinition(currentLevel), [currentLevel]);
  const layout = useMemo(() => generateModularSector(sector), [sector]);

  const playerPositionRef = useRef(new THREE.Vector3(...layout.playerSpawn));
  const acousticPulseRef = useRef<AcousticPulse | null>(null);
  const sonarMaterialRef = useRef<THREE.ShaderMaterial | null>(null);
  const enemyRegistryRef = useRef(new Map<string, EnemyRuntimeData>());

  // Reset player position & enemy registry when sector changes
  useEffect(() => {
    playerPositionRef.current.set(...layout.playerSpawn);
    enemyRegistryRef.current.clear();
  }, [layout]);

  const [hudAmmo, setHudAmmo] = useState({
    current: 15,
    max: 15,
    mode: 'SEMI',
    reloading: false,
  });
  const [interactionPrompt, setInteractionPrompt] = useState<string | null>(null);

  const handleAmmoChange = useCallback(
    (current: number, max: number, mode: string, reloading: boolean) => {
      setHudAmmo({ current, max, mode, reloading });
    },
    []
  );

  const handleShootRay = useCallback(
    (origin: THREE.Vector3, direction: THREE.Vector3, damage: number) => {
      return evaluateBulletHit(origin, direction, damage, enemyRegistryRef.current, (isStealth) => {
        soundSynth.playReloadClick();
        recordKill(isStealth);
      });
    },
    [recordKill]
  );

  const handleInteractRay = useCallback(() => {
    window.dispatchEvent(new Event('metro2099:interact'));
  }, []);

  if (showSplash) {
    return <BootSplash3D onComplete={handleSplashComplete} />;
  }

  if (activeScreen === 'MENU') {
    return (
      <MainCommandHub
        effectiveMode={telemetry.effectiveMode}
        onModeChange={setDeviceMode}
      />
    );
  }

  if (activeScreen === 'LOADOUT') {
    return <GunsmithWorkbenchScreen />;
  }

  if (activeScreen === 'DEBRIEF') {
    return <DebriefScreen />;
  }

  const diffConfig = DIFFICULTY_CONFIGS[difficulty];

  return (
    <div className="fixed inset-0 w-screen h-[100dvh] bg-[#0B0F14] overflow-hidden touch-none">
      <Canvas
        dpr={telemetry.dpr}
        camera={{ position: layout.playerSpawn, fov: telemetry.fov, near: 0.1, far: 120 }}
        shadows
      >
        <color attach="background" args={[sector.fogColor]} />
        <fogExp2 attach="fog" args={[sector.fogColor, sector.fogDensity]} />
        <ambientLight color={sector.ambientLightHex} intensity={1.15} />
        <pointLight position={[0, 3.2, 0]} color="#00F0FF" intensity={10} distance={22} />

        <Physics gravity={[0, -9.81, 0]}>
          <ModularSectorMesh
            layout={layout}
            playerPositionRef={playerPositionRef}
            sonarMaterialRef={sonarMaterialRef}
          />
          <PlayerController
            spawnPosition={layout.playerSpawn}
            inputRef={inputRef}
            consumeFrameImpulses={consumeFrameImpulses}
            playerPositionRef={playerPositionRef}
            acousticPulseRef={acousticPulseRef}
            onAmmoChange={handleAmmoChange}
            onShootRay={handleShootRay}
            onInteractRay={handleInteractRay}
            baseFov={telemetry.fov}
          />
        </Physics>

        <EnemyManager
          enemies={layout.enemies}
          playerPositionRef={playerPositionRef}
          acousticPulseRef={acousticPulseRef}
          runtimeRegistryRef={enemyRegistryRef}
        />

        <SectorInteractives
          nodes={layout.interactives}
          totalTerminalsRequired={sector.hackTerminals}
          playerPositionRef={playerPositionRef}
          onPromptChange={setInteractionPrompt}
        />
      </Canvas>

      <CombatHUD
        sector={sector}
        playerPositionRef={playerPositionRef}
        enemyRegistryRef={enemyRegistryRef}
        ammo={hudAmmo.current}
        maxAmmo={hudAmmo.max}
        fireMode={hudAmmo.mode}
        isReloading={hudAmmo.reloading}
        interactionPrompt={interactionPrompt}
        effectiveMode={telemetry.effectiveMode}
        isPointerLocked={telemetry.isPointerLocked}
        onRequestPointerLock={requestDesktopPointerLock}
      />

      {telemetry.effectiveMode === 'MOBILE' && (
        <TouchControls
          onMoveStick={setVirtualMoveStick}
          onLookDelta={addVirtualLookDelta}
          onAction={triggerVirtualAction}
          zeroHudMode={diffConfig.zeroHudMode}
          sonarCooldownRemaining={useGameStore.getState().sonarCooldownRemaining}
        />
      )}

      <HackingOverlay />
    </div>
  );
}