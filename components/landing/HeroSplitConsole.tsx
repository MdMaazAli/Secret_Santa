'use client';

import React from 'react';
import { PreviewFileTabs } from './PreviewFileTabs';

interface HeroSplitConsoleProps {
  onFocusAuth: (tab: 'signin' | 'signup') => void;
  /* onEnterSandbox?: () => void; // Commented out: Try Sandbox lives in lower entry_portal */
}

export function HeroSplitConsole({ onFocusAuth }: HeroSplitConsoleProps) {
  return (
    <section
      id="overview"
      className="grid grid-cols-1 lg:grid-cols-[0.92fr_1.08fr] gap-5 xl:gap-7 items-stretch"
    >
      {/* Left Cozy Console Window */}
      <div className="os-window rounded-2xl overflow-hidden flex flex-col">
        <div className="shrink-0 px-3 py-2 bg-[#141617] border-b border-rim flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-berry text-[#161213] font-medium text-[11px]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#161213]/70" />
            welcome.santa
          </span>
          <div className="flex items-center gap-2 text-muted text-[11px] font-mono select-none">
            <span>—</span>
            <span>□</span>
            <span>×</span>
          </div>
        </div>

        <div className="p-3 flex-1 flex flex-col">
          <div className="cozy-player-frame rounded-xl p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-pine/15 border border-pine/40 font-mono text-[10px] text-pineGlow">
                  <span className="w-1.5 h-1.5 rounded-full led-green" />
                  NO LOGIN REQUIRED TO EXPLORE
                </span>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-cream leading-tight">
                  Secret Santa, Sorted for Friends Across Cities
                </h1>
                <p className="text-xs sm:text-sm text-muted leading-relaxed">
                  A cozy dark gift-exchange console built for remote friend groups. Preview the
                  workspace on the right or jump straight in below.
                </p>
              </div>

              {/* Cozy Pixel Tree Emblem (matching LeftCozyWindow) */}
              <svg
                width="56"
                height="56"
                viewBox="0 0 16 16"
                shapeRendering="crispEdges"
                className="shrink-0 rounded-xl border border-rim bg-[#1B221E]"
                aria-hidden="true"
              >
                <rect width="16" height="16" fill="#1B221E" />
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

            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => onFocusAuth('signup')}
                  className="px-4 py-2.5 rounded-xl hw-key-berry text-white font-display text-xs sm:text-sm font-bold"
                >
                  SIGN IN / SIGN UP
                </button>
                {/* Removed upper-left Try Sandbox button; kept in lower entry_portal.santa:
                <button
                  type="button"
                  onClick={onEnterSandbox}
                  className="px-4 py-2.5 rounded-xl hw-key-pine text-white font-mono text-xs font-semibold"
                >
                  OPEN LOCAL SANDBOX
                </button>
                */}
              </div>

              {/* Previous trust strip commented out to avoid repeating FeatureShowcaseGrid items:
              <div className="pt-2 border-t border-rim/70 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full led-green" />
                  Zero-Peek Host Lock
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full led-amber" />
                  Auto Dropout Repair
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full led-berry" />
                  Stay on /
                </span>
              </div>
              */}
            </div>
          </div>
        </div>
      </div>

      {/* Right Interactive Preview Window */}
      <PreviewFileTabs />
    </section>
  );
}
