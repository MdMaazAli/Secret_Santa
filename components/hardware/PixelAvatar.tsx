'use client';

import React from 'react';

interface PixelAvatarProps {
  seed: string;
  size?: number;
  dimmed?: boolean;
}

const PALETTES = [
  { bg: '#2B3A32', accent: '#6EE7A0', trim: '#E9C46A' },
  { bg: '#3B282B', accent: '#F87171', trim: '#F5EFE6' },
  { bg: '#2A3442', accent: '#7DD3FC', trim: '#F0B44C' },
  { bg: '#373026', accent: '#F0B44C', trim: '#6EE7A0' },
  { bg: '#322B3E', accent: '#C4B5FD', trim: '#F5EFE6' },
  { bg: '#253835', accent: '#5EEAD4', trim: '#E05252' },
];

export function PixelAvatar({ seed, size = 44, dimmed = false }: PixelAvatarProps) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const pal = PALETTES[hash % PALETTES.length];
  const variant = hash % 3;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      className={`rounded-xl border border-rim shrink-0 ${dimmed ? 'opacity-45 grayscale' : ''}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect width="16" height="16" fill={pal.bg} />
      {variant === 0 && (
        <>
          {/* Cozy beanie character */}
          <rect x="5" y="2" width="6" height="2" fill={pal.accent} />
          <rect x="4" y="4" width="8" height="2" fill={pal.trim} />
          <rect x="4" y="6" width="8" height="5" fill="#F5EFE6" />
          <rect x="5" y="8" width="2" height="1" fill="#171A18" />
          <rect x="9" y="8" width="2" height="1" fill="#171A18" />
          <rect x="3" y="11" width="10" height="3" fill={pal.accent} />
        </>
      )}
      {variant === 1 && (
        <>
          {/* Gift box character */}
          <rect x="6" y="2" width="1" height="2" fill={pal.trim} />
          <rect x="9" y="2" width="1" height="2" fill={pal.trim} />
          <rect x="3" y="4" width="10" height="3" fill={pal.accent} />
          <rect x="4" y="7" width="8" height="7" fill={pal.accent} />
          <rect x="7" y="4" width="2" height="10" fill={pal.trim} />
          <rect x="4" y="9" width="8" height="2" fill={pal.trim} />
        </>
      )}
      {variant === 2 && (
        <>
          {/* Cozy pine/star badge */}
          <rect x="7" y="2" width="2" height="2" fill={pal.trim} />
          <rect x="6" y="4" width="4" height="2" fill={pal.accent} />
          <rect x="4" y="6" width="8" height="2" fill={pal.accent} />
          <rect x="3" y="8" width="10" height="3" fill={pal.accent} />
          <rect x="7" y="11" width="2" height="3" fill="#8C6239" />
        </>
      )}
    </svg>
  );
}
