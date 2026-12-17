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

    let rafId = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const flakes: Snowflake[] = Array.from({ length: 42 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 0.9 + Math.random() * 2.0,
      s: 0.3 + Math.random() * 0.7,
      d: -0.25 + Math.random() * 0.5,
    }));

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (snowEnabled) {
        ctx.fillStyle = 'rgba(245, 239, 230, 0.55)';
        for (const f of flakes) {
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
          f.y += f.s;
          f.x += f.d;
          if (f.y > canvas.height + 4) {
            f.y = -4;
            f.x = Math.random() * canvas.width;
          }
          if (f.x > canvas.width + 4) f.x = -4;
          if (f.x < -4) f.x = canvas.width + 4;
        }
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

    const palette = ['#E05252', '#34A867', '#F5EFE6', '#E9C46A', '#6EE7A0'];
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
              ? 'bg-[#2B1616] text-[#FCA5A5] border-berry'
              : toast.variant === 'success'
                ? 'bg-[#12261B] text-pineGlow border-pine'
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
