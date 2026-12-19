'use client';

import React, { useEffect, useRef } from 'react';
import { formatExchangeCountdown } from '@/lib/game-prompts';
import type { GroupView } from '@/lib/types';
import { HolidayLedGarland } from '../hardware/HolidayLedGarland';

export type ScreensaverTheme = 'gold' | 'pine' | 'berry';

interface HolidayScreensaverProps {
  group: GroupView;
  activeCount: number;
  playing: boolean;
  theme: ScreensaverTheme;
  onTogglePlaying: () => void;
  onCycleTheme: () => void;
}

const THEME_CONFIG: Record<
  ScreensaverTheme,
  {
    label: string;
    headlineClass: string;
    glowRgba: string;
    badgeClass: string;
    snowRgb: string;
  }
> = {
  gold: {
    label: '01 RED · GOLD',
    headlineClass: 'text-[#FDE68A] drop-shadow-[0_0_12px_rgba(248,113,113,0.45)]',
    glowRgba: 'rgba(200, 35, 51, 0.16)',
    badgeClass: 'border-[#F87171]/50 bg-[#F87171]/15 text-[#FCA5A5]',
    snowRgb: '248, 250, 252',
  },
  pine: {
    label: '02 EVERGREEN',
    headlineClass: 'text-[#6EE7B7] drop-shadow-[0_0_12px_rgba(52,211,153,0.45)]',
    glowRgba: 'rgba(21, 127, 77, 0.18)',
    badgeClass: 'border-[#34D399]/50 bg-[#34D399]/15 text-[#6EE7B7]',
    snowRgb: '209, 250, 229',
  },
  berry: {
    label: '03 CRIMSON',
    headlineClass: 'text-[#FB7185] drop-shadow-[0_0_12px_rgba(251,113,133,0.5)]',
    glowRgba: 'rgba(220, 38, 38, 0.2)',
    badgeClass: 'border-[#FB7185]/50 bg-[#FB7185]/15 text-[#FDA4AF]',
    snowRgb: '255, 228, 230',
  },
};

interface PixelFlake {
  x: number;
  y: number;
  size: number;
  vy: number;
  vx: number;
  alpha: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export function HolidayScreensaver({
  group,
  activeCount,
  playing,
  theme,
  onTogglePlaying,
  onCycleTheme,
}: HolidayScreensaverProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparksRef = useRef<Spark[]>([]);
  const wakeLoopRef = useRef<(() => void) | null>(null);
  const cfg = THEME_CONFIG[theme];
  const countdown = formatExchangeCountdown(group.exchangeDate);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      canvas.width = Math.max(240, parent.clientWidth);
      canvas.height = Math.max(180, parent.clientHeight);
    };
    resize();
    window.addEventListener('resize', resize);

    const flakes: PixelFlake[] = Array.from({ length: 34 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      size: Math.random() > 0.65 ? 3 : 2,
      vy: 0.25 + Math.random() * 0.5,
      vx: -0.15 + Math.random() * 0.3,
      alpha: 0.28 + Math.random() * 0.48,
    }));

    let rafId = 0;
    const render = () => {
      rafId = 0;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const f of flakes) {
        ctx.fillStyle = `rgba(${cfg.snowRgb}, ${f.alpha})`;
        ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
        if (playing) {
          f.y += f.vy;
          f.x += f.vx;
          if (f.y > canvas.height) {
            f.y = -4;
            f.x = Math.random() * canvas.width;
          }
          if (f.x > canvas.width) f.x = 0;
          if (f.x < 0) f.x = canvas.width;
        }
      }

      const nextSparks: Spark[] = [];
      for (const s of sparksRef.current) {
        ctx.fillStyle = s.color;
        ctx.globalAlpha = Math.max(0, s.life / 28);
        ctx.fillRect(Math.round(s.x), Math.round(s.y), 3, 3);
        ctx.globalAlpha = 1;
        if (s.life > 1) {
          nextSparks.push({
            ...s,
            x: s.x + s.vx,
            y: s.y + s.vy,
            vy: s.vy + 0.08,
            life: s.life - 1,
          });
        }
      }
      sparksRef.current = nextSparks;

      if (playing || sparksRef.current.length > 0) {
        rafId = requestAnimationFrame(render);
      }
    };

    wakeLoopRef.current = () => {
      if (!rafId) rafId = requestAnimationFrame(render);
    };

    render();

    return () => {
      wakeLoopRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [playing, cfg.snowRgb]);

  const handleScreenTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const palette = ['#F2CC6B', '#E36B74', '#4ADE80', '#F3EFE7'];
    for (let i = 0; i < 14; i++) {
      const angle = (Math.PI * 2 * i) / 14 + Math.random() * 0.3;
      const speed = 1 + Math.random() * 2.4;
      sparksRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        life: 24 + Math.floor(Math.random() * 10),
        color: palette[i % palette.length],
      });
    }
    wakeLoopRef.current?.();
  };

  return (
    <div
      onClick={handleScreenTap}
      className="relative flex-1 min-h-0 rounded-[9px] bg-[#0E0F11] hw-dot-matrix overflow-hidden flex flex-col justify-between p-4 sm:p-5 gap-3 cursor-pointer select-none"
      style={{
        boxShadow: `inset 0 0 42px ${cfg.glowRgba}, inset 0 0 22px rgba(0, 0, 0, 0.75)`,
      }}
      title="Click screen for pixel sparkles"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
      />

      {/* Top hardware bezel screws + fairy lights */}
      <div className="relative z-10 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="hw-screw shrink-0" />
            <span className="font-mono text-[10px] text-[#969CA6] tracking-wider truncate">
              CH-02 // XMAS.SCR
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCycleTheme();
              }}
              className={`px-2 py-0.5 rounded border font-mono text-[9px] transition-colors ${cfg.badgeClass}`}
            >
              {cfg.label}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTogglePlaying();
              }}
              className="px-1.5 py-0.5 rounded bg-[#1B1D22] border border-[#32363E] font-mono text-[9px] text-[#F1F2F4] hover:border-[#4D535E]"
            >
              {playing ? 'LIVE' : 'HOLD'}
            </button>
            <span className="hw-screw shrink-0" />
          </div>
        </div>

        <HolidayLedGarland count={11} animated={playing} />
      </div>

      {/* Centerpiece: Christmas x Hardware Pixel Display */}
      <div className="relative z-10 my-auto py-3 flex flex-col items-center text-center gap-3">
        {/* Cozy Pixel Holiday Scene (Tree + Hearth + Wrapped Gifts) */}
        <svg
          width="116"
          height="68"
          viewBox="0 0 29 17"
          shapeRendering="crispEdges"
          className="rounded-lg border border-[#2B2F36] bg-[#141619]/95 p-1.5 shadow-inner"
          aria-hidden="true"
        >
          <rect width="29" height="17" fill="#141619" />
          {/* Moon & stars */}
          <rect x="2" y="2" width="1" height="1" fill="#F2CC6B" />
          <rect x="25" y="3" width="1" height="1" fill="#F3EFE7" />
          <rect x="21" y="1" width="1" height="1" fill="#6EE7A0" />

          {/* Pixel Pine Tree */}
          <rect x="13" y="1" width="3" height="2" fill="#F2CC6B" />
          <rect x="12" y="3" width="5" height="2" fill="#4ADE80" />
          <rect x="10" y="5" width="9" height="2" fill="#34A867" />
          <rect x="9" y="7" width="11" height="3" fill="#24844F" />
          <rect x="8" y="10" width="13" height="2" fill="#1B663D" />
          <rect x="13" y="12" width="3" height="3" fill="#8C6239" />

          {/* Tree ornament LEDs */}
          <rect x="11" y="6" width="1" height="1" fill="#E36B74" />
          <rect x="17" y="6" width="1" height="1" fill="#F2CC6B" />
          <rect x="14" y="8" width="1" height="1" fill="#F3EFE7" />
          <rect x="10" y="10" width="1" height="1" fill="#F2CC6B" />
          <rect x="18" y="10" width="1" height="1" fill="#E36B74" />

          {/* Cozy Hearth / Cabin Glow on left */}
          <rect x="2" y="10" width="5" height="5" fill="#2A231E" />
          <rect x="3" y="12" width="3" height="3" fill="#E36B74" />
          <rect x="4" y="13" width="1" height="2" fill="#F2CC6B" />
          <rect x="1" y="9" width="7" height="1" fill="#6B7280" />

          {/* Wrapped Pixel Gifts on right */}
          <rect x="21" y="12" width="3" height="3" fill="#E36B74" />
          <rect x="22" y="12" width="1" height="3" fill="#F2CC6B" />
          <rect x="25" y="11" width="3" height="4" fill="#4ADE80" />
          <rect x="26" y="11" width="1" height="4" fill="#F3EFE7" />

          {/* Snow ground */}
          <rect x="0" y="15" width="29" height="2" fill="#22252A" />
          <rect x="0" y="15" width="29" height="1" fill="#3B4048" />
        </svg>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#181A1E] border border-[#2E323A] font-mono text-[9px] text-[#C5CBD3]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F87171] shadow-[0_0_6px_rgba(248,113,113,0.8)]" />
            <span>WINTER CONSOLE · DEC 25</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#4ADE80] shadow-[0_0_6px_rgba(74,222,128,0.8)]" />
          </div>

          <h2
            className={`font-display text-2xl sm:text-[26px] font-bold tracking-[0.12em] uppercase leading-tight ${cfg.headlineClass}`}
          >
            MERRY CHRISTMAS
          </h2>

          <p className="font-mono text-[11px] text-[#969CA6] tracking-wider">
            {group.name} · {activeCount} FRIENDS · {countdown}
          </p>
        </div>
      </div>

      {/* Bottom telemetry bar */}
      <div className="relative z-10 flex items-center justify-between gap-2 pt-2 border-t border-[#272A30] font-mono text-[10px] text-[#969CA6]">
        <div className="flex items-center gap-1.5">
          <span className="hw-screw" />
          <span className="truncate">ROOM {group.inviteCode}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[#F1F2F4]">TAP SCREEN FOR SPARKS</span>
          <span className="hw-screw" />
        </div>
      </div>
    </div>
  );
}
