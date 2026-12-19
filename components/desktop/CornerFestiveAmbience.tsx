'use client';

import { useEffect, useRef } from 'react';

interface PolarStar {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  tint: string;
}

function BottomRightAurora() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 520;
    const height = 270;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const stars: PolarStar[] = [
      { x: 446, y: 156, r: 1.2, phase: 0.2, speed: 1.4, tint: '248, 250, 252' },
      { x: 486, y: 112, r: 1.1, phase: 1.7, speed: 1.9, tint: '167, 243, 208' },
      { x: 382, y: 214, r: 1.1, phase: 2.8, speed: 1.2, tint: '248, 250, 252' },
      { x: 470, y: 218, r: 1.3, phase: 0.9, speed: 1.6, tint: '167, 243, 208' },
    ];

    const drawSoftRibbon = (
      points: Array<[number, number]>,
      lineWidth: number,
      blurPx: number,
      stops: Array<[number, string]>,
      composite: GlobalCompositeOperation = 'source-over',
    ) => {
      ctx.save();
      ctx.globalCompositeOperation = composite;
      ctx.filter = blurPx > 0 ? `blur(${blurPx}px)` : 'none';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = lineWidth;

      const [first, ...rest] = points;
      const last = points[points.length - 1];
      const grad = ctx.createLinearGradient(first[0], first[1], last[0], last[1]);
      for (const [offset, color] of stops) {
        grad.addColorStop(offset, color);
      }

      ctx.strokeStyle = grad;
      ctx.beginPath();
      ctx.moveTo(first[0], first[1]);
      for (let i = 0; i < rest.length - 1; i++) {
        const curr = rest[i];
        const next = rest[i + 1];
        const midX = (curr[0] + next[0]) * 0.5;
        const midY = (curr[1] + next[1]) * 0.5;
        ctx.quadraticCurveTo(curr[0], curr[1], midX, midY);
      }
      ctx.lineTo(last[0], last[1]);
      ctx.stroke();
      ctx.restore();
    };

    const renderAurora = (t: number) => {
      ctx.clearRect(0, 0, width, height);

      // Smooth polar twilight backing so soft emerald/teal/violet ribbons pop cleanly over light silver
      ctx.save();
      ctx.translate(width, height);
      ctx.scale(1.28, 0.74);
      const cornerMist = ctx.createRadialGradient(0, 0, 14, 0, 0, 340);
      cornerMist.addColorStop(0, 'rgba(10, 26, 38, 0.38)');
      cornerMist.addColorStop(0.45, 'rgba(14, 34, 46, 0.18)');
      cornerMist.addColorStop(0.78, 'rgba(16, 40, 52, 0.06)');
      cornerMist.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = cornerMist;
      ctx.beginPath();
      ctx.arc(0, 0, 340, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const driftA = Math.sin(t * 0.42);
      const driftB = Math.cos(t * 0.31);
      const driftC = Math.sin(t * 0.55 + 1.2);
      const breath = 0.88 + 0.12 * Math.sin(t * 0.65);

      // Broad diffused aurora cloud glow filling the lower-right desk corner
      ctx.save();
      ctx.translate(width - 96, height - 28);
      ctx.scale(1.35, 0.72);
      const auroraCloud = ctx.createRadialGradient(0, 0, 8, 0, 0, 210);
      auroraCloud.addColorStop(0, `rgba(16, 185, 129, ${(0.34 * breath).toFixed(3)})`);
      auroraCloud.addColorStop(0.45, `rgba(20, 184, 166, ${(0.22 * breath).toFixed(3)})`);
      auroraCloud.addColorStop(0.78, `rgba(124, 58, 237, ${(0.10 * breath).toFixed(3)})`);
      auroraCloud.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = auroraCloud;
      ctx.beginPath();
      ctx.arc(0, 0, 210, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Broad diffused outer emerald-teal glow veil
      drawSoftRibbon(
        [
          [150, height - 18 + driftA * 5],
          [270, height - 34 + driftB * 7],
          [388, height - 68 + driftA * 8],
          [width - 28, height - 122 + driftC * 7],
          [width + 18, height - 154],
        ],
        54,
        20,
        [
          [0, 'rgba(5, 150, 105, 0)'],
          [0.22, `rgba(16, 185, 129, ${(0.56 * breath).toFixed(3)})`],
          [0.56, `rgba(13, 148, 136, ${(0.50 * breath).toFixed(3)})`],
          [0.84, `rgba(124, 58, 237, ${(0.36 * breath).toFixed(3)})`],
          [1, 'rgba(139, 92, 246, 0)'],
        ],
      );

      // Secondary drifting boreal aqua / soft violet mist along the upper curve
      drawSoftRibbon(
        [
          [195, height - 24 + driftB * 6],
          [312, height - 48 + driftC * 7],
          [420, height - 96 + driftB * 8],
          [width + 14, height - 174 + driftA * 6],
        ],
        38,
        16,
        [
          [0, 'rgba(45, 212, 191, 0)'],
          [0.28, `rgba(52, 211, 153, ${(0.44 * breath).toFixed(3)})`],
          [0.62, `rgba(20, 184, 166, ${(0.42 * breath).toFixed(3)})`],
          [0.86, `rgba(167, 139, 250, ${(0.30 * breath).toFixed(3)})`],
          [1, 'rgba(225, 29, 72, 0.12)'],
        ],
      );

      // Luminous inner aurora glow core (soft gaussian ribbon, no hologram bars)
      drawSoftRibbon(
        [
          [190, height - 14 + driftC * 4],
          [306, height - 26 + driftA * 5],
          [416, height - 54 + driftB * 6],
          [width + 10, height - 104 + driftC * 5],
        ],
        22,
        11,
        [
          [0, 'rgba(167, 243, 208, 0)'],
          [0.25, `rgba(110, 231, 183, ${(0.44 * breath).toFixed(3)})`],
          [0.64, `rgba(52, 211, 153, ${(0.38 * breath).toFixed(3)})`],
          [0.88, `rgba(45, 212, 191, ${(0.24 * breath).toFixed(3)})`],
          [1, 'rgba(196, 181, 253, 0)'],
        ],
        'lighter',
      );

      // Warm reflective emerald-teal wash along bottom-right corner edge
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const floorGlow = ctx.createRadialGradient(
        width - 78,
        height - 10,
        8,
        width - 78,
        height - 10,
        225,
      );
      floorGlow.addColorStop(0, `rgba(52, 211, 153, ${(0.30 * breath).toFixed(3)})`);
      floorGlow.addColorStop(0.48, `rgba(20, 184, 166, ${(0.16 * breath).toFixed(3)})`);
      floorGlow.addColorStop(0.8, 'rgba(124, 58, 237, 0.06)');
      floorGlow.addColorStop(1, 'rgba(20, 184, 166, 0)');
      ctx.fillStyle = floorGlow;
      ctx.fillRect(width - 320, height - 135, 320, 135);
      ctx.restore();

      // Subtle arctic sparkle glints
      for (const s of stars) {
        const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        ctx.fillStyle = `rgba(${s.tint}, ${twinkle.toFixed(2)})`;
        ctx.fillRect(Math.round(s.x), Math.round(s.y), Math.ceil(s.r), Math.ceil(s.r));
      }
    };

    if (reducedMotion) {
      renderAurora(1.4);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      renderAurora(t);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed bottom-0 right-0 z-[5] pointer-events-none select-none hidden md:block"
    >
      <canvas ref={canvasRef} className="block" />
    </div>
  );
}

export function CornerFestiveAmbience() {
  return <BottomRightAurora />;
}
