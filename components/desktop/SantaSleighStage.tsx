'use client';

import { useEffect, useRef } from 'react';

interface SantaSleighStageProps {
  className?: string;
}

interface GiftPalette {
  box: string;
  shade: string;
  ribbon: string;
  bow: string;
}

interface FallingGift {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  bounces: number;
  landedAt: number | null;
  palette: GiftPalette;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface HorizonProp {
  kind: 'cottage' | 'pine';
  x: number;
  width: number;
  roofY: number;
  variant: number;
}

const GIFT_PALETTES: GiftPalette[] = [
  { box: '#C82333', shade: '#8E1622', ribbon: '#F2CC6B', bow: '#FFE599' },
  { box: '#157F4D', shade: '#0D5634', ribbon: '#FFFFFF', bow: '#F8FAFC' },
  { box: '#D98A1C', shade: '#A4620E', ribbon: '#C82333', bow: '#EF4444' },
];

const SPARK_COLORS = ['#C82333', '#157F4D', '#E5A93B', '#FFFFFF'];

// 17x12 pixel grid for Santa on his crimson & gold sleigh (facing right)
const SLEIGH_IDLE_MAP = [
  '.......RRRR......',
  '.....WRRRRRR.....',
  '......WWWWWW.....',
  '......WWSSKS.....',
  '...BB.WWWWWW.....',
  '..BGGTRRRRRR..YY.',
  '..BTTKRRRRRR.YY..',
  '.CRRRRRRRRRRYY...',
  '.CCCCCCCCCCCCCR..',
  '..CCCCCCCCCCCC...',
  '...K.......K.....',
  '.YYYYYYYYYYYYYY..',
];

const SLEIGH_TOSS_MAP = [
  '.......RRRR......',
  '.....WRRRRRR.....',
  '....R.WWWWWW.....',
  '...WR.WWSSKS.....',
  '...BB.WWWWWW.....',
  '..BGGTRRRRRR..YY.',
  '..BTTKRRRRRR.YY..',
  '.CRRRRRRRRRRYY...',
  '.CCCCCCCCCCCCCR..',
  '..CCCCCCCCCCCC...',
  '...K.......K.....',
  '.YYYYYYYYYYYYYY..',
];

const SLEIGH_COLORS: Record<string, string> = {
  R: '#C82333', // bright crimson coat/trim
  C: '#8E1622', // deep crimson sleigh hull
  W: '#FFFFFF', // white beard, cuff & fur trim
  S: '#F4C7A1', // face
  K: '#1E252D', // dark crisp outline/belt/eye/struts
  Y: '#E5A93B', // polished gold runners & scroll
  B: '#6E472B', // toy sack
  T: '#4F321D', // toy sack shadow
  G: '#157F4D', // peeking evergreen gift
};

// 14x10 pixel grid for galloping reindeer (2 stride frames, facing right)
const REINDEER_STRIDE_A = [
  '.........A..A.',
  '.........AA.A.',
  '........AAAA..',
  '.........DKD..',
  '.........DDDDN',
  '.W......DDD...',
  '..DDDDDDDDD...',
  '..DDDDDDDD....',
  '.D..D....D..D.',
  'A............A',
];

const REINDEER_STRIDE_B = [
  '.........A..A.',
  '.........AA.A.',
  '........AAAA..',
  '.........DKD..',
  '.........DDDDN',
  '.W......DDD...',
  '..DDDDDDDDD...',
  '..DDDDDDDD....',
  '..DD....DD....',
  '..AA....AA....',
];

const REINDEER_COLORS: Record<string, string> = {
  D: '#7A4B2A', // chestnut coat
  W: '#F8FAFC', // fluffy winter tail
  A: '#4E311C', // antlers & hooves
  K: '#1E252D', // crisp dark eye
  N: '#FF2E43', // Rudolph glowing nose (swapped for dark nose on trailing deer)
};

function drawPixelGrid(
  ctx: CanvasRenderingContext2D,
  grid: string[],
  colors: Record<string, string>,
  ox: number,
  oy: number,
  p: number,
  overrideColor?: Partial<Record<string, string>>,
) {
  const startX = Math.round(ox);
  const startY = Math.round(oy);

  for (let r = 0; r < grid.length; r++) {
    const row = grid[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.') continue;
      const color = overrideColor?.[ch] ?? colors[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(startX + c * p, startY + r * p, p, p);
    }
  }
}

function drawWrappedGift(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  p: number,
  palette: GiftPalette,
  alpha: number,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const gx = Math.round(x);
  const gy = Math.round(y);
  const size = 4 * p;

  // Crisp 1px slate edge outline for legibility over silver foil
  ctx.fillStyle = '#1E252D';
  ctx.fillRect(gx - 1, gy - 1, size + 2, size + 2);

  // Gift body & right/bottom shadow
  ctx.fillStyle = palette.box;
  ctx.fillRect(gx, gy, size, size);
  ctx.fillStyle = palette.shade;
  ctx.fillRect(gx, gy + size - p, size, p);

  // Cross ribbon
  ctx.fillStyle = palette.ribbon;
  ctx.fillRect(gx + Math.floor(size / 2) - Math.ceil(p / 2), gy, p, size);
  ctx.fillRect(gx, gy + Math.floor(size / 2) - Math.ceil(p / 2), size, p);

  // Top pixel bow
  ctx.fillStyle = palette.bow;
  ctx.fillRect(gx + Math.floor(size / 2) - p, gy - p, p, p);
  ctx.fillRect(gx + Math.floor(size / 2), gy - p, p, p);

  ctx.restore();
}

function buildHorizonProps(width: number, groundY: number, p: number): HorizonProp[] {
  if (width < 120) return [];
  const props: HorizonProp[] = [];
  const minX = 20;
  const maxX = width - 20;
  const usable = maxX - minX;
  const count = Math.max(3, Math.min(7, Math.floor(usable / 74)));
  const step = usable / count;

  for (let i = 0; i < count; i++) {
    const jitter = ((i * 19) % 13) - 6;
    const x = Math.round(minX + step * (i + 0.35) + jitter);
    const isCottage = i % 2 === 1;
    if (isCottage) {
      const cw = 9 * p;
      const ch = 6 * p;
      props.push({ kind: 'cottage', x, width: cw, roofY: groundY - ch, variant: i });
    } else {
      const pw = 5 * p;
      const ph = 7 * p;
      props.push({ kind: 'pine', x, width: pw, roofY: groundY - ph, variant: i });
    }
  }
  return props;
}

function drawHorizon(
  ctx: CanvasRenderingContext2D,
  width: number,
  groundY: number,
  p: number,
  props: HorizonProp[],
  nowSec: number,
) {
  // Subtle frost line across the floor of the stage beneath the left window
  ctx.fillStyle = 'rgba(71, 85, 105, 0.38)';
  ctx.fillRect(8, groundY + p, Math.max(0, width - 16), Math.max(1, Math.floor(p * 0.5)));

  ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
  ctx.fillRect(10, groundY, Math.max(0, width - 20), p);

  for (const prop of props) {
    if (prop.kind === 'pine') {
      const cx = prop.x + Math.floor(prop.width / 2);
      const base = groundY;
      // Trunk
      ctx.fillStyle = '#4A3121';
      ctx.fillRect(cx - Math.floor(p / 2), base - p, p, p);
      // Foliage tiers
      ctx.fillStyle = '#157F4D';
      ctx.fillRect(cx - 2 * p, base - 2 * p, 5 * p, p);
      ctx.fillRect(cx - 2 * p, base - 3 * p, 5 * p, p);
      ctx.fillRect(cx - p, base - 4 * p, 3 * p, p);
      ctx.fillRect(cx - p, base - 5 * p, 3 * p, p);
      ctx.fillRect(cx, base - 6 * p, p, p);
      // Crisp snow tips
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx, base - 7 * p, p, p);
      ctx.fillRect(cx - p, base - 4 * p, p, Math.max(1, Math.floor(p * 0.6)));
      ctx.fillRect(cx + p, base - 3 * p, p, Math.max(1, Math.floor(p * 0.6)));
    } else {
      const bx = prop.x;
      const base = groundY;
      const bw = 9 * p;
      const wallH = 4 * p;
      // Wall
      ctx.fillStyle = '#364150';
      ctx.fillRect(bx + p, base - wallH, bw - 2 * p, wallH);
      // Crimson chimney
      ctx.fillStyle = '#C82333';
      ctx.fillRect(bx + bw - 3 * p, base - wallH - 3 * p, p, 2 * p);
      // Chimney smoke puffs drifting upward slowly
      const smokePhase = (nowSec * 1.1 + prop.variant * 0.7) % 2;
      const smokeAlpha = Math.max(0.1, 0.55 - smokePhase * 0.25);
      ctx.fillStyle = `rgba(248, 250, 252, ${smokeAlpha.toFixed(2)})`;
      ctx.fillRect(
        bx + bw - 3 * p + Math.round(smokePhase * p),
        base - wallH - 4 * p - Math.round(smokePhase * 2 * p),
        p,
        p,
      );
      // Pitched slate roof + white snow cap
      ctx.fillStyle = '#1E252D';
      ctx.fillRect(bx, base - wallH - p, bw, p);
      ctx.fillRect(bx + p, base - wallH - 2 * p, bw - 2 * p, p);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(bx, base - wallH - p, bw, Math.max(1, Math.floor(p * 0.6)));
      ctx.fillRect(bx + p, base - wallH - 2 * p, bw - 2 * p, Math.max(1, Math.floor(p * 0.6)));
      // Twinkling warm window glow
      const warmPulse = Math.sin(nowSec * 2.2 + prop.variant * 1.9) > -0.65;
      ctx.fillStyle = warmPulse ? '#F2CC6B' : '#94A3B8';
      ctx.fillRect(bx + 2 * p, base - 3 * p, 2 * p, 2 * p);
      ctx.fillRect(bx + 5 * p, base - 3 * p, p, 2 * p);
    }
  }
}

export function SantaSleighStage({ className = '' }: SantaSleighStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const clickTriggerRef = useRef<((clientX: number) => void) | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let p = 2;
    let groundY = 0;
    let horizonProps: HorizonProp[] = [];

    const gifts: FallingGift[] = [];
    const sparks: SparkParticle[] = [];

    // Continuous flight state across the left stage
    const trainSpeed = 62; // px per sec
    let trainX = 40;
    let sleighCenterX = 70;
    let sleighBottomY = 26;
    let tossTimer = 0;
    let nextDropIn = 1.1;
    let paletteIndex = 0;

    const getLandY = (x: number): number => {
      for (const prop of horizonProps) {
        if (prop.kind === 'cottage' && x >= prop.x && x <= prop.x + prop.width) {
          return prop.roofY - 4 * p;
        }
      }
      return groundY - 4 * p;
    };

    const spawnSparks = (x: number, y: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI * (0.1 + Math.random() * 0.8);
        const speed = 22 + Math.random() * 44;
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 8,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.35,
          color: SPARK_COLORS[(paletteIndex + i) % SPARK_COLORS.length],
          size: Math.random() > 0.4 ? p : Math.max(1, Math.floor(p * 0.75)),
        });
      }
    };

    const spawnGift = (originX: number, originY: number, vx: number) => {
      const palette = GIFT_PALETTES[paletteIndex % GIFT_PALETTES.length];
      paletteIndex += 1;
      const clampedX = Math.max(48, Math.min(width - 20, originX));
      gifts.push({
        x: clampedX,
        y: originY,
        vx,
        vy: -34,
        targetY: getLandY(clampedX),
        bounces: 0,
        landedAt: null,
        palette,
      });
      if (gifts.length > 14) {
        gifts.shift();
      }
    };

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.floor(rect.width);
      height = Math.floor(rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;

      p = height >= 68 ? 2 : 1;
      groundY = Math.max(30, height - 6);
      horizonProps = buildHorizonProps(width, groundY, p);
    };

    syncSize();
    const resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(container);

    clickTriggerRef.current = (clientX: number) => {
      if (height < 44 || width < 100) return;
      const rect = canvas.getBoundingClientRect();
      const localX = clientX - rect.left;
      const sleighVisible = trainX > 20 && trainX < width - 25;
      const dropX = sleighVisible ? sleighCenterX : Math.max(48, Math.min(width - 24, localX));
      const dropY = sleighVisible ? sleighBottomY - 6 * p : Math.max(8, groundY - 36);
      const dropVx = sleighVisible ? -14 + Math.random() * 12 : (Math.random() - 0.5) * 18;
      tossTimer = 0.35;
      spawnGift(dropX, dropY, dropVx);
      spawnSparks(dropX, dropY, 4);
    };

    let rafId = 0;
    let lastTs = performance.now();
    let elapsedSec = 0;

    const renderFrame = (dt: number, nowSec: number) => {
      ctx.clearRect(0, 0, width, height);
      if (height < 44 || width < 100) return;

      drawHorizon(ctx, width, groundY, p, horizonProps, nowSec);

      const sleighW = 17 * p;
      const sleighH = 12 * p;
      const deerW = 14 * p;
      const reinGap = 4 * p;
      const deerGap = 3 * p;
      const trainLen = sleighW + reinGap + deerW * 3 + deerGap * 2;

      if (!reducedMotion) {
        trainX += trainSpeed * dt;
        if (trainX > width + 24) {
          trainX = -trainLen + 14;
        }
      } else {
        trainX = Math.max(60, Math.floor(width * 0.28));
      }

      const ceilingOffset = Math.max(6, Math.round((groundY - sleighH - 22) * 0.22));
      const bobAmplitude = Math.min(5, Math.max(2, (groundY - sleighH - 18) * 0.14));
      const sleighBaseY = ceilingOffset + Math.sin(nowSec * 2.1) * bobAmplitude;
      const sleighTopY = Math.round(sleighBaseY);
      sleighCenterX = trainX + 6 * p;
      sleighBottomY = sleighTopY + sleighH;

      if (tossTimer > 0) {
        tossTimer = Math.max(0, tossTimer - dt);
      }

      // Automatic rhythmic gift tosses while soaring across the open strip
      if (!reducedMotion) {
        nextDropIn -= dt;
        if (nextDropIn <= 0) {
          if (trainX > 52 && trainX < width - 55) {
            tossTimer = 0.36;
            spawnGift(sleighCenterX - 2 * p, sleighTopY + 3 * p, -16 - Math.random() * 14);
            nextDropIn = 1.45 + Math.random() * 0.7;
          } else {
            nextDropIn = 0.35;
          }
        }

        // Subtle pixel runner sparkles behind sleigh runners
        if (trainX > 44 && trainX < width && Math.random() < dt * 11) {
          sparks.push({
            x: trainX - p,
            y: sleighTopY + sleighH - p,
            vx: -18 - Math.random() * 14,
            vy: (Math.random() - 0.5) * 10,
            life: 0,
            maxLife: 0.42,
            color: Math.random() > 0.35 ? '#E5A93B' : '#FFFFFF',
            size: Math.max(1, Math.floor(p * 0.85)),
          });
        }
      }

      // Harness tether lines connecting sleigh front to the 3 reindeer
      const sleighHitchX = Math.round(trainX + sleighW - p);
      const sleighHitchY = Math.round(sleighTopY + 8 * p);
      const deerStartX = Math.round(trainX + sleighW + reinGap);

      ctx.strokeStyle = 'rgba(138, 92, 24, 0.82)';
      ctx.lineWidth = Math.max(1, Math.floor(p * 0.6));
      for (let d = 0; d < 3; d++) {
        const dx = deerStartX + d * (deerW + deerGap);
        const phase = nowSec * 2.1 + (d + 1) * 0.55;
        const dy = Math.round(ceilingOffset + 2 * p + Math.sin(phase) * bobAmplitude);
        const harnessTargetX = dx + 8 * p;
        const harnessTargetY = dy + 5 * p;

        if (d === 0) {
          ctx.beginPath();
          ctx.moveTo(sleighHitchX, sleighHitchY);
          ctx.lineTo(harnessTargetX, harnessTargetY);
          ctx.stroke();
        } else {
          const prevDx = deerStartX + (d - 1) * (deerW + deerGap) + 9 * p;
          const prevDy =
            Math.round(ceilingOffset + 2 * p + Math.sin(nowSec * 2.1 + d * 0.55) * bobAmplitude) + 5 * p;
          ctx.beginPath();
          ctx.moveTo(prevDx, prevDy);
          ctx.lineTo(harnessTargetX, harnessTargetY);
          ctx.stroke();
        }
      }

      // Draw Santa & crimson/gold sleigh
      drawPixelGrid(
        ctx,
        tossTimer > 0 ? SLEIGH_TOSS_MAP : SLEIGH_IDLE_MAP,
        SLEIGH_COLORS,
        trainX,
        sleighTopY,
        p,
      );

      // Draw 3 reindeer (lead deer at index 2 is Rudolph with glowing nose)
      for (let d = 0; d < 3; d++) {
        const dx = deerStartX + d * (deerW + deerGap);
        const bobPhase = nowSec * 2.1 + (d + 1) * 0.55;
        const dy = Math.round(ceilingOffset + 2 * p + Math.sin(bobPhase) * bobAmplitude);
        const strideFrame = Math.floor((nowSec * 7.5 + d * 0.5) % 2) === 0;
        const isRudolph = d === 2;

        if (isRudolph) {
          // Faint crisp pixel glow around Rudolph's red nose
          const pulse = 0.28 + 0.18 * Math.sin(nowSec * 7);
          ctx.fillStyle = `rgba(239, 68, 68, ${pulse.toFixed(2)})`;
          ctx.fillRect(dx + deerW - 2 * p, dy + 2 * p, 3 * p, 3 * p);
        }

        drawPixelGrid(
          ctx,
          strideFrame ? REINDEER_STRIDE_A : REINDEER_STRIDE_B,
          REINDEER_COLORS,
          dx,
          dy,
          p,
          isRudolph ? undefined : { N: '#2D1C10' },
        );

        // Tiny crimson collar on each reindeer neck
        ctx.fillStyle = '#C82333';
        ctx.fillRect(dx + 8 * p, dy + 5 * p, 2 * p, p);
      }

      // Update & draw falling wrapped gifts
      for (let i = gifts.length - 1; i >= 0; i--) {
        const g = gifts[i];
        if (!reducedMotion) {
          if (g.landedAt === null) {
            g.vy += 175 * dt;
            g.x += g.vx * dt;
            g.y += g.vy * dt;
            g.targetY = getLandY(g.x);

            if (g.y >= g.targetY) {
              g.y = g.targetY;
              if (g.bounces === 0 && Math.abs(g.vy) > 48) {
                g.vy = -44;
                g.vx *= 0.4;
                g.bounces = 1;
                spawnSparks(g.x + 2 * p, g.y + 3 * p, 4);
              } else {
                g.vx = 0;
                g.vy = 0;
                g.landedAt = nowSec;
                spawnSparks(g.x + 2 * p, g.y + 2 * p, 6);
              }
            }
          }
        }

        let alpha = 1;
        if (g.landedAt !== null) {
          const rested = nowSec - g.landedAt;
          if (rested > 2.3) {
            alpha = Math.max(0, 1 - (rested - 2.3) / 0.55);
          }
          if (rested >= 2.85) {
            gifts.splice(i, 1);
            continue;
          }
        }

        drawWrappedGift(ctx, g.x, g.y, p, g.palette, alpha);
      }

      // Update & draw pixel sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        s.vy += 65 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const alpha = 1 - s.life / s.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
        ctx.restore();
      }
    };

    const tick = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      elapsedSec += dt;
      renderFrame(dt, elapsedSec);
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    if (reducedMotion) {
      renderFrame(0.016, 0.5);
    } else {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      resizeObserver.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      clickTriggerRef.current = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      onClick={(e) => clickTriggerRef.current?.(e.clientX)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const rect = containerRef.current?.getBoundingClientRect();
          if (rect) clickTriggerRef.current?.(rect.left + rect.width * 0.5);
        }
      }}
      aria-label="Santa sleigh pixel animation — press or click to drop an extra gift"
      title="Click anywhere below the console to toss a bonus gift!"
      className={`relative select-none cursor-pointer overflow-hidden ${className}`}
    >
      <canvas ref={canvasRef} className="block w-full h-full pointer-events-none" />
    </div>
  );
}
