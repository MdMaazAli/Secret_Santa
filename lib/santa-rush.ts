export const RACE_DURATION_SEC = 45;
export const MAX_ROOM_PLAYERS = 4;

export interface RushPalette {
  id: string;
  label: string;
  primary: string;
  trim: string;
  trail: string;
}

export const PLAYER_SLEIGH_COLORS: RushPalette[] = [
  { id: 'crimson', label: 'Crimson', primary: '#E11D48', trim: '#F2CC6B', trail: '#FB7185' },
  { id: 'emerald', label: 'Pine', primary: '#10B981', trim: '#A7F3D0', trail: '#34D399' },
  { id: 'gold', label: 'Amber', primary: '#F59E0B', trim: '#FEF3C7', trail: '#FBBF24' },
  { id: 'ice', label: 'Frost', primary: '#38BDF8', trim: '#E0F2FE', trail: '#7DD3FC' },
];

export type TrackObstacleKind = 'cottage' | 'pine' | 'cloud';

export interface TrackEntity {
  id: number;
  x: number;
  width: number;
  height: number;
  kind: TrackObstacleKind;
  chimneyOffsetX?: number;
  chimneyWidth?: number;
  cloudY?: number;
  treatOffsetY?: number;
  hasAntenna?: boolean;
  windowSeed: number;
}

export function createRng(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateTrackSegments(seed: number, count = 68): TrackEntity[] {
  const rng = createRng(seed);
  const entities: TrackEntity[] = [];
  let cursorX = 240;

  for (let i = 0; i < count; i++) {
    const roll = rng();
    const spacing = 108 + Math.floor(rng() * 54);

    if (roll < 0.62) {
      // Snow-topped cottage with lit brick chimney target
      const width = 58 + Math.floor(rng() * 24);
      const height = 40 + Math.floor(rng() * 26);
      const chimneyWidth = 18;
      const chimneyOffsetX = 12 + Math.floor(rng() * Math.max(8, width - chimneyWidth - 16));
      const hasAntenna = rng() > 0.76;
      const spawnTreat = rng() > 0.52;

      entities.push({
        id: i,
        x: cursorX,
        width,
        height,
        kind: 'cottage',
        chimneyOffsetX,
        chimneyWidth,
        hasAntenna,
        treatOffsetY: spawnTreat ? 78 + Math.floor(rng() * 52) : undefined,
        windowSeed: Math.floor(rng() * 1000),
      });
      cursorX += width + spacing;
    } else if (roll < 0.84) {
      // Tall frosted pine tree obstacle along the ground line
      const width = 34 + Math.floor(rng() * 12);
      const height = 66 + Math.floor(rng() * 44);
      const spawnTreat = rng() > 0.45;

      entities.push({
        id: i,
        x: cursorX,
        width,
        height,
        kind: 'pine',
        treatOffsetY: spawnTreat ? height + 26 + Math.floor(rng() * 34) : undefined,
        windowSeed: i,
      });
      cursorX += width + spacing - 10;
    } else {
      // Drifting upper snowcloud to glide cleanly under or over
      const width = 46 + Math.floor(rng() * 16);
      const height = 20;
      const cloudY = 48 + Math.floor(rng() * 74);

      entities.push({
        id: i,
        x: cursorX,
        width,
        height,
        kind: 'cloud',
        cloudY,
        treatOffsetY: rng() > 0.4 ? 102 + Math.floor(rng() * 46) : undefined,
        windowSeed: i,
      });
      cursorX += width + spacing;
    }
  }

  return entities;
}

export function computeDeliveryPoints(streakBeforeDrop: number): number {
  const capped = Math.max(0, Math.min(4, streakBeforeDrop));
  return 100 + capped * 25;
}

export type RushSfxKind =
  | 'flap'
  | 'toss'
  | 'score'
  | 'treat'
  | 'bump'
  | 'countdown'
  | 'go'
  | 'finish';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => undefined);
  }
  return sharedAudioCtx;
}

function playTone(
  ctx: AudioContext,
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  volume: number,
  type: OscillatorType = 'triangle',
  delaySec = 0,
) {
  const startAt = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, startAt);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startAt + durationSec);
  }

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(volume, startAt + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + durationSec + 0.02);
}

export function playRushSfx(kind: RushSfxKind, muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  switch (kind) {
    case 'flap':
      playTone(ctx, 290, 420, 0.08, 0.045, 'triangle');
      break;
    case 'toss':
      playTone(ctx, 480, 310, 0.09, 0.045, 'sine');
      break;
    case 'score':
      playTone(ctx, 523.25, 523.25, 0.08, 0.065, 'triangle', 0);
      playTone(ctx, 659.25, 659.25, 0.09, 0.065, 'triangle', 0.055);
      playTone(ctx, 783.99, 783.99, 0.14, 0.07, 'triangle', 0.11);
      break;
    case 'treat':
      playTone(ctx, 698.46, 880, 0.11, 0.055, 'sine', 0);
      break;
    case 'bump':
      playTone(ctx, 180, 92, 0.16, 0.07, 'triangle', 0);
      break;
    case 'countdown':
      playTone(ctx, 440, 440, 0.09, 0.05, 'sine', 0);
      break;
    case 'go':
      playTone(ctx, 587.33, 880, 0.16, 0.07, 'triangle', 0);
      break;
    case 'finish':
      playTone(ctx, 523.25, 523.25, 0.1, 0.06, 'triangle', 0);
      playTone(ctx, 659.25, 659.25, 0.1, 0.06, 'triangle', 0.09);
      playTone(ctx, 783.99, 783.99, 0.1, 0.06, 'triangle', 0.18);
      playTone(ctx, 1046.5, 1046.5, 0.24, 0.07, 'triangle', 0.27);
      break;
  }
}

const BEST_SCORE_STORAGE_KEY = 'santa_rush_best_v1';

export function readSantaRushBestScore(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

export function saveSantaRushBestScore(score: number): number {
  const prev = readSantaRushBestScore();
  const next = Math.max(prev, Math.floor(score));
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage quota / privacy mode restrictions
    }
  }
  return next;
}
