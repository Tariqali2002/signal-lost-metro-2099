import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { Volume2, SkipForward } from 'lucide-react';

interface BootSplash3DProps {
  onComplete: () => void;
}

const GAME_OPENING_SCRIPT = [
  'Year twenty ninety nine. Surface communications have collapsed.',
  'Beneath the ruined transit grid, rogue defense units patrol every flooded tunnel.',
  'Your exo-suit neural link and acoustic sonar are now online.',
  'Use darkness, silence, and precision to breach the sectors and extract vital scrap.',
  'Signal lost. Metro twenty ninety nine. Tactical systems initialized. Stay sharp, operator.',
].join(' ');

const TacticalCinematicRig: React.FC<{ progress: number }> = ({ progress }) => {
  const outerRingRef = useRef<THREE.Mesh>(null);
  const midRingRef = useRef<THREE.Mesh>(null);
  const innerCoreRef = useRef<THREE.Mesh>(null);
  const innerShellRef = useRef<THREE.Mesh>(null);
  const sweepRef = useRef<THREE.Mesh>(null);
  const particlesRef = useRef<THREE.Points>(null);

  const particlePositions = useMemo(() => {
    const count = 240;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 1.05 + ((i * 73) % 100) * 0.026;
      const theta = i * 2.39996;
      const z = (((i * 37) % 100) - 50) * 0.024;
      arr[i * 3] = Math.cos(theta) * r;
      arr[i * 3 + 1] = Math.sin(theta) * r;
      arr[i * 3 + 2] = z;
    }
    return arr;
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (outerRingRef.current) {
      outerRingRef.current.rotation.z -= dt * 0.65;
      outerRingRef.current.rotation.x = Math.sin(t * 0.45) * 0.25;
    }
    if (midRingRef.current) {
      midRingRef.current.rotation.z += dt * 0.95;
      midRingRef.current.rotation.y = Math.cos(t * 0.4) * 0.28;
    }
    if (innerCoreRef.current) {
      innerCoreRef.current.rotation.x += dt * 0.85;
      innerCoreRef.current.rotation.y += dt * 1.15;
      const pulse = 0.64 + Math.sin(t * 3.2) * 0.05;
      innerCoreRef.current.scale.setScalar(pulse);
    }
    if (innerShellRef.current) {
      innerShellRef.current.rotation.y -= dt * 0.7;
      innerShellRef.current.rotation.z += dt * 0.45;
    }
    if (sweepRef.current) {
      sweepRef.current.rotation.z -= dt * 2.2;
    }
    if (particlesRef.current) {
      particlesRef.current.rotation.z += dt * 0.12;
      particlesRef.current.rotation.y = Math.sin(t * 0.3) * 0.2;
    }

    // Smooth 28-second cinematic dolly-in toward the core
    const targetZ = 4.9 - (progress / 100) * 1.15;
    state.camera.position.z = THREE.MathUtils.lerp(state.camera.position.z, targetZ, dt * 2.5);
    state.camera.position.x = Math.sin(t * 0.55) * 0.18;
    state.camera.position.y = Math.cos(t * 0.45) * 0.14;
    state.camera.lookAt(0, 0, 0);
  });

  return (
    <group>
      {/* Outer Cyan Radar Ring */}
      <mesh ref={outerRingRef}>
        <torusGeometry args={[1.72, 0.026, 16, 80]} />
        <meshBasicMaterial color="#00F0FF" />
      </mesh>

      {/* Mid Orbital Ring */}
      <mesh ref={midRingRef}>
        <torusGeometry args={[1.26, 0.016, 12, 64]} />
        <meshBasicMaterial color="#00F0FF" transparent opacity={0.58} />
      </mesh>

      {/* Glowing Octahedral Core */}
      <mesh ref={innerCoreRef}>
        <octahedronGeometry args={[0.64, 0]} />
        <meshStandardMaterial
          color="#0F171E"
          emissive="#00F0FF"
          emissiveIntensity={0.75}
          metalness={0.4}
          roughness={0.25}
        />
      </mesh>

      {/* Wireframe Tactical Cage Around Core */}
      <mesh ref={innerShellRef}>
        <octahedronGeometry args={[0.82, 1]} />
        <meshBasicMaterial color="#00F0FF" wireframe transparent opacity={0.35} />
      </mesh>

      {/* Rotating Radar / Sonar Beam */}
      <mesh ref={sweepRef} position={[0, 0, 0.04]}>
        <boxGeometry args={[1.64, 0.024, 0.02]} />
        <meshBasicMaterial color="#FF2A55" />
      </mesh>

      {/* Orbital Telemetry Particles */}
      <points ref={particlesRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[particlePositions, 3]} />
        </bufferGeometry>
        <pointsMaterial color="#00F0FF" size={0.048} transparent opacity={0.8} />
      </points>
    </group>
  );
};

export const BootSplash3D: React.FC<BootSplash3DProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [voicePlaying, setVoicePlaying] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const hasSpokenRef = useRef(false);

  const playRadarPingCue = useCallback((pitchMultiplier = 1) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const now = ctx.currentTime;

      // Deep bunker sub-pulse
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(105 * pitchMultiplier, now);
      subOsc.frequency.exponentialRampToValueAtTime(38, now + 0.85);
      subGain.gain.setValueAtTime(0.001, now);
      subGain.gain.linearRampToValueAtTime(0.14, now + 0.04);
      subGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.9);
      subOsc.connect(subGain);
      subGain.connect(ctx.destination);
      subOsc.start(now);
      subOsc.stop(now + 0.92);

      // Tactical acoustic sonar chime
      const sonarOsc = ctx.createOscillator();
      const sonarGain = ctx.createGain();
      sonarOsc.type = 'triangle';
      sonarOsc.frequency.setValueAtTime(1180 * pitchMultiplier, now + 0.14);
      sonarOsc.frequency.exponentialRampToValueAtTime(610 * pitchMultiplier, now + 0.55);
      sonarGain.gain.setValueAtTime(0.001, now + 0.14);
      sonarGain.gain.linearRampToValueAtTime(0.065, now + 0.17);
      sonarGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.58);
      sonarOsc.connect(sonarGain);
      sonarGain.connect(ctx.destination);
      sonarOsc.start(now + 0.14);
      sonarOsc.stop(now + 0.6);

      setAudioUnlocked(true);
    } catch {
      // Ignore browser autoplay restrictions until user clicks
    }
  }, []);

  const speakOpeningBriefing = useCallback(
    (forceReplay = false) => {
      playRadarPingCue(1);
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      if (!forceReplay && hasSpokenRef.current) return;

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(GAME_OPENING_SCRIPT);
        utterance.rate = 0.88;
        utterance.pitch = 0.8;
        utterance.volume = 1.0;

        const pickVoiceAndSpeak = () => {
          const voices = window.speechSynthesis.getVoices();
          const preferred =
            voices.find((v) =>
              /Google UK English Male|Daniel|Arthur|George|en-GB|en-US/i.test(v.name)
            ) || voices[0];
          if (preferred) utterance.voice = preferred;

          utterance.onstart = () => {
            hasSpokenRef.current = true;
            setVoicePlaying(true);
            setAudioUnlocked(true);
          };
          utterance.onend = () => setVoicePlaying(false);
          utterance.onerror = () => setVoicePlaying(false);

          window.speechSynthesis.speak(utterance);
        };

        if (window.speechSynthesis.getVoices().length > 0) {
          pickVoiceAndSpeak();
        } else {
          window.speechSynthesis.onvoiceschanged = pickVoiceAndSpeak;
          pickVoiceAndSpeak();
        }
      } catch {
        setVoicePlaying(false);
      }
    },
    [playRadarPingCue]
  );

  useEffect(() => {
    speakOpeningBriefing(false);

    // Periodic subtle sonar pings every 6.5 seconds during the 28-second boot
    const pingInterval = window.setInterval(() => {
      playRadarPingCue(1.04);
    }, 6500);

    const start = performance.now();
    const durationMs = 28000; // 28 seconds cinematic intro
    let rafId = 0;

    const tick = (now: number) => {
      const pct = Math.min(100, ((now - start) / durationMs) * 100);
      setProgress(pct);
      if (pct < 100) {
        rafId = requestAnimationFrame(tick);
      } else {
        onComplete();
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearInterval(pingInterval);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [onComplete, playRadarPingCue, speakOpeningBriefing]);

  const phaseIndex = Math.min(4, Math.floor(progress / 20));
  const briefingCaptions = [
    'YEAR 2099 // SURFACE COMMUNICATIONS COLLAPSED',
    'HOSTILE AUTOMATED PATROLS DETECTED IN LOWER SECTORS',
    'EXO-SUIT NEURAL LINK & ACOUSTIC SONAR CALIBRATED',
    'STEALTH PROTOCOL & BALLISTIC TELEMETRY VERIFIED',
    'DEPLOYMENT GATEWAY READY // STANDBY FOR COMMAND HUB',
  ];

  const tickCount = 34;

  return (
    <div
      onClick={() => speakOpeningBriefing(true)}
      className="fixed inset-0 z-50 bg-[#070B10] text-slate-100 flex flex-col items-center justify-between px-4 py-5 sm:p-6 select-none overflow-y-auto cursor-pointer"
    >
      {/* Ambient Cyan & Crimson Glows + Scanlines */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#00F0FF]/15 blur-[110px]" />
        <div className="absolute top-1/3 -right-24 w-72 h-72 rounded-full bg-[#FF2A55]/15 blur-[120px]" />
        <div
          className="absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, rgba(0, 240, 255, 0.14) 0px, rgba(0, 240, 255, 0.14) 1px, transparent 1px, transparent 4px)',
          }}
        />
      </div>

      {/* Top HUD Bar */}
      <div className="relative z-10 w-full max-w-md flex items-center justify-between gap-2 text-xs font-mono">
        <div className="rounded-xl bg-white/[0.04] backdrop-blur-xl border border-white/15 px-3 py-2">
          <div className="text-[11px] font-bold tracking-wider text-slate-100">
            METRO-2099 // TACTICAL OS v4.2
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-emerald-400 mt-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>CONNECTION NODE</span>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            speakOpeningBriefing(true);
          }}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#00F0FF]/15 backdrop-blur-xl border border-[#00F0FF]/60 text-[#00F0FF] font-bold shadow-[0_0_20px_rgba(0,240,255,0.2)] hover:bg-[#00F0FF]/25 active:scale-95 transition-all shrink-0"
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span className="text-[11px]">
            {voicePlaying
              ? 'BRIEFING AUDIO LIVE'
              : audioUnlocked
              ? 'REPLAY BRIEFING'
              : 'TAP FOR VOICE & SFX'}
          </span>
        </button>
      </div>

      {/* Center 3D Tactical Core + Radar Reticle + LINK SYNC */}
      <div className="relative z-10 w-72 h-72 sm:w-80 sm:h-80 flex items-center justify-center my-1">
        {/* Outer SVG Radar Ticks & Crosshair Frame */}
        <svg
          viewBox="0 0 320 320"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <circle
            cx="160"
            cy="160"
            r="142"
            fill="none"
            stroke="rgba(0, 240, 255, 0.25)"
            strokeWidth="1.2"
          />
          <circle
            cx="160"
            cy="160"
            r="128"
            fill="none"
            stroke="rgba(0, 240, 255, 0.14)"
            strokeWidth="1"
            strokeDasharray="6 6"
          />
          {Array.from({ length: tickCount }).map((_, idx) => {
            const angle = (idx / tickCount) * Math.PI * 2;
            const innerR = idx % 4 === 0 ? 131 : 136;
            const outerR = 142;
            const x1 = 160 + Math.cos(angle) * innerR;
            const y1 = 160 + Math.sin(angle) * innerR;
            const x2 = 160 + Math.cos(angle) * outerR;
            const y2 = 160 + Math.sin(angle) * outerR;
            const isRedSector = angle > Math.PI * 1.45 && angle < Math.PI * 1.88;
            return (
              <line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={isRedSector ? '#FF2A55' : 'rgba(0, 240, 255, 0.7)'}
                strokeWidth={idx % 4 === 0 ? '2' : '1.1'}
              />
            );
          })}
          {/* Cardinal Reticle Markers */}
          <line x1="160" y1="6" x2="160" y2="20" stroke="#00F0FF" strokeWidth="2" />
          <line x1="160" y1="300" x2="160" y2="314" stroke="#00F0FF" strokeWidth="2" />
          <line x1="6" y1="160" x2="20" y2="160" stroke="#00F0FF" strokeWidth="2" />
          <line x1="300" y1="160" x2="314" y2="160" stroke="#00F0FF" strokeWidth="2" />
        </svg>

        {/* Animated 3D R3F Core & Rings */}
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [0, 0, 4.9], fov: 45 }}
          gl={{ alpha: true, antialias: true }}
        >
          <ambientLight intensity={1.35} />
          <pointLight position={[3, 3, 4]} color="#00F0FF" intensity={12} />
          <pointLight position={[-3, -2, 3]} color="#FF2A55" intensity={7} />
          <TacticalCinematicRig progress={progress} />
        </Canvas>

        {/* Center Glass Disc with LINK SYNC & Percentage */}
        <div className="absolute w-24 h-24 rounded-full bg-[#070B10]/75 backdrop-blur-md border border-[#00F0FF]/55 shadow-[0_0_25px_rgba(0,240,255,0.28)] flex flex-col items-center justify-center pointer-events-none text-center">
          <span className="text-[9px] font-mono tracking-[0.22em] text-slate-300">
            LINK SYNC
          </span>
          <span className="text-2xl font-mono font-extrabold text-[#00F0FF] drop-shadow-[0_0_10px_rgba(0,240,255,0.7)]">
            {Math.round(progress)}%
          </span>
        </div>
      </div>

      {/* Title + Glass Telemetry Panel + Skip Action */}
      <div className="relative z-10 w-full max-w-md space-y-3">
        <div className="text-center">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-wide leading-tight drop-shadow-[0_0_18px_rgba(0,240,255,0.3)]">
            SIGNAL LOST:
          </h1>
          <div className="text-3xl sm:text-4xl font-extrabold tracking-wide text-[#00F0FF] drop-shadow-[0_0_22px_rgba(0,240,255,0.55)]">
            METRO 2099
          </div>
        </div>

        {/* Frosted Telemetry & Calibration Card */}
        <div className="rounded-2xl bg-white/[0.04] backdrop-blur-xl border border-[#00F0FF]/35 p-4 space-y-2.5 shadow-[0_10px_35px_rgba(0,0,0,0.55)]">
          <div className="text-center">
            <p className="text-[11px] sm:text-xs font-mono font-bold text-slate-100 tracking-wide">
              {briefingCaptions[phaseIndex]}
            </p>
            <p className="text-[10px] font-mono text-[#00F0FF]/90 mt-0.5">
              EXO-SUIT NEURAL LINK & ACOUSTIC SONAR CALIBRATED
            </p>
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
            <span>SYSTEM CALIBRATION IN PROGRESS...</span>
            <span className="text-[#00F0FF] font-bold">{Math.round(progress)}%</span>
          </div>

          <div className="h-2.5 w-full bg-black/60 rounded-full overflow-hidden border border-[#00F0FF]/30 p-0.5">
            <div
              style={{ width: `${progress}%` }}
              className="h-full rounded-full bg-gradient-to-r from-[#00F0FF] to-cyan-300 transition-all duration-75 shadow-[0_0_14px_rgba(0,240,255,0.85)]"
            />
          </div>

          <div className="text-[9px] sm:text-[10px] font-mono text-center text-slate-300/90 pt-0.5">
            LOADOUT BUFFER // 3D ASSETS: <span className="text-emerald-400 font-bold">OK</span> //
            LOCAL SAVE: <span className="text-[#00F0FF] font-bold">ENCRYPTED</span>
          </div>

          {!audioUnlocked && (
            <p className="text-[10px] font-mono text-center text-[#FFB800] pt-0.5">
              CLICK ANYWHERE ON SCREEN TO UNLOCK FULL 28S VOICE BRIEFING & SONAR SFX
            </p>
          )}
        </div>

        <div className="flex justify-center pt-0.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onComplete();
            }}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/[0.05] backdrop-blur-xl border border-white/15 text-xs font-mono font-bold text-slate-200 hover:border-[#00F0FF] hover:text-[#00F0FF] active:scale-95 transition-all"
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>SKIP INTRO</span>
          </button>
        </div>
      </div>
    </div>
  );
};