import React, { useEffect, useRef, useState, useCallback } from 'react';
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
  const sweepRef = useRef<THREE.Mesh>(null);
  const particlesRef = useRef<THREE.Points>(null);

  const particlePositions = React.useMemo(() => {
    const count = 220;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 1.1 + ((i * 73) % 100) * 0.025;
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
      innerCoreRef.current.rotation.x += dt * 0.9;
      innerCoreRef.current.rotation.y += dt * 1.15;
      const pulse = 0.58 + Math.sin(t * 3.2) * 0.045;
      innerCoreRef.current.scale.setScalar(pulse);
    }
    if (sweepRef.current) {
      sweepRef.current.rotation.z -= dt * 2.2;
    }
    if (particlesRef.current) {
      particlesRef.current.rotation.z += dt * 0.1;
      particlesRef.current.rotation.y = Math.sin(t * 0.3) * 0.18;
    }

    // Smooth 28-second cinematic dolly-in toward the core
    const targetZ = 5.0 - (progress / 100) * 1.15;
    state.camera.position.z = THREE.MathUtils.lerp(state.camera.position.z, targetZ, dt * 2.5);
    state.camera.position.x = Math.sin(t * 0.55) * 0.18;
    state.camera.position.y = Math.cos(t * 0.45) * 0.14;
    state.camera.lookAt(0, 0, 0);
  });

  return (
    <group>
      <mesh ref={outerRingRef}>
        <torusGeometry args={[1.75, 0.028, 16, 72]} />
        <meshBasicMaterial color="#00F0FF" />
      </mesh>

      <mesh ref={midRingRef}>
        <torusGeometry args={[1.24, 0.016, 12, 64]} />
        <meshBasicMaterial color="#00F0FF" transparent opacity={0.55} />
      </mesh>

      <mesh ref={innerCoreRef}>
        <octahedronGeometry args={[0.62, 1]} />
        <meshStandardMaterial
          color="#0F171E"
          emissive="#00F0FF"
          emissiveIntensity={0.55}
          wireframe
        />
      </mesh>

      <mesh ref={sweepRef} position={[0, 0, 0.04]}>
        <boxGeometry args={[1.66, 0.026, 0.02]} />
        <meshBasicMaterial color="#FF2A55" />
      </mesh>

      <points ref={particlesRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[particlePositions, 3]} />
        </bufferGeometry>
        <pointsMaterial color="#00F0FF" size={0.045} transparent opacity={0.75} />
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

  return (
    <div
      onClick={() => speakOpeningBriefing(true)}
      className="fixed inset-0 z-50 bg-[#0B0F14] text-slate-100 flex flex-col items-center justify-between p-6 select-none overflow-hidden cursor-pointer"
    >
      <div
        className="fixed inset-0 pointer-events-none opacity-15"
        style={{
          backgroundImage:
            'repeating-linear-gradient(to bottom, rgba(0, 240, 255, 0.14) 0px, rgba(0, 240, 255, 0.14) 1px, transparent 1px, transparent 4px)',
        }}
      />

      <div className="relative z-10 w-full max-w-4xl flex items-center justify-between text-xs font-mono text-[#00F0FF]/85">
        <span>METRO-2099 // TACTICAL OS v4.2</span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            speakOpeningBriefing(true);
          }}
          className="flex items-center gap-1.5 px-3 py-1 rounded bg-[#0F171E] border border-[#00F0FF]/45 text-[#00F0FF] hover:bg-[#00F0FF]/15"
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span>
            {voicePlaying
              ? 'BRIEFING AUDIO LIVE'
              : audioUnlocked
              ? 'REPLAY BRIEFING'
              : 'TAP FOR VOICE & SFX'}
          </span>
        </button>
      </div>

      <div className="relative z-10 w-72 h-72 sm:w-84 sm:h-84 flex items-center justify-center">
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [0, 0, 5.0], fov: 45 }}
          gl={{ alpha: true, antialias: true }}
        >
          <ambientLight intensity={1.25} />
          <pointLight position={[3, 3, 4]} color="#00F0FF" intensity={10} />
          <pointLight position={[-3, -2, 3]} color="#FF2A55" intensity={5} />
          <TacticalCinematicRig progress={progress} />
        </Canvas>

        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
          <span className="text-[10px] font-mono tracking-[0.28em] text-[#FF2A55]">
            LINK SYNC
          </span>
          <span className="text-2xl font-mono font-extrabold text-[#00F0FF]">
            {Math.round(progress)}%
          </span>
        </div>
      </div>

      <div className="relative z-10 w-full max-w-lg space-y-3">
        <div className="text-center">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-wide">
            SIGNAL LOST: <span className="text-[#00F0FF]">METRO 2099</span>
          </h1>
          <p className="text-xs font-mono text-slate-300 mt-1.5">{briefingCaptions[phaseIndex]}</p>
          {!audioUnlocked && (
            <p className="text-[11px] font-mono text-[#FFB800] mt-1">
              CLICK ANYWHERE ON SCREEN TO UNLOCK FULL 28S VOICE BRIEFING & SONAR SFX
            </p>
          )}
        </div>

        <div className="h-1.5 w-full bg-[#0F171E] rounded-full overflow-hidden border border-[#1E2D3D]">
          <div
            style={{ width: `${progress}%` }}
            className="h-full bg-[#00F0FF] transition-all duration-75 shadow-[0_0_12px_rgba(0,240,255,0.7)]"
          />
        </div>

        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onComplete();
            }}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded bg-[#0F171E] border border-[#1E2D3D] text-xs font-mono text-slate-300 hover:border-[#00F0FF] hover:text-[#00F0FF]"
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>SKIP INTRO</span>
          </button>
        </div>
      </div>
    </div>
  );
};