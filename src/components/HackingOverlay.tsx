import React, { useState, useEffect, useCallback } from 'react';
import { Cpu, Timer, ShieldAlert, RotateCw, CheckCircle2, XCircle } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { DIFFICULTY_CONFIGS } from '../config/difficultyConfig';
import { soundSynth } from '../engine/SoundSynth';

interface CircuitNode {
  id: number;
  rotation: number; // 0, 90, 180, 270
  targetRotation: number;
  energized: boolean;
}

function buildPuzzleNodes(): CircuitNode[] {
  return Array.from({ length: 6 }, (_, idx) => {
    const startRot = ((idx * 90 + 90) % 360);
    return {
      id: idx,
      rotation: startRot,
      targetRotation: 0,
      energized: startRot === 0,
    };
  });
}

export const HackingOverlay: React.FC = () => {
  const isHackingActive = useGameStore((s) => s.isHackingActive);
  const difficulty = useGameStore((s) => s.difficulty);
  const completeHackingTerminal = useGameStore((s) => s.completeHackingTerminal);

  const diffConfig = DIFFICULTY_CONFIGS[difficulty];
  const initialTime = diffConfig.hackTimerSec ?? 99;

  const [nodes, setNodes] = useState<CircuitNode[]>(() => buildPuzzleNodes());
  const [timeLeft, setTimeLeft] = useState<number>(initialTime);

  useEffect(() => {
    if (!isHackingActive) return;
    setNodes(buildPuzzleNodes());
    setTimeLeft(diffConfig.hackTimerSec ?? 99);
  }, [isHackingActive, diffConfig.hackTimerSec]);

  const finishHack = useCallback(
    (success: boolean) => {
      soundSynth.playReloadClick();
      completeHackingTerminal(success, diffConfig.failedHackTriggersAlarm);
    },
    [completeHackingTerminal, diffConfig.failedHackTriggersAlarm]
  );

  useEffect(() => {
    if (!isHackingActive || diffConfig.hackTimerSec === null) return;
    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 0.1) {
          window.clearInterval(interval);
          finishHack(false);
          return 0;
        }
        return Math.max(0, Number((prev - 0.1).toFixed(1)));
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [isHackingActive, diffConfig.hackTimerSec, finishHack]);

  if (!isHackingActive) return null;

  const rotateNode = (id: number) => {
    soundSynth.playReloadClick();
    setNodes((prev) => {
      const updated = prev.map((n) => {
        if (n.id !== id) return n;
        const nextRot = (n.rotation + 90) % 360;
        return { ...n, rotation: nextRot, energized: nextRot === n.targetRotation };
      });

      const allAligned = updated.every((n) => n.rotation === n.targetRotation);
      if (allAligned) {
        window.setTimeout(() => finishHack(true), 180);
      }
      return updated;
    });
  };

  const alignedCount = nodes.filter((n) => n.rotation === n.targetRotation).length;

  return (
    <div className="fixed inset-0 z-40 bg-[#0B0F14]/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl bg-[#0F171E]/95 border border-[#00F0FF]/50 p-5 shadow-[0_0_40px_rgba(0,240,255,0.18)]">
        <div className="flex items-center justify-between border-b border-[#1E2D3D] pb-3 mb-4">
          <div className="flex items-center gap-2 text-[#00F0FF] font-mono text-sm font-bold">
            <Cpu className="w-4 h-4" />
            <span>CIRCUIT BYPASS // NODE ALIGNMENT</span>
          </div>

          {diffConfig.hackTimerSec !== null ? (
            <div
              className={`flex items-center gap-1 font-mono text-sm font-bold ${
                timeLeft < 5 ? 'text-[#FF2A55] animate-pulse' : 'text-[#FFB800]'
              }`}
            >
              <Timer className="w-4 h-4" />
              <span>{timeLeft.toFixed(1)}s</span>
            </div>
          ) : (
            <span className="text-xs font-mono text-emerald-400">UNTIMED</span>
          )}
        </div>

        <p className="text-xs font-mono text-slate-300 mb-4">
          Tap or click each relay node to align phase vector to{' '}
          <span className="text-[#00F0FF]">0° (CYAN LOCK)</span>.
          {diffConfig.failedHackTriggersAlarm && (
            <span className="text-[#FF2A55] mt-1 flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5" /> TIMEOUT OR ABORT TRIGGERS SECTOR ALARM
            </span>
          )}
        </p>

        {/* 2x3 Node Grid */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          {nodes.map((node) => {
            const locked = node.rotation === node.targetRotation;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => rotateNode(node.id)}
                className={`h-24 rounded-lg border flex flex-col items-center justify-center gap-2 transition-all active:scale-95 ${
                  locked
                    ? 'bg-[#00F0FF]/15 border-[#00F0FF] text-[#00F0FF] shadow-[0_0_15px_rgba(0,240,255,0.25)]'
                    : 'bg-[#0B0F14] border-[#1E2D3D] text-slate-300 hover:border-[#FFB800]'
                }`}
              >
                <div
                  style={{ transform: `rotate(${node.rotation}deg)` }}
                  className="transition-transform duration-150"
                >
                  <RotateCw className="w-7 h-7" />
                </div>
                <span className="text-[11px] font-mono">
                  {locked ? 'LOCKED 0°' : `${node.rotation}°`}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-xs font-mono">
          <span className="flex items-center gap-1.5 text-slate-300">
            <CheckCircle2 className="w-4 h-4 text-[#00F0FF]" />
            NODES LOCKED: {alignedCount}/{nodes.length}
          </span>

          <button
            type="button"
            onClick={() => finishHack(false)}
            className="flex items-center gap-1 px-3 py-1.5 rounded bg-[#FF2A55]/20 border border-[#FF2A55] text-[#FF2A55] hover:bg-[#FF2A55]/30"
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>ABORT</span>
          </button>
        </div>
      </div>
    </div>
  );
};
