'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getAmplifyClient } from '@/lib/amplify-client';
import {
  PLAYER_SLEIGH_COLORS,
  RACE_DURATION_SEC,
  MAX_ROOM_PLAYERS,
  computeDeliveryPoints,
  generateTrackSegments,
  playRushSfx,
  readSantaRushBestScore,
  saveSantaRushBestScore,
  type TrackEntity,
} from '@/lib/santa-rush';
import type { GroupView, MemberView } from '@/lib/types';

export type RushPhase = 'title' | 'lobby' | 'countdown' | 'playing' | 'finished';

interface SantaRushGameProps {
  group: GroupView;
  currentMember: MemberView | null;
  members: MemberView[];
  isDemoMode: boolean;
  paused: boolean;
  sfxMuted: boolean;
  onPhaseChange?: (phase: RushPhase) => void;
  onHudProgress?: (pct: number, label: string) => void;
  onTogglePause?: () => void;
}

interface RoomPlayer {
  memberId: string;
  displayName: string;
  joinedAt: number;
  lastSeenAt: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  score: number;
  delivered: number;
  finished: boolean;
  dropSeq: number;
}

interface DroppedGift {
  x: number;
  y: number;
  vx: number;
  vy: number;
  colorIndex: number;
  delivered: boolean;
  ghost: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface CpuRacer {
  id: string;
  name: string;
  colorIndex: number;
  worldX: number;
  y: number;
  score: number;
  delivered: number;
  phaseOffset: number;
  speedBias: number;
}

interface WireMessage {
  groupId: string;
  kind: 'JOIN' | 'PING' | 'START' | 'STATE' | 'FINISH' | 'LEAVE';
  memberId: string;
  displayName: string;
  payloadJson: string;
  sentAtMs: number;
}

// Compact pixel Santa & sleigh pointing right (16x11)
const RUSH_SLEIGH_SPRITE = [
  '......RRRR......',
  '....WRRRRRR.....',
  '.....WWWWWW.....',
  '.....WWSSKS.....',
  '..BB.WWWWWW.....',
  '.BGGTRRRRRR.YY..',
  '.BTTKRRRRRRYY...',
  'CRRRRRRRRRYY....',
  'CCCCCCCCCCCCCR..',
  '..K.......K.....',
  'YYYYYYYYYYYYYY..',
];

const RUSH_REINDEER_SPRITE = [
  '......A.A.',
  '.....AAAA.',
  '......DKDN',
  '..W..DDD..',
  '...DDDDDD.',
  '..D.D..D..',
  '.A......A.',
];

const SPRITE_COLORS: Record<string, string> = {
  R: '#C82333',
  C: '#8E1622',
  W: '#FFFFFF',
  S: '#F4C7A1',
  K: '#1E252D',
  Y: '#F2CC6B',
  B: '#7C4D2B',
  T: '#56341C',
  G: '#157F4D',
  A: '#6E472B',
  D: '#946338',
  N: '#FF2E43',
};

function drawSprite(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  ox: number,
  oy: number,
  p: number,
  tintOverride?: { primary?: string; trim?: string },
) {
  const sx = Math.round(ox);
  const sy = Math.round(oy);
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.') continue;
      let fill = SPRITE_COLORS[ch];
      if (tintOverride?.primary && (ch === 'R' || ch === 'C')) {
        fill = tintOverride.primary;
      } else if (tintOverride?.trim && ch === 'Y') {
        fill = tintOverride.trim;
      }
      if (!fill) continue;
      ctx.fillStyle = fill;
      ctx.fillRect(sx + c * p, sy + r * p, p, p);
    }
  }
}

export function SantaRushGame({
  group,
  currentMember,
  members,
  isDemoMode,
  paused,
  sfxMuted,
  onPhaseChange,
  onHudProgress,
  onTogglePause,
}: SantaRushGameProps) {
  const myMemberId = currentMember?.id ?? `guest-${group.id.slice(0, 6)}`;
  const myName = (currentMember?.displayName ?? 'Santa').split(' ')[0].slice(0, 11);

  const [phase, setPhase] = useState<RushPhase>('title');
  const [mode, setMode] = useState<'solo' | 'room'>('solo');
  const [ghostPacers, setGhostPacers] = useState(true);
  const [bestScore, setBestScore] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);

  const [hudScore, setHudScore] = useState(0);
  const [hudStreak, setHudStreak] = useState(0);
  const [hudHearts, setHudHearts] = useState(3);
  const [hudTimeLeft, setHudTimeLeft] = useState(RACE_DURATION_SEC);
  const [countdownNum, setCountdownNum] = useState(3);
  const [hudRankLabel, setHudRankLabel] = useState('1ST');
  const [soloResults, setSoloResults] = useState<
    Array<{ memberId: string; displayName: string; score: number; delivered: number }>
  >([]);

  const [roomRoster, setRoomRoster] = useState<RoomPlayer[]>([]);
  const [awsSyncedRoom, setAwsSyncedRoom] = useState(false);

  const canvasBoxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const pausedRef = useRef(paused);
  const mutedRef = useRef(sfxMuted);
  const phaseRef = useRef<RushPhase>(phase);
  const modeRef = useRef<'solo' | 'room'>(mode);
  const ghostPacersRef = useRef(ghostPacers);
  const onPhaseChangeRef = useRef(onPhaseChange);
  const onHudProgressRef = useRef(onHudProgress);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    mutedRef.current = sfxMuted;
  }, [sfxMuted]);

  useEffect(() => {
    phaseRef.current = phase;
    onPhaseChangeRef.current?.(phase);
  }, [phase]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    ghostPacersRef.current = ghostPacers;
  }, [ghostPacers]);

  useEffect(() => {
    onHudProgressRef.current = onHudProgress;
  }, [onHudProgress]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setBestScore(readSantaRushBestScore());
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Mutable live game state kept off React render path for steady 60fps
  const runRef = useRef<{
    seed: number;
    track: TrackEntity[];
    deliveredIds: Set<number>;
    collectedTreatIds: Set<number>;
    hitObstacleIds: Set<number>;
    playerWorldX: number;
    playerY: number;
    playerVy: number;
    invulnTimer: number;
    dropCooldown: number;
    dropSeq: number;
    score: number;
    deliveredCount: number;
    streak: number;
    hearts: number;
    elapsed: number;
    gifts: DroppedGift[];
    sparks: Spark[];
    popups: FloatingText[];
    cpus: CpuRacer[];
    lastNetPushAt: number;
  }>({
    seed: 20261225,
    track: [],
    deliveredIds: new Set(),
    collectedTreatIds: new Set(),
    hitObstacleIds: new Set(),
    playerWorldX: 0,
    playerY: 112,
    playerVy: 0,
    invulnTimer: 0,
    dropCooldown: 0,
    dropSeq: 0,
    score: 0,
    deliveredCount: 0,
    streak: 0,
    hearts: 3,
    elapsed: 0,
    gifts: [],
    sparks: [],
    popups: [],
    cpus: [],
    lastNetPushAt: 0,
  });

  const roomPlayersRef = useRef<Map<string, RoomPlayer>>(new Map());
  const bcRef = useRef<BroadcastChannel | null>(null);

  const syncRosterState = useCallback(() => {
    const list = Array.from(roomPlayersRef.current.values())
      .sort((a, b) => a.joinedAt - b.joinedAt || a.memberId.localeCompare(b.memberId))
      .slice(0, MAX_ROOM_PLAYERS);
    setRoomRoster(list);
  }, []);

  const broadcastWireEvent = useCallback(
    (kind: WireMessage['kind'], payload: Record<string, unknown>) => {
      const msg: WireMessage = {
        groupId: group.id,
        kind,
        memberId: myMemberId,
        displayName: myName,
        payloadJson: JSON.stringify(payload),
        sentAtMs: Date.now(),
      };

      // Local cross-tab BroadcastChannel for instant local sandbox multi-tab racing
      try {
        bcRef.current?.postMessage(msg);
      } catch {
        // Ignore closed channel
      }

      // Live AWS AppSync PubSub (NONE_DS: 0 DynamoDB ops, 0 Lambda calls)
      if (!isDemoMode) {
        try {
          const client = getAmplifyClient();
          const muts = client.mutations as unknown as Record<
            string,
            ((args: WireMessage) => Promise<unknown>) | undefined
          >;
          const fn = muts.publishSantaRushEvent;
          if (typeof fn === 'function') {
            void fn(msg).catch(() => undefined);
          }
        } catch {
          // Safe fallback if outputs predate Santa Rush schema
        }
      }
    },
    [group.id, isDemoMode, myMemberId, myName],
  );

  const buildCpuRacers = useCallback(
    (seed: number): CpuRacer[] => {
      const otherMembers = members.filter((m) => m.id !== myMemberId);
      const fallbackNames = ['Dash', 'Pip', 'Blitzen'];
      return [0, 1, 2].map((idx) => {
        const candidate = otherMembers[idx];
        const first = candidate
          ? candidate.displayName.split(' ')[0].slice(0, 10)
          : fallbackNames[idx];
        return {
          id: `cpu-${idx}`,
          name: first,
          colorIndex: (idx + 1) % PLAYER_SLEIGH_COLORS.length,
          worldX: 0,
          y: 92 + ((seed + idx * 31) % 58),
          score: 0,
          delivered: 0,
          phaseOffset: idx * 1.45,
          speedBias: 0.96 + idx * 0.04,
        };
      });
    },
    [members, myMemberId],
  );

  const beginCountdownAndRun = useCallback(
    (raceSeed: number, raceMode: 'solo' | 'room') => {
      setMode(raceMode);
      modeRef.current = raceMode;
      setIsNewBest(false);

      const track = generateTrackSegments(raceSeed, 72);
      runRef.current = {
        seed: raceSeed,
        track,
        deliveredIds: new Set(),
        collectedTreatIds: new Set(),
        hitObstacleIds: new Set(),
        playerWorldX: 0,
        playerY: 112,
        playerVy: 0,
        invulnTimer: 0,
        dropCooldown: 0,
        dropSeq: 0,
        score: 0,
        deliveredCount: 0,
        streak: 0,
        hearts: 3,
        elapsed: 0,
        gifts: [],
        sparks: [],
        popups: [],
        cpus: raceMode === 'solo' && ghostPacersRef.current ? buildCpuRacers(raceSeed) : [],
        lastNetPushAt: 0,
      };

      // Reset room players' run stats
      for (const p of roomPlayersRef.current.values()) {
        p.x = 0;
        p.y = 112;
        p.targetX = 0;
        p.targetY = 112;
        p.score = 0;
        p.delivered = 0;
        p.finished = false;
      }
      syncRosterState();

      setHudScore(0);
      setHudStreak(0);
      setHudHearts(3);
      setHudTimeLeft(RACE_DURATION_SEC);
      setCountdownNum(3);
      setPhase('countdown');
      playRushSfx('countdown', mutedRef.current);
      onHudProgressRef.current?.(0, 'READY');
    },
    [buildCpuRacers, syncRosterState],
  );

  // Countdown tick controller
  useEffect(() => {
    if (phase !== 'countdown') return;
    const t1 = window.setTimeout(() => {
      setCountdownNum(2);
      playRushSfx('countdown', mutedRef.current);
    }, 680);
    const t2 = window.setTimeout(() => {
      setCountdownNum(1);
      playRushSfx('countdown', mutedRef.current);
    }, 1360);
    const t3 = window.setTimeout(() => {
      setPhase('playing');
      playRushSfx('go', mutedRef.current);
      onHudProgressRef.current?.(100, `0:${RACE_DURATION_SEC}`);
    }, 2040);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [phase]);

  // Room PubSub connection (active whenever user enters Room Lobby, Countdown, Playing, or Finish)
  useEffect(() => {
    const inRoomLifecycle =
      mode === 'room' &&
      (phase === 'lobby' || phase === 'countdown' || phase === 'playing' || phase === 'finished');

    if (!inRoomLifecycle) {
      roomPlayersRef.current.clear();
      return;
    }

    const now = Date.now();
    if (!roomPlayersRef.current.has(myMemberId)) {
      roomPlayersRef.current.set(myMemberId, {
        memberId: myMemberId,
        displayName: myName,
        joinedAt: now,
        lastSeenAt: now,
        x: 0,
        y: 112,
        targetX: 0,
        targetY: 112,
        score: 0,
        delivered: 0,
        finished: false,
        dropSeq: 0,
      });
    }
    syncRosterState();

    const handleWire = (msg: WireMessage) => {
      if (!msg || msg.groupId !== group.id) return;
      if (msg.memberId === myMemberId) return;

      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(msg.payloadJson || '{}') as Record<string, unknown>;
      } catch {
        parsed = {};
      }

      const ts = Date.now();
      if (msg.kind === 'LEAVE') {
        roomPlayersRef.current.delete(msg.memberId);
        syncRosterState();
        return;
      }

      const existing = roomPlayersRef.current.get(msg.memberId);
      const joinedAt =
        typeof parsed.joinedAt === 'number'
          ? parsed.joinedAt
          : existing?.joinedAt ?? msg.sentAtMs ?? ts;

      if (msg.kind === 'JOIN' || msg.kind === 'PING') {
        if (!existing && roomPlayersRef.current.size < MAX_ROOM_PLAYERS) {
          roomPlayersRef.current.set(msg.memberId, {
            memberId: msg.memberId,
            displayName: msg.displayName,
            joinedAt,
            lastSeenAt: ts,
            x: 0,
            y: 112,
            targetX: 0,
            targetY: 112,
            score: 0,
            delivered: 0,
            finished: false,
            dropSeq: 0,
          });
          syncRosterState();
          // Reply immediately so newcomer discovers everyone in room
          if (msg.kind === 'JOIN') {
            broadcastWireEvent('PING', {
              joinedAt: roomPlayersRef.current.get(myMemberId)?.joinedAt ?? ts,
            });
          }
        } else if (existing) {
          existing.lastSeenAt = ts;
        }
        return;
      }

      if (msg.kind === 'START') {
        const seed = typeof parsed.seed === 'number' ? parsed.seed : 20261225;
        if (phaseRef.current === 'lobby' || phaseRef.current === 'finished') {
          beginCountdownAndRun(seed, 'room');
        }
        return;
      }

      if (msg.kind === 'STATE' || msg.kind === 'FINISH') {
        if (!existing && roomPlayersRef.current.size < MAX_ROOM_PLAYERS) {
          roomPlayersRef.current.set(msg.memberId, {
            memberId: msg.memberId,
            displayName: msg.displayName,
            joinedAt,
            lastSeenAt: ts,
            x: 0,
            y: 112,
            targetX: 0,
            targetY: 112,
            score: 0,
            delivered: 0,
            finished: false,
            dropSeq: 0,
          });
        }
        const target = roomPlayersRef.current.get(msg.memberId);
        if (!target) return;

        target.lastSeenAt = ts;
        const incomingX = typeof parsed.x === 'number' ? parsed.x : target.targetX;
        const incomingY = typeof parsed.y === 'number' ? parsed.y : target.targetY;
        const incomingDropSeq = typeof parsed.dropSeq === 'number' ? parsed.dropSeq : target.dropSeq;

        if (incomingDropSeq > target.dropSeq && phaseRef.current === 'playing') {
          runRef.current.gifts.push({
            x: incomingX,
            y: incomingY + 12,
            vx: 38,
            vy: 82,
            colorIndex: 1,
            delivered: false,
            ghost: true,
          });
        }

        target.targetX = incomingX;
        target.targetY = incomingY;
        target.dropSeq = incomingDropSeq;
        if (typeof parsed.score === 'number') target.score = parsed.score;
        if (typeof parsed.delivered === 'number') target.delivered = parsed.delivered;
        if (msg.kind === 'FINISH') {
          target.finished = true;
          syncRosterState();
        }
      }
    };

    // 1. Browser BroadcastChannel (always active on local tabs)
    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(`santa-rush:${group.id}`);
      bcRef.current = bc;
      bc.onmessage = (e) => handleWire(e.data as WireMessage);
    }

    // 2. AWS AppSync WebSocket subscription (when live & schema includes onSantaRushEvent)
    let appSyncSub: { unsubscribe: () => void } | null = null;
    let hasAppSync = false;
    if (!isDemoMode) {
      try {
        const client = getAmplifyClient();
        const subs = client.subscriptions as unknown as Record<
          string,
          ((args: { groupId: string }) => {
            subscribe: (handlers: {
              next: (ev: { data?: WireMessage | null }) => void;
              error?: (err: unknown) => void;
            }) => { unsubscribe: () => void };
          }) | undefined
        >;
        const onEvent = subs.onSantaRushEvent;
        if (typeof onEvent === 'function') {
          hasAppSync = true;
          appSyncSub = onEvent({ groupId: group.id }).subscribe({
            next: ({ data }) => {
              if (data) handleWire(data);
            },
            error: () => {
              // Keep graceful local fallback on transient socket disconnects
            },
          });
        }
      } catch {
        hasAppSync = false;
      }
    }
    queueMicrotask(() => setAwsSyncedRoom(hasAppSync));

    const myJoinedAt = roomPlayersRef.current.get(myMemberId)?.joinedAt ?? now;
    broadcastWireEvent('JOIN', { joinedAt: myJoinedAt });

    const pingTimer = window.setInterval(() => {
      const ts = Date.now();
      const me = roomPlayersRef.current.get(myMemberId);
      if (me) me.lastSeenAt = ts;
      broadcastWireEvent('PING', { joinedAt: myJoinedAt });

      // Remove disconnected players after 11s silence
      let removed = false;
      for (const [id, p] of roomPlayersRef.current.entries()) {
        if (id !== myMemberId && ts - p.lastSeenAt > 11000) {
          roomPlayersRef.current.delete(id);
          removed = true;
        }
      }
      if (removed) syncRosterState();
    }, 2600);

    return () => {
      window.clearInterval(pingTimer);
      broadcastWireEvent('LEAVE', {});
      appSyncSub?.unsubscribe();
      bc?.close();
      bcRef.current = null;
    };
  }, [
    beginCountdownAndRun,
    broadcastWireEvent,
    group.id,
    isDemoMode,
    mode,
    myMemberId,
    myName,
    phase,
    syncRosterState,
  ]);

  const doFlap = useCallback(() => {
    if (phaseRef.current !== 'playing' || pausedRef.current) return;
    runRef.current.playerVy = -176;
    playRushSfx('flap', mutedRef.current);
  }, []);

  const doDropGift = useCallback(() => {
    if (phaseRef.current !== 'playing' || pausedRef.current) return;
    const state = runRef.current;
    if (state.dropCooldown > 0) return;

    state.dropCooldown = 0.24;
    state.dropSeq += 1;
    state.gifts.push({
      x: state.playerWorldX + 12,
      y: state.playerY + 18,
      vx: 42,
      vy: 88,
      colorIndex: state.dropSeq % 3,
      delivered: false,
      ghost: false,
    });
    playRushSfx('toss', mutedRef.current);
  }, []);

  // Keyboard controls while Santa Rush tab is visible
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (phaseRef.current !== 'playing') return;

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        doFlap();
      } else if (
        e.code === 'ArrowDown' ||
        e.key === 's' ||
        e.key === 'S' ||
        e.key === 'd' ||
        e.key === 'D' ||
        e.key === 'f' ||
        e.key === 'F'
      ) {
        e.preventDefault();
        doDropGift();
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        onTogglePause?.();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [doDropGift, doFlap, onTogglePause]);

  // Main 60fps canvas gameplay & rendering loop
  useEffect(() => {
    const box = canvasBoxRef.current;
    const canvas = canvasRef.current;
    if (!box || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 460;
    let height = 340;
    let dpr = 1;

    const syncSize = () => {
      const rect = box.getBoundingClientRect();
      width = Math.max(260, Math.floor(rect.width));
      height = Math.max(220, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(box);

    const stars = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 97 + 19) % 440) / 440,
      y: ((i * 53 + 11) % 210) / 210,
      phase: i * 0.7,
      size: i % 5 === 0 ? 2 : 1.2,
    }));

    let rafId = 0;
    let lastTs = performance.now();
    let lastHudSyncAt = 0;

    const spawnBurst = (wx: number, wy: number, colors: string[], count: number) => {
      const state = runRef.current;
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI * (0.1 + Math.random() * 0.8);
        const speed = 35 + Math.random() * 65;
        state.sparks.push({
          x: wx,
          y: wy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.3,
          color: colors[i % colors.length],
          size: Math.random() > 0.45 ? 3 : 2,
        });
      }
    };

    const tick = (ts: number) => {
      const dt = Math.min(0.045, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      const nowSec = ts / 1000;

      const state = runRef.current;
      const groundY = height - 18;
      const cameraScreenX = Math.round(width * 0.22);

      // Simulate physics only while actively playing and unpaused
      if (phaseRef.current === 'playing' && !pausedRef.current) {
        state.elapsed += dt;
        const progress = Math.min(1, state.elapsed / RACE_DURATION_SEC);
        const cruiseSpeed = 114 + progress * 34;

        state.playerWorldX += cruiseSpeed * dt;
        state.playerVy += 410 * dt;
        state.playerY += state.playerVy * dt;

        // Soft top & snowline bounds
        if (state.playerY < 26) {
          state.playerY = 26;
          state.playerVy = Math.max(0, state.playerVy);
        }
        if (state.playerY > groundY - 26) {
          state.playerY = groundY - 26;
          state.playerVy = -115;
        }

        if (state.invulnTimer > 0) state.invulnTimer = Math.max(0, state.invulnTimer - dt);
        if (state.dropCooldown > 0) state.dropCooldown = Math.max(0, state.dropCooldown - dt);

        // Trailing sleigh stardust
        if (Math.random() < dt * 16) {
          state.sparks.push({
            x: state.playerWorldX - 4,
            y: state.playerY + 19,
            vx: -24 - Math.random() * 18,
            vy: (Math.random() - 0.5) * 16,
            life: 0,
            maxLife: 0.38,
            color: Math.random() > 0.35 ? '#F2CC6B' : '#FFFFFF',
            size: 2,
          });
        }

        // Update CPU Pacers in Solo Mode
        for (const cpu of state.cpus) {
          cpu.worldX += cruiseSpeed * cpu.speedBias * dt;
          const wave = Math.sin(nowSec * 2.1 + cpu.phaseOffset) * 28;
          cpu.y = Math.max(38, Math.min(groundY - 56, 98 + wave));
          // Approximate chimney pass bonus for lively scoreboard feel
          for (const ent of state.track) {
            if (
              ent.kind === 'cottage' &&
              Math.abs(cpu.worldX - (ent.x + (ent.chimneyOffsetX ?? 20))) < 5 &&
              (ent.id + cpu.colorIndex) % 3 !== 0
            ) {
              cpu.score += 100;
              cpu.delivered += 1;
            }
          }
        }

        // Interpolate live multiplayer ghosts cleanly between 4Hz wire snapshots
        if (modeRef.current === 'room') {
          for (const [id, p] of roomPlayersRef.current.entries()) {
            if (id === myMemberId) {
              p.x = state.playerWorldX;
              p.y = state.playerY;
              p.score = state.score;
              p.delivered = state.deliveredCount;
            } else {
              p.x += (p.targetX - p.x) * Math.min(1, dt * 8);
              p.y += (p.targetY - p.y) * Math.min(1, dt * 8);
            }
          }

          // Publish snapshot ~4 times/sec cleanly
          if (ts - state.lastNetPushAt >= 240) {
            state.lastNetPushAt = ts;
            broadcastWireEvent('STATE', {
              x: Math.round(state.playerWorldX),
              y: Math.round(state.playerY),
              score: state.score,
              delivered: state.deliveredCount,
              dropSeq: state.dropSeq,
            });
          }
        }

        // Sleigh hitbox vs obstacles & treats
        const sx1 = state.playerWorldX + 4;
        const sx2 = state.playerWorldX + 54;
        const sy1 = state.playerY + 4;
        const sy2 = state.playerY + 20;

        for (const ent of state.track) {
          if (ent.x + ent.width < state.playerWorldX - 80 || ent.x > state.playerWorldX + 180) {
            continue;
          }

          // Treat / Cookie pickup
          if (ent.treatOffsetY && !state.collectedTreatIds.has(ent.id)) {
            const tx = ent.x + ent.width * 0.5;
            const ty = groundY - ent.treatOffsetY;
            if (sx2 >= tx - 9 && sx1 <= tx + 9 && sy2 >= ty - 9 && sy1 <= ty + 9) {
              state.collectedTreatIds.add(ent.id);
              state.score += 35;
              if (state.hearts < 3) state.hearts += 1;
              playRushSfx('treat', mutedRef.current);
              spawnBurst(tx, ty, ['#F2CC6B', '#FFFFFF', '#34D399'], 6);
              state.popups.push({ x: tx, y: ty - 8, text: '+35 COOKIE', color: '#F2CC6B', life: 0.75 });
            }
          }

          // Forgiving collision check
          if (state.invulnTimer <= 0 && !state.hitObstacleIds.has(ent.id)) {
            let hit = false;
            if (ent.kind === 'pine') {
              const px1 = ent.x + 7;
              const px2 = ent.x + ent.width - 7;
              const py1 = groundY - ent.height + 6;
              if (sx2 > px1 && sx1 < px2 && sy2 > py1) hit = true;
            } else if (ent.kind === 'cloud' && ent.cloudY !== undefined) {
              const cx1 = ent.x + 6;
              const cx2 = ent.x + ent.width - 6;
              const cy1 = ent.cloudY + 3;
              const cy2 = ent.cloudY + ent.height - 3;
              if (sx2 > cx1 && sx1 < cx2 && sy2 > cy1 && sy1 < cy2) hit = true;
            } else if (ent.kind === 'cottage') {
              const rx1 = ent.x + 4;
              const rx2 = ent.x + ent.width - 4;
              const topBound = groundY - ent.height - (ent.hasAntenna ? 14 : 0);
              if (sx2 > rx1 && sx1 < rx2 && sy2 > topBound) hit = true;
            }

            if (hit) {
              state.hitObstacleIds.add(ent.id);
              state.invulnTimer = 1.25;
              state.streak = 0;
              state.hearts = Math.max(1, state.hearts - 1);
              state.playerVy = -110;
              playRushSfx('bump', mutedRef.current);
              spawnBurst(state.playerWorldX + 24, state.playerY + 12, ['#E2E8F0', '#94A3B8', '#EF4444'], 8);
              state.popups.push({
                x: state.playerWorldX + 18,
                y: state.playerY - 6,
                text: 'BONK!',
                color: '#F87171',
                life: 0.75,
              });
            }
          }
        }

        // Dropped Gifts physics & chimney scoring
        for (let i = state.gifts.length - 1; i >= 0; i--) {
          const g = state.gifts[i];
          g.vy += 360 * dt;
          g.x += g.vx * dt;
          g.y += g.vy * dt;

          if (!g.ghost && !g.delivered) {
            for (const ent of state.track) {
              if (ent.kind !== 'cottage' || state.deliveredIds.has(ent.id)) continue;
              const cx = ent.x + (ent.chimneyOffsetX ?? 16);
              const cw = (ent.chimneyWidth ?? 18) + 8;
              const cy = groundY - ent.height - 10;
              if (g.x + 7 >= cx - 4 && g.x <= cx + cw - 4 && g.y + 7 >= cy && g.y <= cy + 16) {
                g.delivered = true;
                state.deliveredIds.add(ent.id);
                const pts = computeDeliveryPoints(state.streak);
                state.score += pts;
                state.streak += 1;
                state.deliveredCount += 1;
                playRushSfx('score', mutedRef.current);
                spawnBurst(cx + 8, cy, ['#F2CC6B', '#10B981', '#EF4444', '#FFFFFF'], 10);
                state.popups.push({
                  x: cx,
                  y: cy - 10,
                  text: state.streak > 1 ? `+${pts} ×${Math.min(state.streak, 5)}` : `+${pts}`,
                  color: '#34D399',
                  life: 0.9,
                });
                state.gifts.splice(i, 1);
                break;
              }
            }
          }

          if (i < state.gifts.length && g.y > groundY - 4) {
            spawnBurst(g.x, groundY - 4, ['#F8FAFC', '#94A3B8'], 4);
            state.gifts.splice(i, 1);
          }
        }

        // Particles & Popups
        for (let i = state.sparks.length - 1; i >= 0; i--) {
          const sp = state.sparks[i];
          sp.life += dt;
          if (sp.life >= sp.maxLife) {
            state.sparks.splice(i, 1);
            continue;
          }
          sp.vy += 90 * dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
        }
        for (let i = state.popups.length - 1; i >= 0; i--) {
          const pp = state.popups[i];
          pp.life -= dt;
          pp.y -= 24 * dt;
          if (pp.life <= 0) state.popups.splice(i, 1);
        }

        // Throttled HUD React sync (~5Hz)
        if (ts - lastHudSyncAt >= 180) {
          lastHudSyncAt = ts;
          const remaining = Math.max(0, Math.ceil(RACE_DURATION_SEC - state.elapsed));
          setHudScore(state.score);
          setHudStreak(state.streak);
          setHudHearts(state.hearts);
          setHudTimeLeft(remaining);

          const pct = Math.round((remaining / RACE_DURATION_SEC) * 100);
          onHudProgressRef.current?.(pct, `0:${String(remaining).padStart(2, '0')}`);

          // Compute live rank among racers
          const allScores =
            modeRef.current === 'room'
              ? Array.from(roomPlayersRef.current.values()).map((r) => r.score)
              : [state.score, ...state.cpus.map((c) => c.score)];
          const ahead = allScores.filter((sc) => sc > state.score).length;
          const suffixes = ['1ST', '2ND', '3RD', '4TH'];
          setHudRankLabel(suffixes[Math.min(3, ahead)] ?? '1ST');
        }

        // End of 45s Dash
        if (state.elapsed >= RACE_DURATION_SEC) {
          const finalScore = state.score;
          const prevBest = readSantaRushBestScore();
          const savedBest = saveSantaRushBestScore(finalScore);
          setBestScore(savedBest);
          setIsNewBest(finalScore > prevBest && finalScore > 0);
          setHudScore(finalScore);
          setHudTimeLeft(0);
          onHudProgressRef.current?.(0, 'DONE');
          playRushSfx('finish', mutedRef.current);

          if (modeRef.current === 'room') {
            const me = roomPlayersRef.current.get(myMemberId);
            if (me) {
              me.score = finalScore;
              me.delivered = state.deliveredCount;
              me.finished = true;
            }
            broadcastWireEvent('FINISH', {
              x: Math.round(state.playerWorldX),
              y: Math.round(state.playerY),
              score: finalScore,
              delivered: state.deliveredCount,
            });
            syncRosterState();
          } else {
            const soloBoard = [
              {
                memberId: myMemberId,
                displayName: `${myName} (You)`,
                score: finalScore,
                delivered: state.deliveredCount,
              },
              ...state.cpus.map((c) => ({
                memberId: c.id,
                displayName: c.name,
                score: c.score,
                delivered: c.delivered,
              })),
            ].sort((a, b) => b.score - a.score);
            setSoloResults(soloBoard);
          }

          setPhase('finished');
        }
      }

      // ================= RENDER SCENE =================
      ctx.clearRect(0, 0, width, height);
      const camX = state.playerWorldX - cameraScreenX;

      // Obsidian winter night sky + subtle horizon aurora strip
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#0D0E10');
      sky.addColorStop(0.75, '#12151B');
      sky.addColorStop(1, '#19212A');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      const aurora = ctx.createLinearGradient(0, groundY - 58, 0, groundY);
      aurora.addColorStop(0, 'rgba(16, 185, 129, 0)');
      aurora.addColorStop(0.6, 'rgba(16, 185, 129, 0.09)');
      aurora.addColorStop(1, 'rgba(45, 212, 191, 0.14)');
      ctx.fillStyle = aurora;
      ctx.fillRect(0, groundY - 58, width, 58);

      // Twinkling night stars & crescent moon
      for (const st of stars) {
        const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(nowSec * 1.9 + st.phase));
        ctx.fillStyle = `rgba(241, 242, 244, ${alpha.toFixed(2)})`;
        ctx.fillRect(Math.round(st.x * width), Math.round(st.y * height), st.size, st.size);
      }

      const moonX = width - 48;
      const moonY = 38;
      ctx.fillStyle = '#F2CC6B';
      ctx.beginPath();
      ctx.arc(moonX, moonY, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0D0E10';
      ctx.beginPath();
      ctx.arc(moonX + 4, moonY - 2, 8.5, 0, Math.PI * 2);
      ctx.fill();

      // Track obstacles & glowing chimneys
      for (const ent of state.track) {
        const sx = Math.round(ent.x - camX);
        if (sx + ent.width < -40 || sx > width + 40) continue;

        if (ent.kind === 'cottage') {
          const wallTop = groundY - ent.height;
          // House walls
          ctx.fillStyle = '#1E232B';
          ctx.fillRect(sx + 4, wallTop + 8, ent.width - 8, ent.height - 8);
          // Warm lit windows
          ctx.fillStyle = '#F2CC6B';
          for (let wx = sx + 10; wx < sx + ent.width - 14; wx += 14) {
            ctx.fillRect(wx, wallTop + 18, 7, 8);
          }
          // Pitched snow roof
          ctx.fillStyle = '#2B313C';
          ctx.fillRect(sx, wallTop + 4, ent.width, 6);
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(sx, wallTop + 3, ent.width, 3);
          ctx.fillRect(sx + 5, wallTop, ent.width - 10, 3);

          // Antenna if present
          if (ent.hasAntenna) {
            ctx.fillStyle = '#64748B';
            ctx.fillRect(sx + ent.width - 12, wallTop - 14, 2, 14);
            ctx.fillRect(sx + ent.width - 16, wallTop - 12, 10, 2);
          }

          // Brick chimney + glowing delivery indicator
          const cx = sx + (ent.chimneyOffsetX ?? 16);
          const cw = ent.chimneyWidth ?? 18;
          const cy = wallTop - 8;
          const isDone = state.deliveredIds.has(ent.id);

          ctx.fillStyle = '#991B1B';
          ctx.fillRect(cx, cy, cw, 11);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(cx - 1, cy, cw + 2, 3);

          if (!isDone) {
            const beacon = ctx.createLinearGradient(cx, cy - 30, cx, cy);
            beacon.addColorStop(0, 'rgba(242, 204, 107, 0)');
            beacon.addColorStop(1, 'rgba(242, 204, 107, 0.28)');
            ctx.fillStyle = beacon;
            ctx.fillRect(cx - 2, cy - 30, cw + 4, 30);
          } else {
            ctx.fillStyle = '#10B981';
            ctx.fillRect(cx + Math.floor(cw / 2) - 2, cy - 5, 4, 4);
          }
        } else if (ent.kind === 'pine') {
          const base = groundY;
          const mid = sx + Math.floor(ent.width / 2);
          ctx.fillStyle = '#4A3121';
          ctx.fillRect(mid - 3, base - 10, 6, 10);

          ctx.fillStyle = '#157F4D';
          const tiers = 4;
          const tierH = Math.floor((ent.height - 8) / tiers);
          for (let tIdx = 0; tIdx < tiers; tIdx++) {
            const tw = Math.max(8, ent.width - tIdx * 6);
            const ty = base - 10 - (tIdx + 1) * tierH;
            ctx.fillRect(mid - Math.floor(tw / 2), ty, tw, tierH);
            ctx.fillStyle = '#F8FAFC';
            ctx.fillRect(mid - Math.floor(tw / 2), ty, tw, 2);
            ctx.fillStyle = '#157F4D';
          }
        } else if (ent.kind === 'cloud' && ent.cloudY !== undefined) {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.34)';
          ctx.fillRect(sx + 4, ent.cloudY + 4, ent.width - 8, ent.height - 6);
          ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
          ctx.fillRect(sx + 8, ent.cloudY, ent.width - 16, 10);
          ctx.fillRect(sx, ent.cloudY + 6, ent.width, 8);
        }

        // Collectible Cookie
        if (ent.treatOffsetY && !state.collectedTreatIds.has(ent.id)) {
          const tx = sx + Math.round(ent.width * 0.5);
          const ty = Math.round(groundY - ent.treatOffsetY + Math.sin(nowSec * 3.5 + ent.id) * 4);
          ctx.fillStyle = 'rgba(242, 204, 107, 0.22)';
          ctx.beginPath();
          ctx.arc(tx, ty, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#D97706';
          ctx.fillRect(tx - 5, ty - 5, 10, 10);
          ctx.fillStyle = '#F2CC6B';
          ctx.fillRect(tx - 4, ty - 4, 8, 8);
          ctx.fillStyle = '#4F321D';
          ctx.fillRect(tx - 2, ty - 2, 2, 2);
          ctx.fillRect(tx + 1, ty + 1, 2, 2);
        }
      }

      // Snowy ground bar
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, groundY + 3, width, height - groundY);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, groundY, width, 4);

      // Teammate / CPU Ghosts
      const drawGhostRacer = (gx: number, gy: number, label: string, colorIdx: number) => {
        if (gx < -80 || gx > width + 60) return;
        const pal = PLAYER_SLEIGH_COLORS[colorIdx % PLAYER_SLEIGH_COLORS.length];
        ctx.save();
        ctx.globalAlpha = 0.55;
        drawSprite(ctx, RUSH_SLEIGH_SPRITE, gx, gy, 2, { primary: pal.primary, trim: pal.trim });
        drawSprite(ctx, RUSH_REINDEER_SPRITE, gx + 36, gy + 5, 2);
        ctx.fillStyle = pal.trim;
        ctx.font = 'bold 9px monospace';
        ctx.fillText(label, Math.round(gx), Math.round(gy - 4));
        ctx.restore();
      };

      if (modeRef.current === 'room') {
        let idx = 0;
        for (const p of roomPlayersRef.current.values()) {
          idx += 1;
          if (p.memberId === myMemberId) continue;
          drawGhostRacer(p.x - camX, p.y, p.displayName, idx);
        }
      } else {
        for (const cpu of state.cpus) {
          drawGhostRacer(cpu.worldX - camX, cpu.y, cpu.name, cpu.colorIndex);
        }
      }

      // Falling wrapped gifts
      const boxPalettes = [
        ['#C82333', '#F2CC6B'],
        ['#157F4D', '#FFFFFF'],
        ['#D97706', '#EF4444'],
      ];
      for (const g of state.gifts) {
        const gx = Math.round(g.x - camX);
        const [boxCol, ribCol] = boxPalettes[g.colorIndex % boxPalettes.length];
        ctx.save();
        if (g.ghost) ctx.globalAlpha = 0.55;
        ctx.fillStyle = '#0E0F11';
        ctx.fillRect(gx - 1, Math.round(g.y) - 1, 10, 10);
        ctx.fillStyle = boxCol;
        ctx.fillRect(gx, Math.round(g.y), 8, 8);
        ctx.fillStyle = ribCol;
        ctx.fillRect(gx + 3, Math.round(g.y), 2, 8);
        ctx.fillRect(gx, Math.round(g.y) + 3, 8, 2);
        ctx.restore();
      }

      // Active Player Santa Sleigh + Rudolph
      const playerSx = cameraScreenX;
      const blinkHide = state.invulnTimer > 0 && Math.floor(state.invulnTimer * 12) % 2 === 1;
      if (!blinkHide) {
        // Gold harness line
        ctx.strokeStyle = 'rgba(242, 204, 107, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(playerSx + 29, Math.round(state.playerY + 13));
        ctx.lineTo(playerSx + 40, Math.round(state.playerY + 13));
        ctx.stroke();

        drawSprite(ctx, RUSH_SLEIGH_SPRITE, playerSx, state.playerY, 2);
        drawSprite(ctx, RUSH_REINDEER_SPRITE, playerSx + 36, state.playerY + 5, 2);
      }

      // Sparks & floating score popups
      for (const sp of state.sparks) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - sp.life / sp.maxLife);
        ctx.fillStyle = sp.color;
        ctx.fillRect(Math.round(sp.x - camX), Math.round(sp.y), sp.size, sp.size);
        ctx.restore();
      }
      ctx.font = 'bold 10px monospace';
      for (const pp of state.popups) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, pp.life * 1.4);
        ctx.fillStyle = pp.color;
        ctx.fillText(pp.text, Math.round(pp.x - camX), Math.round(pp.y));
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      ro.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [broadcastWireEvent, myMemberId, myName, syncRosterState]);

  const leaderboard = useMemo(() => {
    if (mode === 'room') {
      return [...roomRoster]
        .sort((a, b) => b.score - a.score || b.delivered - a.delivered)
        .map((r) => ({
          memberId: r.memberId,
          displayName: r.memberId === myMemberId ? `${r.displayName} (You)` : r.displayName,
          score: r.score,
          delivered: r.delivered,
        }));
    }
    return soloResults;
  }, [mode, myMemberId, roomRoster, soloResults]);

  const startRoomMatch = () => {
    const seed = Math.floor(Math.random() * 899999) + 100000;
    broadcastWireEvent('START', { seed });
    beginCountdownAndRun(seed, 'room');
  };

  const canStartRoom =
    roomRoster.length === 0 ||
    currentMember?.role === 'HOST' ||
    roomRoster[0]?.memberId === myMemberId;

  return (
    <div
      ref={canvasBoxRef}
      onContextMenu={(e) => {
        if (phase === 'playing') {
          e.preventDefault();
          doDropGift();
        }
      }}
      onClick={() => {
        if (phase === 'playing') {
          doFlap();
        }
      }}
      className="relative w-full h-full select-none overflow-hidden bg-[#0D0E10]"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Top HUD during countdown / active flight */}
      {(phase === 'playing' || phase === 'countdown') && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-x-3 top-2.5 flex items-center justify-between gap-2 pointer-events-none font-mono text-[10px]"
        >
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#141619]/85 border border-rim/80 text-cream">
            <span className="text-amber font-semibold tabular-nums">{hudScore}</span>
            {hudStreak > 1 && <span className="text-pineGlow">×{Math.min(hudStreak + 1, 5)}</span>}
          </div>

          <div className="px-2.5 py-1 rounded-lg bg-[#141619]/85 border border-rim/80 text-cream tabular-nums">
            0:{String(hudTimeLeft).padStart(2, '0')}
          </div>

          <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#141619]/85 border border-rim/80">
            <span className="text-pineGlow font-semibold">{hudRankLabel}</span>
            <span className="text-berry tracking-tight">{'♥'.repeat(hudHearts)}</span>
          </div>
        </div>
      )}

      {/* Bottom Interactive Control Pills during flight */}
      {phase === 'playing' && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-x-3 bottom-2.5 flex items-center justify-between gap-2"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              doFlap();
            }}
            className="px-3 py-1 rounded-lg bg-[#1A1D22]/90 hover:bg-[#23272F] border border-rim font-mono text-[10px] text-cream active:scale-95 transition-transform"
          >
            ↑ FLY <span className="text-muted hidden sm:inline">[SPACE]</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              doDropGift();
            }}
            className="px-3.5 py-1 rounded-lg bg-berry/90 hover:bg-berry border border-berry/70 font-mono text-[10px] font-semibold text-white shadow-sm active:scale-95 transition-transform"
          >
            DROP GIFT <span className="text-white/75 hidden sm:inline">[↓]</span>
          </button>
        </div>
      )}

      {/* TITLE OVERLAY */}
      {phase === 'title' && (
        <div className="absolute inset-0 flex flex-col items-center justify-between p-5 bg-gradient-to-b from-[#0E0F11]/60 via-[#0E0F11]/72 to-[#0E0F11]/90">
          <div className="w-full flex items-center justify-between font-mono text-[10px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full led-amber" />
              CH-03 // SANTA RUSH
            </span>
            <span className="px-2 py-0.5 rounded bg-[#1A1D22] border border-rim text-amber">
              BEST {bestScore}
            </span>
          </div>

          <div className="text-center max-w-[330px]">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-pineGlow">
              {RACE_DURATION_SEC}s Rooftop Run
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-cream">
              SANTA RUSH
            </h2>
            <p className="mt-2 text-xs text-muted leading-relaxed">
              Fly over frosty pines and clouds, and drop wrapped gifts down lit chimneys before
              sunrise.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => beginCountdownAndRun(Math.floor(Date.now() % 999999), 'solo')}
                className="hw-key-berry py-2.5 px-3 rounded-xl text-xs font-semibold text-white"
              >
                Solo Run
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('room');
                  setPhase('lobby');
                }}
                className="hw-key-pine py-2.5 px-3 rounded-xl text-xs font-semibold text-white"
              >
                Room Race (2–4P)
              </button>
            </div>

            <div className="mt-3 flex items-center justify-center">
              <button
                type="button"
                onClick={() => setGhostPacers((g) => !g)}
                className="px-2.5 py-1 rounded-lg bg-[#181B20] border border-rim font-mono text-[10px] text-muted hover:text-cream transition-colors"
              >
                Solo Ghost Pacers:{' '}
                <span className={ghostPacers ? 'text-pineGlow font-semibold' : 'text-muted'}>
                  {ghostPacers ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          </div>

          <div className="w-full flex items-center justify-between font-mono text-[10px] text-muted border-t border-rim/60 pt-2.5">
            <span>FLY: SPACE / ↑ / CLICK</span>
            <span>DROP: ↓ / RIGHT-CLICK</span>
          </div>
        </div>
      )}

      {/* MULTIPLAYER ROOM LOBBY */}
      {phase === 'lobby' && (
        <div className="absolute inset-0 flex flex-col justify-between p-4 sm:p-5 bg-[#0E0F11]/92">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="font-mono text-[10px] text-pineGlow uppercase tracking-wider">
                Room Lobby · {roomRoster.length}/{MAX_ROOM_PLAYERS} Ready
              </span>
              <h3 className="font-display text-lg font-bold text-cream mt-0.5">
                {group.name} Race
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setMode('solo');
                setPhase('title');
              }}
              className="px-2.5 py-1 rounded-lg bg-[#1B1D22] border border-rim font-mono text-[10px] text-muted hover:text-cream"
            >
              Back
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 my-2">
            {Array.from({ length: MAX_ROOM_PLAYERS }, (_, idx) => {
              const p = roomRoster[idx];
              const pal = PLAYER_SLEIGH_COLORS[idx % PLAYER_SLEIGH_COLORS.length];
              return (
                <div
                  key={p?.memberId ?? `empty-${idx}`}
                  className={`rounded-xl px-3 py-2.5 border flex items-center justify-between gap-2 ${
                    p ? 'bg-[#171A1F] border-rim' : 'bg-[#111317] border-rim/40 border-dashed'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: p ? pal.primary : '#334155' }}
                    />
                    <span className="text-xs font-medium text-cream truncate">
                      {p ? (p.memberId === myMemberId ? `${p.displayName} (You)` : p.displayName) : 'Open Slot'}
                    </span>
                  </div>
                  <span className="font-mono text-[9px] text-muted shrink-0">
                    {p ? 'READY' : 'WAIT'}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="space-y-2">
            <p className="text-[11px] text-muted">
              {awsSyncedRoom
                ? 'Live AWS room sync active — open Play on friends’ devices to join.'
                : isDemoMode
                  ? 'Sandbox preview — open a second localhost tab to test live 2–4P sync, or start solo.'
                  : 'Waiting for group sync — you can still run a Solo dash or retry after deploy.'}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!canStartRoom}
                onClick={startRoomMatch}
                className="hw-key-berry py-2 px-3 rounded-xl text-xs font-semibold text-white disabled:opacity-45"
              >
                {canStartRoom ? 'Start Race' : 'Waiting for Host…'}
              </button>
              <button
                type="button"
                onClick={() => beginCountdownAndRun(Math.floor(Date.now() % 999999), 'solo')}
                className="px-3 py-2 rounded-xl bg-[#1B1D22] border border-rim text-xs font-medium text-cream hover:border-muted/60"
              >
                Play Solo Instead
              </button>
            </div>
          </div>
        </div>
      )}

      {/* COUNTDOWN & PAUSE OVERLAYS */}
      {phase === 'countdown' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0E0F11]/65 pointer-events-none">
          <p className="font-mono text-[10px] uppercase tracking-widest text-pineGlow">
            Get Ready
          </p>
          <p className="mt-1 font-display text-5xl font-bold text-amber drop-shadow">
            {countdownNum}
          </p>
        </div>
      )}

      {phase === 'playing' && paused && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0E0F11]/80 backdrop-blur-[2px]"
        >
          <p className="font-mono text-xs tracking-widest text-amber">PAUSED</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onTogglePause}
              className="hw-key-berry px-4 py-1.5 rounded-xl text-xs font-semibold text-white"
            >
              Resume
            </button>
            <button
              type="button"
              onClick={() => setPhase('title')}
              className="px-3 py-1.5 rounded-xl bg-[#1B1D22] border border-rim text-xs text-muted hover:text-cream"
            >
              Quit
            </button>
          </div>
        </div>
      )}

      {/* FINISH PODIUM */}
      {phase === 'finished' && (
        <div className="absolute inset-0 flex flex-col justify-between p-4 sm:p-5 bg-[#0E0F11]/92">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="font-mono text-[10px] text-amber uppercase tracking-wider">
                {isNewBest ? 'New Personal Best!' : 'Run Complete'}
              </span>
              <h3 className="font-display text-xl font-bold text-cream mt-0.5">
                Score: {hudScore}
              </h3>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[#181B20] border border-rim font-mono text-[11px] text-pineGlow">
              BEST {bestScore}
            </span>
          </div>

          <div className="space-y-1.5 my-2">
            {leaderboard.slice(0, 4).map((row, idx) => (
              <div
                key={row.memberId}
                className={`px-3 py-2 rounded-xl border flex items-center justify-between text-xs ${
                  row.memberId === myMemberId
                    ? 'bg-berry/15 border-berry/50 text-cream font-semibold'
                    : 'bg-[#171A1F] border-rim text-muted'
                }`}
              >
                <span className="truncate">
                  #{idx + 1} · {row.displayName}
                </span>
                <span className="font-mono text-[11px] text-amber shrink-0">
                  {row.score} pts ({row.delivered} 🎁)
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {mode === 'room' ? (
              <button
                type="button"
                disabled={!canStartRoom}
                onClick={startRoomMatch}
                className="hw-key-berry py-2 px-3 rounded-xl text-xs font-semibold text-white disabled:opacity-45"
              >
                {canStartRoom ? 'Race Again' : 'Host Restarts'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => beginCountdownAndRun(Math.floor(Date.now() % 999999), 'solo')}
                className="hw-key-berry py-2 px-3 rounded-xl text-xs font-semibold text-white"
              >
                Play Again
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMode('solo');
                setPhase('title');
              }}
              className="px-3 py-2 rounded-xl bg-[#1B1D22] border border-rim text-xs font-medium text-cream hover:border-muted/60"
            >
              Menu
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
