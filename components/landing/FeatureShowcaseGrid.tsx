'use client';

import React from 'react';
import { LANDING_FEATURES } from '@/lib/landing-preview-data';

const LED_CLASS = {
  green: 'led-green',
  amber: 'led-amber',
  berry: 'led-berry',
} as const;

export function FeatureShowcaseGrid() {
  return (
    <section id="features" className="scroll-mt-16 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <span className="font-mono text-[11px] text-pineGlow">SYSTEM CAPABILITIES</span>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-cream">
            Built for Real Friend Groups Across Cities
          </h2>
        </div>
        <span className="font-mono text-[11px] text-muted">6 core modules</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {LANDING_FEATURES.map((card) => (
          <article
            key={card.title}
            className="os-window rounded-2xl p-5 flex flex-col justify-between gap-3"
          >
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-panel border border-rim font-mono text-[10px] text-cream">
                <span className={`w-1.5 h-1.5 rounded-full ${LED_CLASS[card.led]}`} />
                {card.tag}
              </span>
              <h3 className="font-display text-base font-semibold text-cream">{card.title}</h3>
              <p className="text-xs text-muted leading-relaxed">{card.description}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
