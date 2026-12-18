'use client';

import React from 'react';
import type { LandingSectionId } from './LandingHeader';

interface LandingDockProps {
  activeSection: LandingSectionId;
  onJumpTo: (id: LandingSectionId) => void;
}

const DOCK_ITEMS: { id: LandingSectionId; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'features', label: 'Features' },
  { id: 'cloud', label: 'Cloud' },
  { id: 'entry-portal', label: 'Enter' },
];

function LandingDockIcon({ id }: { id: LandingSectionId }) {
  switch (id) {
    case 'overview':
    case 'preview':
      return (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case 'features':
      return (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2Z" />
        </svg>
      );
    case 'cloud':
      return (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
        </svg>
      );
    case 'faq':
      return (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <circle cx="12" cy="12" r="10" />
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
          <path d="M12 17h.01" />
        </svg>
      );
    case 'entry-portal':
      return (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
          <polyline points="10 17 15 12 10 7" />
          <line x1="15" y1="12" x2="3" y2="12" />
        </svg>
      );
  }
}

export function LandingDock({ activeSection, onJumpTo }: LandingDockProps) {
  return (
    <div className="fixed bottom-3 inset-x-0 z-40 flex justify-center px-3 pointer-events-none">
      <nav
        aria-label="Landing Dock"
        className="os-dock pointer-events-auto rounded-2xl px-2 py-1.5 flex items-center gap-1.5"
      >
        {DOCK_ITEMS.map((item) => {
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onJumpTo(item.id)}
              className={`px-3 py-1.5 rounded-xl flex items-center gap-2 text-xs font-medium transition-all ${
                active
                  ? 'hw-key-berry text-white'
                  : item.id === 'entry-portal'
                    ? 'text-warmFrame hover:bg-panel/80'
                    : 'text-muted hover:text-cream hover:bg-panel/80'
              }`}
            >
              <LandingDockIcon id={item.id} />
              <span className="hidden sm:inline">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
