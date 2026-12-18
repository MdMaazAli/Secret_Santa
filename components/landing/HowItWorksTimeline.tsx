'use client';

import React from 'react';
import { HOW_IT_WORKS_STEPS } from '@/lib/landing-preview-data';

interface HowItWorksTimelineProps {
  onFocusAuth: (tab: 'signin' | 'signup') => void;
}

export function HowItWorksTimeline({ onFocusAuth }: HowItWorksTimelineProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <span className="font-mono text-[11px] text-amber">WORKFLOW</span>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-cream">
            How Your Exchange Runs
          </h2>
        </div>
        <button
          type="button"
          onClick={() => onFocusAuth('signup')}
          className="px-3 py-1.5 rounded-xl hw-key font-mono text-[11px] text-pineGlow font-semibold"
        >
          HAVE AN INVITE CODE? JOIN ON / →
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {HOW_IT_WORKS_STEPS.map((step) => (
          <div
            key={step.num}
            className="rounded-2xl border border-rim bg-panel p-4 space-y-2"
          >
            <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-lg bg-screen border border-rim font-mono text-xs font-bold text-warmFrame">
              {step.num}
            </span>
            <h3 className="font-display text-sm font-semibold text-cream">{step.title}</h3>
            <p className="text-xs text-muted leading-relaxed">{step.detail}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
