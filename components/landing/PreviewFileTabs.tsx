'use client';

import React, { useState } from 'react';
import {
  PREVIEW_FRIENDS,
  PREVIEW_MATCH,
  PREVIEW_QA_MESSAGES,
} from '@/lib/landing-preview-data';
import { PixelAvatar } from '../hardware/PixelAvatar';
import { useAmbient } from '../layout/AmbientCanvases';

type PreviewTab = 'match' | 'friends' | 'chat';

const PREVIEW_FOLDERS: { id: PreviewTab; label: string }[] = [
  { id: 'match', label: 'match_demo' },
  { id: 'friends', label: 'friends_grid' },
  { id: 'chat', label: 'secret_chat' },
];

const STATUS_STEPS = [
  { label: 'Not Yet', pct: 25 },
  { label: 'Ordered', pct: 50 },
  { label: 'Shipped', pct: 75 },
  { label: 'Arrived', pct: 100 },
];

export function PreviewFileTabs() {
  const { fireConfetti, showToast } = useAmbient();
  const [activeTab, setActiveTab] = useState<PreviewTab>('match');
  const [sealBroken, setSealBroken] = useState(false);
  const [sealing, setSealing] = useState(false);
  const [stepIdx, setStepIdx] = useState(1);

  const handleBreakSeal = () => {
    if (sealing) return;
    setSealing(true);
    fireConfetti();
    setTimeout(() => {
      setSealBroken(true);
      setSealing(false);
      showToast('Preview seal opened! Sample match revealed.', 'success');
    }, 320);
  };

  const currentStep = STATUS_STEPS[stepIdx] ?? STATUS_STEPS[0];

  return (
    <section
      id="preview"
      className="os-window rounded-2xl overflow-hidden flex flex-col min-h-[420px] max-h-[540px]"
    >
      {/* Pcmanfm-style Window Titlebar */}
      <div className="shrink-0 px-4 py-2.5 bg-[#151718] border-b border-rim flex items-center justify-between">
        <div className="flex items-center gap-2 font-mono text-xs text-cream">
          <svg
            className="w-3.5 h-3.5 text-muted"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
          </svg>
          <span>preview_desk.app</span>
          <span className="px-1.5 py-0.5 rounded bg-amber/10 border border-amber/30 text-[10px] text-amber">
            SAMPLE PREVIEW
          </span>
        </div>
        <div className="flex items-center gap-2 text-muted text-[11px] font-mono select-none">
          <span>—</span>
          <span>□</span>
          <span>×</span>
        </div>
      </div>

      {/* Breadcrumb Folder Bar */}
      <div className="shrink-0 px-3.5 py-2 bg-[#1A1D1E] border-b border-rim flex flex-wrap items-center gap-1.5 font-mono text-xs">
        <span className="text-muted px-1">/</span>
        <span className="text-muted">public</span>
        <span className="text-muted">/</span>
        {PREVIEW_FOLDERS.map((folder) => {
          const active = activeTab === folder.id;
          return (
            <button
              key={folder.id}
              type="button"
              onClick={() => setActiveTab(folder.id)}
              className={`px-2.5 py-1 rounded-lg transition-colors ${
                active
                  ? 'bg-panel border border-rim text-cream font-semibold'
                  : 'text-muted hover:text-cream'
              }`}
            >
              {folder.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable Inner Preview Area */}
      <div className="flex-1 min-h-0 overflow-y-auto cozy-scroll p-4 sm:p-5">
        {activeTab === 'match' && (
          <div className="space-y-4">
            {!sealBroken ? (
              <div className="rounded-xl border border-warmFrame/40 bg-[#171B18] p-5 text-center space-y-4">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-berry/15 border border-berry/40 font-mono text-[10px] text-berry">
                  <span className="w-1.5 h-1.5 rounded-full led-berry" />
                  SEALED SAMPLE ENVELOPE
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-bold text-cream">
                    Try Breaking the Wax Seal
                  </h3>
                  <p className="text-xs text-muted max-w-sm mx-auto">
                    Interactive preview using sample fixture data. Real group matches stay locked
                    behind Amazon Cognito &amp; DynamoDB owner claims.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleBreakSeal}
                  className={`px-5 py-2.5 rounded-xl hw-key-berry text-white font-display text-xs font-bold ${
                    sealing ? 'seal-breaking' : ''
                  }`}
                >
                  BREAK SEAL (PREVIEW)
                </button>
              </div>
            ) : (
              <div className="space-y-3 animate-slide-up">
                <div className="rounded-xl border border-rim bg-panel p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <PixelAvatar seed={PREVIEW_MATCH.recipientSeed} size={46} />
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] text-pineGlow">SAMPLE MATCH REVEALED</p>
                      <h3 className="font-display text-base font-bold text-cream truncate">
                        {PREVIEW_MATCH.recipientName}
                      </h3>
                      <p className="text-xs text-muted truncate">{PREVIEW_MATCH.maskedAddress}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSealBroken(false)}
                    className="px-2.5 py-1 rounded-lg hw-key font-mono text-[10px] text-muted hover:text-cream shrink-0"
                  >
                    RE-SEAL
                  </button>
                </div>

                {/* Gift Tracker Preview */}
                <div className="rounded-xl border border-rim bg-screen p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-muted">GIFT TRACKER</span>
                    <span className="text-amber">{currentStep.label}</span>
                  </div>
                  <div className="h-2 rounded-full bg-panel overflow-hidden">
                    <div
                      className="h-full bg-pine transition-all duration-300"
                      style={{ width: `${currentStep.pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-muted">
                      Budget cap: ₹{PREVIEW_MATCH.budgetInr.toLocaleString('en-IN')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setStepIdx((i) => (i + 1) % STATUS_STEPS.length)}
                      className="px-2.5 py-1 rounded-lg hw-key-pine text-white font-mono text-[10px] font-semibold"
                    >
                      NEXT STEP →
                    </button>
                  </div>
                </div>

                {/* Sample Wishlist */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PREVIEW_MATCH.wishlist.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-rim bg-panel p-3 space-y-1"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-display text-xs font-semibold text-cream">
                          {item.title}
                        </span>
                        <span className="font-mono text-xs text-warmFrame shrink-0">
                          ₹{item.priceInr}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted leading-snug">{item.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'friends' && (
          <div className="space-y-3">
            <p className="text-xs text-muted">
              Sample lobby view — only city, role, and wishlist count are shared with friends.
              Addresses stay hidden.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {PREVIEW_FRIENDS.map((friend) => (
                <div
                  key={friend.id}
                  className="rounded-xl border border-rim bg-panel p-3 flex flex-col items-center text-center gap-2"
                >
                  <PixelAvatar seed={friend.userId} size={42} />
                  <div className="min-w-0 w-full">
                    <div className="flex items-center justify-center gap-1">
                      <span className="font-display text-xs font-semibold text-cream truncate">
                        {friend.displayName}
                      </span>
                      {friend.role === 'HOST' && (
                        <span className="px-1 py-0.2 rounded bg-amber/15 border border-amber/40 font-mono text-[9px] text-amber">
                          HOST
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted truncate">{friend.city}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-screen border border-rim font-mono text-[10px] text-pineGlow">
                    {friend.wishlistCount} ideas
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'chat' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(['TO_RECIPIENT', 'FROM_SANTA'] as const).map((perspective) => {
              const thread = PREVIEW_QA_MESSAGES.filter((m) => m.perspective === perspective);
              const heading = perspective === 'TO_RECIPIENT' ? 'Ask Your Match' : 'From Your Santa';
              const sub =
                perspective === 'TO_RECIPIENT'
                  ? 'Sent anonymously as "Your Santa"'
                  : 'Your Santa checks preferences safely';

              return (
                <div
                  key={perspective}
                  className="rounded-xl border border-rim bg-[#141816] p-3 space-y-2.5"
                >
                  <div className="pb-2 border-b border-rim">
                    <h4 className="font-display text-xs font-semibold text-cream">{heading}</h4>
                    <p className="text-[11px] text-muted">{sub}</p>
                  </div>
                  <div className="space-y-2">
                    {thread.map((msg) => {
                      const mine = msg.senderRole === 'ME';
                      return (
                        <div
                          key={msg.id}
                          className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[88%] px-2.5 py-1.5 rounded-xl text-[11px] border ${
                              mine
                                ? 'bg-berry/15 border-berry/40 text-cream'
                                : 'bg-panel border-rim text-cream'
                            }`}
                          >
                            {msg.body}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
