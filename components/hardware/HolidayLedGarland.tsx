'use client';

import React from 'react';

interface HolidayLedGarlandProps {
  count?: number;
  animated?: boolean;
  className?: string;
}

const BULB_CLASSES = [
  'bg-[#E63946] shadow-[0_0_8px_rgba(230,57,70,0.85)]',
  'bg-[#F7D060] shadow-[0_0_8px_rgba(247,208,96,0.8)]',
  'bg-[#34D399] shadow-[0_0_8px_rgba(52,211,153,0.85)]',
  'bg-[#F8FAFC] shadow-[0_0_7px_rgba(248,250,252,0.75)]',
];

const TWINKLE_CLASSES = ['led-twinkle-1', 'led-twinkle-2', 'led-twinkle-3'];

/**
 * Hardware-styled fairy-light strip: tiny LED diodes mounted in chassis sockets along a wire.
 */
export function HolidayLedGarland({
  count = 10,
  animated = true,
  className = '',
}: HolidayLedGarlandProps) {
  return (
    <div
      className={`relative flex items-start justify-between px-2 select-none pointer-events-none ${className}`}
      aria-hidden="true"
    >
      <div className="absolute top-[2px] inset-x-1 h-px bg-gradient-to-r from-[#3B4046]/55 via-[#6E757E] to-[#3B4046]/55" />
      {Array.from({ length: count }, (_, idx) => {
        const dropOffset = idx % 2 === 1 ? 'mt-1' : 'mt-0.5';
        const colorCls = BULB_CLASSES[idx % BULB_CLASSES.length];
        const twinkleCls = animated ? TWINKLE_CLASSES[idx % TWINKLE_CLASSES.length] : 'opacity-45';
        return (
          <div key={idx} className={`relative z-10 flex flex-col items-center ${dropOffset}`}>
            <span className="w-1.5 h-1 rounded-t-sm bg-[#627077] border border-black/40" />
            <span className={`w-1.5 h-2 rounded-b-full ${colorCls} ${twinkleCls}`} />
          </div>
        );
      })}
    </div>
  );
}
