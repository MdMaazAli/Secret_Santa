'use client';

import React, { useState } from 'react';
import { useAmbient } from '../layout/AmbientCanvases';
import { PixelAvatar } from '../hardware/PixelAvatar';
import { HolidayScreensaver, type ScreensaverTheme } from './HolidayScreensaver';
import { SantaRushGame, type RushPhase } from './SantaRushGame';
import { ICEBREAKER_PROMPTS } from '@/lib/game-prompts';
import type {
  GiftStatus,
  GroupPulseView,
  GroupView,
  MatchDetailsView,
  MemberView,
  RevealPairView,
} from '@/lib/types';

interface LeftCozyWindowProps {
  group: GroupView;
  activeCount: number;
  currentMember: MemberView | null;
  members?: MemberView[];
  isDemoMode?: boolean;
  match: MatchDetailsView | null;
  matchedMember?: MemberView | null;
  pulse?: GroupPulseView | null;
  revealPairs?: RevealPairView[];
  loadingMatch: boolean;
  busyAction: string | null;
  onRunDraw: () => Promise<void>;
  onCompleteExchange: () => Promise<void>;
  onResetDraw: () => Promise<void>;
  onUpdateBudget: (budgetInr: number) => Promise<void>;
  onOpenInvite: () => void;
  onOpenChat: () => void;
  onUpdateStatus: (payload: {
    assignmentId: string;
    giftStatus?: GiftStatus;
    markRevealed?: boolean;
    clearNotice?: boolean;
  }) => Promise<void>;
}

type LeftScreenTab = 'match' | 'screensaver' | 'game';

const SAVER_THEMES: ScreensaverTheme[] = ['gold', 'pine', 'berry'];

const STEPS: { id: GiftStatus; label: string; pct: number }[] = [
  { id: 'PENDING', label: 'Not Yet', pct: 25 },
  { id: 'ORDERED', label: 'Ordered', pct: 50 },
  { id: 'SHIPPED', label: 'Shipped', pct: 75 },
  { id: 'DELIVERED', label: 'Arrived', pct: 100 },
];

export function LeftCozyWindow({
  group,
  activeCount,
  currentMember,
  members = [],
  isDemoMode = false,
  match,
  matchedMember,
  pulse,
  revealPairs = [],
  loadingMatch,
  busyAction,
  onRunDraw,
  onCompleteExchange,
  onResetDraw,
  onUpdateBudget,
  onOpenInvite,
  onOpenChat,
  onUpdateStatus,
}: LeftCozyWindowProps) {
  const { fireConfetti, showToast } = useAmbient();
  const isHost = currentMember?.role === 'HOST';

  const [sealing, setSealing] = useState(false);
  const [showAddress, setShowAddress] = useState(false);
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(String(group.budgetInr));
  const [leftTab, setLeftTab] = useState<LeftScreenTab>('screensaver');
  const [screensaverPlaying, setScreensaverPlaying] = useState(true);
  const [rushPhase, setRushPhase] = useState<RushPhase>('title');
  const [rushPaused, setRushPaused] = useState(false);
  const [rushMuted, setRushMuted] = useState(false);
  const [rushPct, setRushPct] = useState(100);
  const [rushLabel, setRushLabel] = useState('PLAY');
  const [screensaverThemeIdx, setScreensaverThemeIdx] = useState(0);

  const screensaverTheme = SAVER_THEMES[screensaverThemeIdx] ?? 'gold';
  const cycleScreensaverTheme = () => {
    setScreensaverThemeIdx((idx) => (idx + 1) % SAVER_THEMES.length);
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(budgetDraft, 10);
    if (!Number.isFinite(parsed) || parsed < 50) {
      showToast('Budget must be at least ₹50.', 'error');
      return;
    }
    await onUpdateBudget(parsed);
    setEditingBudget(false);
  };

  const handleOpenMatch = async () => {
    if (!match || sealing) return;
    setSealing(true);
    fireConfetti();
    try {
      await onUpdateStatus({ assignmentId: match.assignmentId, markRevealed: true });
    } finally {
      setSealing(false);
    }
  };

  const activeIdx = match
    ? Math.max(
        0,
        STEPS.findIndex((s) => s.id === match.giftStatus)
      )
    : 0;
  const currentStep = STEPS[activeIdx] ?? STEPS[0];
  const barPct =
    group.status === 'OPEN'
      ? 0
      : group.status === 'COMPLETED'
        ? 100
        : !match?.revealedAt
          ? 10
          : currentStep.pct;

  const cycleNextStep = async () => {
    if (!match || !match.revealedAt) return;
    const next = STEPS[(activeIdx + 1) % STEPS.length];
    await onUpdateStatus({ assignmentId: match.assignmentId, giftStatus: next.id });
    showToast(`Gift status: ${next.label}`, 'success');
  };

  const STATUS_TEXT: Record<GiftStatus, string> = {
    PENDING: 'Not yet ordered',
    ORDERED: 'Ordered',
    SHIPPED: 'Shipped',
    DELIVERED: 'Arrived',
  };

  return (
    <section className="os-window rounded-2xl overflow-hidden flex flex-col lg:mt-2 lg:max-h-[calc(100%-0.5rem)] min-h-0">
      {/* Window Titlebar (mpv-style crimson pill + left screen mode tabs + window controls) */}
      <div className="shrink-0 px-3.5 py-2.5 hw-metal-bar border-b border-rim flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-berry text-white font-medium text-[11px] truncate shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-white/85" />
            {leftTab === 'screensaver'
              ? 'merry_xmas.scr'
              : leftTab === 'game'
                ? 'santa_rush.rom'
                : group.status === 'COMPLETED'
                  ? 'reveal_chain.santa'
                  : group.status === 'DRAWN'
                    ? 'your_match.santa'
                    : 'gift_lobby.santa'}
          </span>

          <div
            role="tablist"
            aria-label="Left Console Display Mode"
            className="inline-flex items-center rounded-lg bg-screen border border-rim p-0.5 gap-0.5 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={leftTab === 'screensaver'}
              onClick={() => setLeftTab('screensaver')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md font-mono text-[10px] transition-colors ${
                leftTab === 'screensaver'
                  ? 'bg-pine/15 text-pineGlow font-semibold border border-pine/45'
                  : 'text-muted hover:text-cream'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full led-green led-twinkle-1" />
              Xmas
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={leftTab === 'match'}
              onClick={() => setLeftTab('match')}
              className={`px-2.5 py-0.5 rounded-md font-mono text-[10px] transition-colors ${
                leftTab === 'match'
                  ? 'bg-panel text-cream font-semibold border border-rim'
                  : 'text-muted hover:text-cream'
              }`}
            >
              {group.status === 'COMPLETED'
                ? 'Reveal'
                : group.status === 'DRAWN'
                  ? 'Match'
                  : 'Lobby'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={leftTab === 'game'}
              onClick={() => setLeftTab('game')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md font-mono text-[10px] transition-colors ${
                leftTab === 'game'
                  ? 'bg-amber/15 text-amber font-semibold border border-amber/45'
                  : 'text-muted hover:text-cream'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full led-amber" />
              Play
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2 text-muted text-[11px] font-mono select-none shrink-0">
          <span className="hw-screw hidden sm:inline-block" />
          <span>—</span>
          <span>□</span>
          <span>×</span>
        </div>
      </div>

      {/* Recessed Dark OLED Display Screen inside Silver Hardware Frame */}
      <div className="p-3.5 sm:p-4 flex-1 min-h-0 flex flex-col">
        <div
          className={`cozy-player-frame oled-screen cozy-scroll rounded-xl h-[385px] sm:h-[415px] shrink min-h-0 flex flex-col ${
            leftTab === 'screensaver' || leftTab === 'game'
              ? 'p-0 overflow-hidden'
              : 'p-5 sm:p-6 overflow-y-auto justify-between gap-5'
          }`}
        >
          {leftTab === 'screensaver' ? (
            <HolidayScreensaver
              group={group}
              activeCount={activeCount}
              playing={screensaverPlaying}
              theme={screensaverTheme}
              onTogglePlaying={() => setScreensaverPlaying((p) => !p)}
              onCycleTheme={cycleScreensaverTheme}
            />
          ) : leftTab === 'game' ? (
            <SantaRushGame
              group={group}
              currentMember={currentMember}
              members={members}
              isDemoMode={isDemoMode}
              paused={rushPaused}
              sfxMuted={rushMuted}
              onPhaseChange={(nextPhase) => {
                setRushPhase(nextPhase);
                if (nextPhase !== 'playing') setRushPaused(false);
                if (nextPhase === 'title') {
                  setRushPct(100);
                  setRushLabel('PLAY');
                }
              }}
              onHudProgress={(pct, label) => {
                setRushPct(pct);
                setRushLabel(label);
              }}
              onTogglePause={() => setRushPaused((p) => !p)}
            />
          ) : group.status === 'OPEN' ? (
            <>
              <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber/15 border border-amber/40 font-mono text-[10px] text-amber">
                      <span className="w-1.5 h-1.5 rounded-full led-amber" />
                      WAITING TO DRAW
                    </span>
                    <h1 className="mt-2 font-display text-2xl font-bold text-cream leading-tight">
                      {group.name}
                    </h1>
                    <p className="mt-1 text-xs text-muted">
                      {activeCount} friends joined · Exchange on {group.exchangeDate}
                    </p>
                  </div>

                  {/* Cozy Pixel Tree Emblem */}
                  <svg
                    width="54"
                    height="54"
                    viewBox="0 0 16 16"
                    shapeRendering="crispEdges"
                    className="shrink-0 rounded-xl border border-rim bg-[#141619] shadow-inner"
                    aria-hidden="true"
                  >
                    <rect width="16" height="16" fill="#141619" />
                    <rect x="7" y="1" width="2" height="2" fill="#F2CC6B" />
                    <rect x="6" y="3" width="4" height="2" fill="#4ADE80" />
                    <rect x="4" y="5" width="8" height="2" fill="#34A867" />
                    <rect x="3" y="7" width="10" height="3" fill="#24844F" />
                    <rect x="5" y="6" width="1" height="1" fill="#E36B74" />
                    <rect x="10" y="8" width="1" height="1" fill="#F2CC6B" />
                    <rect x="7" y="10" width="2" height="3" fill="#8C6239" />
                    <rect x="3" y="13" width="3" height="2" fill="#E36B74" />
                    <rect x="10" y="13" width="3" height="2" fill="#F2CC6B" />
                  </svg>
              </div>

              {/* Budget & Quick Setup */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-screen/80 border border-rim p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] text-muted">BUDGET CAP</span>
                    {isHost && !editingBudget && (
                      <button
                        type="button"
                        onClick={() => {
                          setBudgetDraft(String(group.budgetInr));
                          setEditingBudget(true);
                        }}
                        className="font-mono text-[10px] text-amber hover:underline"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                  {editingBudget ? (
                    <form onSubmit={handleSaveBudget} className="mt-1 flex gap-1.5">
                      <input
                        type="number"
                        min={50}
                        value={budgetDraft}
                        onChange={(e) => setBudgetDraft(e.target.value)}
                        className="w-full px-2 py-0.5 rounded bg-panel border border-rim font-mono text-xs text-cream"
                      />
                      <button
                        type="submit"
                        className="px-2 py-0.5 rounded hw-key-pine font-mono text-[10px] text-white"
                      >
                        OK
                      </button>
                    </form>
                  ) : (
                    <p className="mt-1 font-mono text-lg font-bold text-cream">
                      ₹{group.budgetInr.toLocaleString('en-IN')}
                    </p>
                  )}
                </div>

                <div className="rounded-xl bg-screen/80 border border-rim p-3">
                  <span className="font-mono text-[10px] text-muted block">INVITE FRIENDS</span>
                  <button
                    type="button"
                    onClick={onOpenInvite}
                    className="mt-1 font-mono text-xs font-semibold text-pineGlow hover:underline truncate block"
                  >
                    {group.inviteCode} →
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {isHost ? (
                  <button
                    type="button"
                    disabled={busyAction !== null || activeCount < 2}
                    onClick={onRunDraw}
                    className="w-full py-2.5 rounded-xl hw-key-berry text-white font-display text-sm font-bold tracking-wide disabled:opacity-50"
                  >
                    {busyAction === 'runDraw' ? 'Drawing Names…' : 'Draw Names'}
                  </button>
                ) : (
                  <div className="rounded-xl bg-screen/70 border border-rim px-3 py-2.5 text-xs text-muted text-center">
                    Waiting for host to draw names. Add your wishlist on the right!
                  </div>
                )}
                <p className="text-[11px] text-muted text-center">
                  Only you will see who you drew. Not even the host can peek.
                </p>
                <p className="font-mono text-[9px] text-muted/80 text-center">
                  AWS Amplify Gen 2 · Cognito sub · AppSync · DynamoDB · santa-engine Lambda
                </p>
              </div>
            </>
          ) : group.status === 'COMPLETED' ? (
            <div className="flex-1 flex flex-col justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber/15 border border-amber/40 font-mono text-[10px] text-amber">
                  <span className="w-1.5 h-1.5 rounded-full led-amber" />
                  EXCHANGE COMPLETE
                </span>
                <h2 className="mt-2 font-display text-2xl font-bold text-cream">
                  Full Santa Reveal
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  The exchange is wrapped up! Here is who bought for whom:
                </p>
              </div>

              <div className="space-y-1.5 max-h-56 overflow-y-auto cozy-scroll pr-1">
                {revealPairs.length === 0 ? (
                  <p className="text-xs text-muted">Loading reveal chain…</p>
                ) : (
                  revealPairs.map((pair) => {
                    const isMyGive = pair.giverMemberId === currentMember?.id;
                    const isMySanta = pair.receiverMemberId === currentMember?.id;
                    return (
                      <div
                        key={`${pair.giverMemberId}-${pair.receiverMemberId}`}
                        className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                          isMySanta
                            ? 'bg-pine/15 border-pine/45'
                            : isMyGive
                              ? 'bg-berry/15 border-berry/45'
                              : 'bg-screen/80 border-rim'
                        }`}
                      >
                        <div className="min-w-0 truncate">
                          <span className="font-semibold text-cream">
                            {pair.giverName}
                            {isMyGive ? ' (You)' : ''}
                          </span>
                          <span className="mx-1.5 text-amber font-mono">→</span>
                          <span className="font-semibold text-cream">
                            {pair.receiverName}
                            {isMySanta ? ' (You)' : ''}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-muted shrink-0">
                          {isMySanta ? 'YOUR SANTA' : STATUS_TEXT[pair.giftStatus]}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              {isHost && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={onResetDraw}
                  className="w-full py-2 rounded-xl hw-key text-cream font-mono text-xs font-semibold"
                >
                  Start New Round
                </button>
              )}
            </div>
          ) : loadingMatch || !match ? (
            <div className="flex-1 flex items-center justify-center text-xs font-mono text-muted">
              {loadingMatch ? 'Loading your match…' : 'No match found for your account.'}
            </div>
          ) : !match.revealedAt ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-4">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-pine/15 border border-pine/40 font-mono text-[10px] text-pineGlow">
                <span className="w-1.5 h-1.5 rounded-full led-green" />
                SEALED FOR YOU ONLY
              </span>
              <div>
                <h2 className="font-display text-2xl font-bold text-cream">Names Are Drawn!</h2>
                <p className="mt-1 text-xs text-muted max-w-xs">
                  Make sure nobody is looking over your shoulder, then open your match.
                </p>
              </div>

              {match.reassignedNotice && (
                <div className="px-3 py-2 rounded-xl bg-amber/15 border border-amber/40 text-amber text-xs">
                  {match.reassignedNotice}
                </div>
              )}

              {pulse && (
                <div className="w-full max-w-xs rounded-xl bg-screen/80 border border-rim px-3 py-2 text-[11px] space-y-1">
                  <div className="font-mono text-[10px] text-muted">
                    GROUP PULSE · {pulse.orderedCount + pulse.shippedCount + pulse.deliveredCount}/
                    {pulse.totalCount} ORDERED · {pulse.shippedCount + pulse.deliveredCount} SHIPPED
                  </div>
                  {pulse.incomingGiftStatus && pulse.incomingGiftStatus !== 'PENDING' && (
                    <div className="text-pineGlow font-medium">
                      Your Santa marked your gift: {STATUS_TEXT[pulse.incomingGiftStatus]}!
                    </div>
                  )}
                </div>
              )}

              <button
                id="waxSealBtn"
                type="button"
                onClick={handleOpenMatch}
                disabled={sealing}
                className="px-7 py-3 rounded-2xl hw-key-berry text-white font-display text-sm font-bold tracking-wide transition-transform active:scale-95 disabled:opacity-60"
              >
                {sealing ? 'Opening…' : 'Open Match'}
              </button>
              <p className="font-mono text-[9px] text-muted/80">
                Row-locked in DynamoDB · Loaded via getMyMatchDetails Lambda
              </p>
            </div>
          ) : (
            <div id="revealedMatchCard" className="flex-1 flex flex-col justify-between gap-4">
              {match.reassignedNotice && (
                <div className="rounded-xl border border-amber/45 bg-amber/10 p-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="text-amber">{match.reassignedNotice}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateStatus({ assignmentId: match.assignmentId, clearNotice: true })
                    }
                    className="px-2 py-0.5 rounded hw-key font-mono text-[10px] text-cream shrink-0"
                  >
                    OK
                  </button>
                </div>
              )}

              {/* Matched Friend Header */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <PixelAvatar seed={match.displayName} size={52} />
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] text-muted">YOU ARE BUYING FOR</p>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-cream truncate">
                      {match.displayName}
                    </h2>
                    <p className="text-xs text-muted">
                      {match.city}
                      {match.pinCode ? ` · ${match.pinCode}` : ''}
                    </p>
                  </div>
                </div>
              </div>

              {/* Shipping Address Toggle */}
              <div className="rounded-xl bg-screen/80 border border-rim p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] text-muted">SHIPPING ADDRESS</p>
                  <p className="mt-0.5 font-mono text-xs text-cream truncate">
                    {showAddress
                      ? match.fullAddress ||
                        `${match.city}${match.pinCode ? ` - ${match.pinCode}` : ''}`
                      : match.maskedAddress}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddress((s) => !s)}
                  className="px-2.5 py-1 rounded-lg hw-key font-mono text-[10px] text-cream shrink-0"
                >
                  {showAddress ? 'Hide' : 'Show'}
                </button>
              </div>

              {/* Recipient's Private Wishlist */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] text-muted">THEIR WISHLIST</span>
                  <span className="font-mono text-[10px] text-amber">
                    Cap ₹{group.budgetInr.toLocaleString('en-IN')}
                  </span>
                </div>

                {match.wishlistItems.length === 0 ? (
                  <p className="text-xs text-muted bg-screen/60 rounded-xl p-3 border border-rim">
                    No items added yet—use Chat to ask what they want!
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-36 overflow-y-auto cozy-scroll pr-1">
                    {match.wishlistItems.map((item) => {
                      const over = item.priceInr > group.budgetInr;
                      return (
                        <div
                          key={item.id}
                          className="rounded-xl bg-screen/80 border border-rim px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-cream truncate">{item.title}</p>
                            {item.note && (
                              <p className="text-[11px] text-muted truncate">{item.note}</p>
                            )}
                          </div>
                          <span
                            className={`font-mono text-xs font-semibold shrink-0 ${
                              over ? 'text-berry' : 'text-pineGlow'
                            }`}
                          >
                            ₹{item.priceInr.toLocaleString('en-IN')}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Recipient's Icebreaker Clues */}
              {matchedMember?.icebreakers &&
                Object.keys(matchedMember.icebreakers).length > 0 && (
                  <div className="space-y-1.5">
                    <span className="font-mono text-[10px] text-muted block">THEIR VIBE CLUES</span>
                    <div className="flex flex-wrap gap-1.5">
                      {ICEBREAKER_PROMPTS.map((p) => {
                        const ans = matchedMember.icebreakers?.[p.id];
                        if (!ans) return null;
                        return (
                          <span
                            key={p.id}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-screen/80 border border-rim text-[11px]"
                          >
                            <span className="font-mono text-[10px] text-amber">{p.shortLabel}:</span>
                            <span className="text-cream">{ans}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

              {/* Clickable Gift Status Pills */}
              <div className="space-y-2">
                {pulse && (
                  <div className="rounded-xl bg-screen/70 border border-rim px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                    <span className="text-muted">
                      PULSE: {pulse.orderedCount + pulse.shippedCount + pulse.deliveredCount}/
                      {pulse.totalCount} ORDERED · {pulse.shippedCount + pulse.deliveredCount}{' '}
                      SHIPPED
                    </span>
                    {pulse.incomingGiftStatus && (
                      <span
                        className={
                          pulse.incomingGiftStatus === 'PENDING'
                            ? 'text-amber'
                            : 'text-pineGlow'
                        }
                      >
                        TO YOU: {STATUS_TEXT[pulse.incomingGiftStatus].toUpperCase()}
                      </span>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-4 gap-1.5">
                {STEPS.map((step) => {
                  const active = step.id === match.giftStatus;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={async () => {
                        await onUpdateStatus({
                          assignmentId: match.assignmentId,
                          giftStatus: step.id,
                        });
                        showToast(`Gift status: ${step.label}`, 'success');
                      }}
                      className={`py-1.5 rounded-lg font-mono text-[11px] font-semibold ${
                        active ? 'hw-key-pine text-white' : 'hw-key text-muted hover:text-cream'
                      }`}
                    >
                      {step.label}
                    </button>
                  );
                })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Media-Player Control Strip (mirroring reference mpv bottom bar) */}
      <div className="shrink-0 px-4 py-2.5 hw-metal-bar border-t border-rim flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <button
            type="button"
            onClick={
              leftTab === 'screensaver'
                ? () => setScreensaverPlaying((p) => !p)
                : leftTab === 'game'
                  ? () => setRushPaused((p) => !p)
                  : group.status === 'OPEN'
                    ? isHost
                      ? onRunDraw
                      : undefined
                    : group.status === 'COMPLETED'
                      ? undefined
                      : !match?.revealedAt
                        ? handleOpenMatch
                        : cycleNextStep
            }
            disabled={
              (leftTab === 'match' &&
                ((group.status === 'OPEN' && (!isHost || activeCount < 2)) ||
                  group.status === 'COMPLETED')) ||
              (leftTab === 'game' && rushPhase !== 'playing')
            }
            title={
              leftTab === 'screensaver'
                ? screensaverPlaying
                  ? 'Pause holiday display'
                  : 'Play holiday display'
                : leftTab === 'game'
                  ? rushPaused
                    ? 'Resume Santa Rush'
                    : 'Pause Santa Rush'
                  : group.status === 'OPEN'
                    ? 'Draw Names'
                    : !match?.revealedAt
                      ? 'Open Match'
                      : 'Advance gift status'
            }
            className="text-cream hover:text-pineGlow disabled:opacity-40 transition-colors"
          >
            {(leftTab === 'screensaver' && screensaverPlaying) ||
            (leftTab === 'game' && rushPhase === 'playing' && !rushPaused) ? (
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            ) : (
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </button>

          <div className="flex-1 max-w-[140px] h-1.5 rounded-full bg-panel overflow-hidden">
            {leftTab === 'screensaver' ? (
              <div
                className="h-full bg-gradient-to-r from-berry via-warmFrame to-pine rounded-full transition-all duration-300"
                style={{ width: screensaverPlaying ? '100%' : '40%' }}
              />
            ) : leftTab === 'game' ? (
              <div
                className="h-full bg-gradient-to-r from-berry via-warmFrame to-pine rounded-full transition-all duration-200"
                style={{ width: `${rushPct}%` }}
              />
            ) : (
              <div
                className="h-full bg-pine rounded-full transition-all duration-300"
                style={{ width: `${barPct}%` }}
              />
            )}
          </div>

          <span className="font-mono text-[11px] text-cream tabular-nums">
            {leftTab === 'screensaver'
              ? screensaverPlaying
                ? 'XMAS'
                : 'HOLD'
              : leftTab === 'game'
                ? rushLabel
                : `${barPct}%`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="hw-grille hidden sm:inline-block mr-1" aria-hidden="true" />
          {leftTab === 'screensaver' && (
            <button
              type="button"
              onClick={cycleScreensaverTheme}
              className="px-2 py-0.5 rounded bg-screen border border-rim font-mono text-[10px] text-pineGlow hover:border-pine/50"
            >
              THEME
            </button>
          )}
          {leftTab === 'game' && (
            <button
              type="button"
              onClick={() => setRushMuted((m) => !m)}
              className={`px-2 py-0.5 rounded bg-screen border font-mono text-[10px] transition-colors ${
                rushMuted
                  ? 'border-rim text-muted hover:text-cream'
                  : 'border-pine/45 text-pineGlow'
              }`}
            >
              {rushMuted ? 'MUTED' : 'SFX ON'}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenChat}
            className="px-2 py-0.5 rounded bg-panel border border-rim font-mono text-[10px] text-muted hover:text-cream"
          >
            CHAT
          </button>
          {leftTab === 'match' && isHost && group.status === 'DRAWN' && (
            <>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={async () => {
                  fireConfetti();
                  await onCompleteExchange();
                }}
                className="px-2 py-0.5 rounded bg-pine/15 border border-pine/45 font-mono text-[10px] text-pineGlow hover:bg-pine/25"
                title="Complete round and reveal all Santas"
              >
                REVEAL ALL
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={onResetDraw}
                className="px-2 py-0.5 rounded bg-panel border border-rim font-mono text-[10px] text-berry hover:border-berry/60"
              >
                RESET
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
