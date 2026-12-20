'use client';

import React from 'react';
import type { TabId } from '@/lib/types';

interface DockProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  qaUnreadCount: number;
}

const DOCK_ITEMS: { id: TabId; label: string }[] = [
  { id: 'lobby', label: 'Friends' },
  { id: 'wishlist', label: 'Wishlist' },
  { id: 'match', label: 'Rules' },
  { id: 'qa', label: 'Chat' },
  { id: 'aws', label: 'AWS Cloud' },
];

function DockIcon({ id }: { id: TabId }) {
  switch (id) {
    case 'lobby':
      return (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case 'wishlist':
      return (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
        </svg>
      );
    case 'match':
      return (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case 'qa':
      return (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    case 'aws':
      return (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
        </svg>
      );
  }
}

export function FloatingDock({ activeTab, onSelectTab, qaUnreadCount }: DockProps) {
  return (
    <div className="fixed bottom-3 inset-x-0 z-40 flex justify-center px-3 pointer-events-none">
      <nav
        aria-label="Desktop Dock"
        className="os-dock pointer-events-auto rounded-2xl px-2 py-1.5 flex items-center gap-1.5"
      >
        {DOCK_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative px-3 py-1.5 rounded-xl flex items-center gap-2 text-xs font-medium transition-all ${
                active
                  ? 'hw-key-berry text-white'
                  : 'text-muted hover:text-cream hover:bg-panel/80'
              }`}
            >
              <DockIcon id={item.id} />
              <span className="hidden sm:inline">{item.label}</span>
              {item.id === 'qa' && qaUnreadCount > 0 && (
                <span className="w-2 h-2 rounded-full led-berry" />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
