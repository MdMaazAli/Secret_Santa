'use client';

import React, { useEffect, useState } from 'react';
import { useAmbient } from '../layout/AmbientCanvases';

export type LandingSectionId = 'overview' | 'preview' | 'features' | 'cloud' | 'faq' | 'entry-portal';

interface LandingHeaderProps {
  activeSection: LandingSectionId;
  onJumpTo: (id: LandingSectionId) => void;
  onFocusAuth: (tab: 'signin' | 'signup') => void;
  onEnterSandbox: () => void;
}

const NAV_PILLS: { id: LandingSectionId; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'entry-portal', label: 'Enter' },
  { id: 'features', label: 'Features' },
  { id: 'cloud', label: 'Cloud' },
];

export function LandingHeader({
  activeSection,
  onJumpTo,
  onFocusAuth,
  onEnterSandbox,
}: LandingHeaderProps) {
  const { snowEnabled, toggleSnow } = useAmbient();
  const [clock, setClock] = useState('17:15');

  useEffect(() => {
    const updateClock = () => {
      setClock(
        new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 30_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-5 pt-2.5">
      <div className="max-w-[1380px] mx-auto h-11 px-3 rounded-xl bg-[#161819]/90 border border-rim/80 backdrop-blur-md flex items-center justify-between gap-3">
        {/* Left: Waybar-style LED + section pills + public preview badge */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onJumpTo('overview')}
            className="w-6 h-6 rounded-lg bg-panel border border-rim flex items-center justify-center text-berry shrink-0"
            title="Scroll to top"
            aria-label="Scroll to top"
          >
            <span className="w-2 h-2 rounded-full led-berry" />
          </button>

          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-screen border border-rim/70">
            {NAV_PILLS.map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => onJumpTo(pill.id)}
                title={pill.label}
                aria-label={pill.label}
                className={`h-1.5 rounded-full transition-all ${
                  activeSection === pill.id
                    ? 'w-5 bg-berry'
                    : 'w-1.5 bg-muted/45 hover:bg-muted'
                }`}
              />
            ))}
          </div>

          <span className="font-display text-xs font-semibold text-cream truncate">
            Secret Santa
          </span>

          <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-panel border border-rim font-mono text-[10px] text-amber">
            <span className="w-1.5 h-1.5 rounded-full led-amber" />
            PUBLIC PREVIEW
          </span>
        </div>

        {/* Right: Snow toggle + clock + in-page Sandbox / Sign In CTAs (no path change) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleSnow}
            title={snowEnabled ? 'Snow: On' : 'Snow: Off'}
            className={`hidden sm:inline-flex px-2 py-1 rounded-lg border font-mono text-[10px] transition-colors ${
              snowEnabled
                ? 'bg-panel border-rim text-pineGlow'
                : 'bg-screen border-rim/60 text-muted'
            }`}
          >
            {snowEnabled ? 'SNOW ON' : 'SNOW OFF'}
          </button>

          <span className="hidden lg:inline-flex px-2 py-1 rounded-lg bg-screen border border-rim font-mono text-[11px] text-muted">
            {clock}
          </span>

          <button
            type="button"
            onClick={onEnterSandbox}
            className="px-2.5 py-1 rounded-lg hw-key font-mono text-[11px] text-cream font-semibold"
          >
            SANDBOX
          </button>

          <button
            type="button"
            onClick={() => onFocusAuth('signin')}
            className="px-3 py-1 rounded-lg hw-key-berry font-mono text-[11px] text-white font-bold"
          >
            SIGN IN / UP
          </button>
        </div>
      </div>
    </header>
  );
}
