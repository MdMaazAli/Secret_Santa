'use client';

import React, { useState } from 'react';
import { LANDING_FAQS } from '@/lib/landing-preview-data';

export function LandingFaqSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section id="faq" className="scroll-mt-16 os-window rounded-2xl overflow-hidden">
      <div className="px-4 py-2.5 bg-[#151718] border-b border-rim flex items-center justify-between">
        <span className="font-mono text-xs text-cream">faq.md</span>
        <span className="font-mono text-[10px] text-muted">PUBLIC INFO</span>
      </div>

      <div className="p-4 sm:p-5 space-y-2.5">
        {LANDING_FAQS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div
              key={item.question}
              className="rounded-xl border border-rim bg-panel overflow-hidden"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left"
              >
                <span className="font-display text-sm font-semibold text-cream">
                  {item.question}
                </span>
                <span className="font-mono text-xs text-warmFrame shrink-0">
                  {isOpen ? '−' : '+'}
                </span>
              </button>
              {isOpen && (
                <div className="px-4 pb-3.5 text-xs text-muted leading-relaxed border-t border-rim/60 pt-2.5">
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
