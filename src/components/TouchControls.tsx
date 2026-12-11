import React, { useRef, useState } from 'react';
import {
  Crosshair,
  Radio,
  Flashlight,
  RotateCw,
  Terminal,
  ArrowDownToLine,
  Eye,
  SlidersHorizontal,
} from 'lucide-react';

interface TouchControlsProps {
  onMoveStick: (x: number, z: number, autoSprint: boolean) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onAction: (
    action:
      | 'fire'
      | 'ads'
      | 'crouch'
      | 'reload'
      | 'sonar'
      | 'flashlight'
      | 'interact'
      | 'fireMode',
    activeState?: boolean
  ) => void;
  zeroHudMode: boolean;
  sonarCooldownRemaining: number;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  onMoveStick,
  onLookDelta,
  onAction,
  zeroHudMode,
  sonarCooldownRemaining,
}) => {
  const leftBaseRef = useRef<HTMLDivElement>(null);
  const leftTouchIdRef = useRef<number | null>(null);
  const rightTouchIdRef = useRef<number | null>(null);
  const lastRightPosRef = useRef<{ x: number; y: number } | null>(null);

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [adsActive, setAdsActive] = useState(false);

  const handleLeftTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    if (!touch || leftTouchIdRef.current !== null) return;
    leftTouchIdRef.current = touch.identifier;
    updateLeftStick(touch.clientX, touch.clientY);
  };

  const updateLeftStick = (clientX: number, clientY: number) => {
    const base = leftBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.42;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }

    setKnobOffset({ x: dx, y: dy });
    const normX = dx / maxR;
    const normZ = -dy / maxR; // Up on screen = forward (+Z in local movement)
    const isSprinting = dist / maxR > 0.85 && normZ > 0.45;
    onMoveStick(normX, normZ, isSprinting);
  };

  const handleLeftTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === leftTouchIdRef.current) {
        updateLeftStick(t.clientX, t.clientY);
        break;
      }
    }
  };

  const handleLeftTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === leftTouchIdRef.current) {
        leftTouchIdRef.current = null;
        setKnobOffset({ x: 0, y: 0 });
        onMoveStick(0, 0, false);
        break;
      }
    }
  };

  const handleRightLookStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    if (!touch || rightTouchIdRef.current !== null) return;
    rightTouchIdRef.current = touch.identifier;
    lastRightPosRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleRightLookMove = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === rightTouchIdRef.current && lastRightPosRef.current) {
        const dx = t.clientX - lastRightPosRef.current.x;
        const dy = t.clientY - lastRightPosRef.current.y;
        lastRightPosRef.current = { x: t.clientX, y: t.clientY };
        onLookDelta(dx, dy);
        break;
      }
    }
  };

  const handleRightLookEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === rightTouchIdRef.current) {
        rightTouchIdRef.current = null;
        lastRightPosRef.current = null;
        break;
      }
    }
  };

  const btnStyle: React.CSSProperties = {
    width: 'clamp(48px, 12vw, 64px)',
    height: 'clamp(48px, 12vw, 64px)',
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Right-side Touch Aim Zone */}
      <div
        className="absolute inset-y-0 right-0 w-1/2 pointer-events-auto touch-none"
        onTouchStart={handleRightLookStart}
        onTouchMove={handleRightLookMove}
        onTouchEnd={handleRightLookEnd}
        onTouchCancel={handleRightLookEnd}
      />

      {/* Bottom-Left Floating Movement Joystick */}
      <div
        style={{
          left: 'max(16px, env(safe-area-inset-left))',
          bottom: 'max(20px, env(safe-area-inset-bottom))',
          width: 'clamp(112px, 28vw, 144px)',
          height: 'clamp(112px, 28vw, 144px)',
        }}
        className="fixed z-30 pointer-events-auto touch-none flex items-center justify-center"
      >
        <div
          ref={leftBaseRef}
          onTouchStart={handleLeftTouchStart}
          onTouchMove={handleLeftTouchMove}
          onTouchEnd={handleLeftTouchEnd}
          onTouchCancel={handleLeftTouchEnd}
          className="relative w-full h-full rounded-full bg-[#0F171E]/65 backdrop-blur-md border border-[#00F0FF]/35 flex items-center justify-center"
        >
          <div
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            }}
            className="w-12 h-12 rounded-full bg-[#00F0FF]/30 border-2 border-[#00F0FF] shadow-[0_0_16px_rgba(0,240,255,0.45)] transition-transform duration-75"
          />
        </div>
      </div>

      {/* Bottom-Right Thumb-Reachable Tactical Action Cluster */}
      <div
        style={{
          right: 'max(16px, env(safe-area-inset-right))',
          bottom: 'max(20px, env(safe-area-inset-bottom))',
        }}
        className="fixed z-30 pointer-events-auto flex flex-col items-end gap-2.5"
      >
        {/* Utility Row: Sonar, Flashlight, Reload, Interact */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              onAction('interact');
            }}
            className="w-11 h-11 rounded-xl bg-[#0F171E]/80 backdrop-blur-md border border-[#FFB800]/50 text-[#FFB800] flex items-center justify-center active:scale-95"
            aria-label="Interact or Hack"
          >
            <Terminal className="w-4 h-4" />
          </button>

          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              onAction('reload');
            }}
            className="w-11 h-11 rounded-xl bg-[#0F171E]/80 backdrop-blur-md border border-[#1E2D3D] text-slate-200 flex items-center justify-center active:scale-95"
            aria-label="Reload"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              onAction('flashlight');
            }}
            className="w-11 h-11 rounded-xl bg-[#0F171E]/80 backdrop-blur-md border border-[#1E2D3D] text-cyan-300 flex items-center justify-center active:scale-95"
            aria-label="Flashlight"
          >
            <Flashlight className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={sonarCooldownRemaining > 0}
            onTouchStart={(e) => {
              e.stopPropagation();
              onAction('sonar');
            }}
            className="w-11 h-11 rounded-xl bg-[#0F171E]/80 backdrop-blur-md border border-[#00F0FF]/60 text-[#00F0FF] flex items-center justify-center disabled:opacity-40 active:scale-95"
            aria-label="Sonar Ping"
          >
            <Radio className="w-4 h-4" />
          </button>
        </div>

        {/* Primary Combat Row: Crouch, Fire Mode, ADS, Fire */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              onAction('crouch');
            }}
            className="w-11 h-11 rounded-xl bg-[#0F171E]/80 backdrop-blur-md border border-[#1E2D3D] text-slate-300 flex items-center justify-center active:scale-95"
            aria-label="Crouch"
          >
            <ArrowDownToLine className="w-4 h-4" />
          </button>

          {!zeroHudMode && (
            <button
              type="button"
              onTouchStart={(e) => {
                e.stopPropagation();
                onAction('fireMode');
              }}
              className="w-11 h-11 rounded-xl bg-[#0F171E]/80 backdrop-blur-md border border-[#1E2D3D] text-slate-300 flex items-center justify-center active:scale-95"
              aria-label="Fire Mode"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              const next = !adsActive;
              setAdsActive(next);
              onAction('ads', next);
            }}
            style={btnStyle}
            className={`rounded-2xl backdrop-blur-md border flex items-center justify-center active:scale-95 ${
              adsActive
                ? 'bg-[#00F0FF]/25 border-[#00F0FF] text-[#00F0FF]'
                : 'bg-[#0F171E]/80 border-[#1E2D3D] text-slate-200'
            }`}
            aria-label="ADS Aim"
          >
            <Eye className="w-5 h-5" />
          </button>

          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              onAction('fire', true);
            }}
            onTouchEnd={(e) => {
              e.stopPropagation();
              onAction('fire', false);
            }}
            onTouchCancel={(e) => {
              e.stopPropagation();
              onAction('fire', false);
            }}
            style={btnStyle}
            className="rounded-2xl bg-[#FF2A55]/25 backdrop-blur-md border-2 border-[#FF2A55] text-[#FF2A55] flex items-center justify-center shadow-[0_0_20px_rgba(255,42,85,0.35)] active:bg-[#FF2A55]/45"
            aria-label="Fire Weapon"
          >
            <Crosshair className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
};
