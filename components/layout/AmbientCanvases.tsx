'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

interface AmbientContextValue {
  snowEnabled: boolean;
  toggleSnow: () => void;
  fireConfetti: () => void;
  showToast: (message: string, variant?: 'default' | 'success' | 'error') => void;
}

const AmbientContext = createContext<AmbientContextValue | null>(null);

export function useAmbient(): AmbientContextValue {
  const ctx = useContext(AmbientContext);
  if (!ctx) throw new Error('useAmbient must be used within AmbientProvider');
  return ctx;
}

interface Snowflake {
  x: number;
  y: number;
  r: number;
  s: number;
  d: number;
  phase: number;
  rot: number;
  vRot: number;
  alpha: number;
  crystal: 0 | 1 | 2 | null;
}

function drawCrystalPath(ctx: CanvasRenderingContext2D, variant: 0 | 1 | 2) {
  ctx.beginPath();
  if (variant === 1) {
    const hexR = 3.2;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 2;
      const hx = Math.cos(a) * hexR;
      const hy = Math.sin(a) * hexR;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
  }

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    if (variant === 0) {
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -13);
      ctx.moveTo(-3.2, -8.3);
      ctx.lineTo(0, -5.5);
      ctx.lineTo(3.2, -8.3);
      ctx.moveTo(-2.5, -11.4);
      ctx.lineTo(0, -9.2);
      ctx.lineTo(2.5, -11.4);
    } else if (variant === 1) {
      ctx.moveTo(0, -3.2);
      ctx.lineTo(0, -13.2);
      ctx.moveTo(-2.3, -7.4);
      ctx.lineTo(2.3, -7.4);
      ctx.moveTo(-2.2, -11.9);
      ctx.lineTo(0, -10.1);
      ctx.lineTo(2.2, -11.9);
    } else {
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -12.5);
      ctx.moveTo(-2.8, -10.3);
      ctx.lineTo(0, -7.8);
      ctx.lineTo(2.8, -10.3);
      ctx.rotate(Math.PI / 6);
      ctx.moveTo(0, -2.5);
      ctx.lineTo(0, -7.2);
    }
    ctx.restore();
  }
}

function createCrystalSprite(variant: 0 | 1 | 2, dpr: number): HTMLCanvasElement {
  const logicalSize = 36;
  const sprite = document.createElement('canvas');
  sprite.width = logicalSize * dpr;
  sprite.height = logicalSize * dpr;
  const sctx = sprite.getContext('2d');
  if (!sctx) return sprite;

  sctx.scale(dpr, dpr);
  sctx.translate(logicalSize / 2, logicalSize / 2);
  sctx.lineCap = 'round';
  sctx.lineJoin = 'round';

  // Soft steel-slate rim so white crystals stay visible over silver windows
  drawCrystalPath(sctx, variant);
  sctx.strokeStyle = 'rgba(54, 72, 86, 0.34)';
  sctx.lineWidth = 2.15;
  sctx.stroke();

  // Crisp frost-white crystalline core
  drawCrystalPath(sctx, variant);
  sctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
  sctx.lineWidth = 1.1;
  sctx.stroke();

  return sprite;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rot: number;
  vRot: number;
}

export function AmbientProvider({ children }: { children: React.ReactNode }) {
  const [snowEnabled, setSnowEnabled] = useState(true);
  const [toast, setToast] = useState<{
    message: string;
    variant: 'default' | 'success' | 'error';
  } | null>(null);

  const snowRef = useRef<HTMLCanvasElement | null>(null);
  const confettiRef = useRef<HTMLCanvasElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (message: string, variant: 'default' | 'success' | 'error' = 'default') => {
      setToast({ message, variant });
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        setToast(null);
      }, 2800);
    },
    []
  );

  const toggleSnow = useCallback(() => {
    setSnowEnabled((prev) => {
      const next = !prev;
      showToast(next ? 'Snow: On' : 'Snow: Off');
      return next;
    });
  }, [showToast]);

  useEffect(() => {
    const canvas = snowRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;

    const resize = () => {
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    if (!snowEnabled) {
      ctx.clearRect(0, 0, viewW, viewH);
      window.addEventListener('resize', resize);
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    window.addEventListener('resize', resize);
    const sprites: [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement] = [
      createCrystalSprite(0, dpr),
      createCrystalSprite(1, dpr),
      createCrystalSprite(2, dpr),
    ];

    // Blend subtle tiny powder dots with crisp tumbling 6-point snow crystals
    const flakes: Snowflake[] = Array.from({ length: 44 }, (_, idx) => {
      const isCrystal = idx < 18;
      return {
        x: Math.random() * viewW,
        y: Math.random() * viewH,
        r: isCrystal ? 6 + Math.random() * 4.8 : 1.0 + Math.random() * 1.4,
        s: isCrystal ? 0.42 + Math.random() * 0.48 : 0.28 + Math.random() * 0.42,
        d: -0.18 + Math.random() * 0.36,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() > 0.5 ? 1 : -1) * (0.004 + Math.random() * 0.008),
        alpha: isCrystal ? 0.52 + Math.random() * 0.34 : 0.45 + Math.random() * 0.38,
        crystal: isCrystal ? ((idx % 3) as 0 | 1 | 2) : null,
      };
    });

    let rafId = 0;
    const tick = () => {
      ctx.clearRect(0, 0, viewW, viewH);
      for (const f of flakes) {
        if (f.crystal !== null) {
          const drawSize = f.r * 2.4;
          ctx.save();
          ctx.globalAlpha = f.alpha;
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          ctx.drawImage(sprites[f.crystal], -drawSize / 2, -drawSize / 2, drawSize, drawSize);
          ctx.restore();
          f.rot += f.vRot;
        } else {
          ctx.save();
          ctx.globalAlpha = f.alpha;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r + 0.45, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(64, 82, 94, 0.24)';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
          ctx.fill();
          ctx.restore();
        }

        f.y += f.s;
        f.x += f.d + Math.sin(f.y * 0.014 + f.phase) * 0.22;

        if (f.y > viewH + 18) {
          f.y = -18;
          f.x = Math.random() * viewW;
        }
        if (f.x > viewW + 18) f.x = -18;
        if (f.x < -18) f.x = viewW + 18;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [snowEnabled]);

  const fireConfetti = useCallback(() => {
    const canvas = confettiRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const palette = ['#C82333', '#157F4D', '#FFFFFF', '#E5A93B', '#22A06B'];
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;

    const pieces: ConfettiPiece[] = Array.from({ length: 55 }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 4 + Math.random() * 9;
      return {
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        color: palette[Math.floor(Math.random() * palette.length)],
        rot: Math.random() * Math.PI * 2,
        vRot: -0.2 + Math.random() * 0.4,
      };
    });

    let frame = 0;
    const animate = () => {
      frame += 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.35;
        p.rot += p.vRot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, 1 - frame / 65);
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (frame < 65) {
        requestAnimationFrame(animate);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
    requestAnimationFrame(animate);
  }, []);

  return (
    <AmbientContext.Provider value={{ snowEnabled, toggleSnow, fireConfetti, showToast }}>
      <canvas
        ref={snowRef}
        id="snowCanvas"
        className="fixed inset-0 pointer-events-none z-30"
        aria-hidden="true"
      />
      <canvas
        ref={confettiRef}
        id="confettiCanvas"
        className="fixed inset-0 pointer-events-none z-50"
        aria-hidden="true"
      />
      {children}
      {toast && (
        <div
          id="toast"
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 px-4 py-2.5 rounded-xl shadow-2xl text-xs font-mono border animate-slide-up flex items-center gap-2 ${
            toast.variant === 'error'
              ? 'bg-[#FCEEEF] text-[#9F1239] border-berry'
              : toast.variant === 'success'
                ? 'bg-[#ECFDF3] text-[#0E683E] border-pine'
                : 'bg-chassis text-cream border-rim'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              toast.variant === 'error'
                ? 'led-berry'
                : toast.variant === 'success'
                  ? 'led-green'
                  : 'led-amber'
            }`}
          />
          <span>{toast.message}</span>
        </div>
      )}
    </AmbientContext.Provider>
  );
}
