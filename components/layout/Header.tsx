'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useAmbient } from './AmbientCanvases';
import { PixelAvatar } from '../hardware/PixelAvatar';
import type { GroupView, MemberView, TabId } from '@/lib/types';

export interface UserGroupSummary {
  groupId: string;
  groupName: string;
  role: string;
}

interface HeaderProps {
  group: GroupView | null;
  currentMember: MemberView | null;
  currentEmail?: string;
  isDemoMode: boolean;
  hasAmplifyOutputs?: boolean;
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  demoMembers?: MemberView[];
  onSwitchDemoUser?: (userId: string) => void;
  liveGroups?: UserGroupSummary[];
  onSwitchLiveGroup?: (groupId: string) => void;
  onOpenJoinOrCreate?: (mode: 'create' | 'join') => void;
  onOpenSettings: () => void;
  onOpenInvite: () => void;
  onRequestSignOutOrReset: () => void;
}

const WORKSPACES: { id: TabId; label: string }[] = [
  { id: 'lobby', label: 'Friends' },
  { id: 'wishlist', label: 'Wishlist' },
  { id: 'match', label: 'Rules' },
  { id: 'qa', label: 'Chat' },
  { id: 'aws', label: 'AWS Cloud' },
];

export function Header({
  group,
  currentMember,
  currentEmail,
  isDemoMode,
  hasAmplifyOutputs = false,
  activeTab,
  onSelectTab,
  demoMembers = [],
  onSwitchDemoUser,
  liveGroups = [],
  onSwitchLiveGroup,
  onOpenJoinOrCreate,
  onOpenSettings,
  onOpenInvite,
  onRequestSignOutOrReset,
}: HeaderProps) {
  const { snowEnabled, toggleSnow, showToast } = useAmbient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [clock, setClock] = useState('17:15');
  const menuRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const copyCode = async () => {
    if (!group) return;
    try {
      await navigator.clipboard.writeText(group.inviteCode);
      showToast(`Copied invite code: ${group.inviteCode}`, 'success');
    } catch {
      showToast(`Invite code: ${group.inviteCode}`);
    }
  };

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-5 pt-2.5">
      <div className="max-w-[1380px] mx-auto h-10 px-3 rounded-xl hw-metal-bar border border-rim backdrop-blur-md shadow-sm flex items-center justify-between gap-3">
        {/* Left: Waybar-style icon + workspace pills */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onSelectTab('lobby')}
            className="w-6 h-6 rounded-lg bg-panel border border-rim flex items-center justify-center text-berry shrink-0"
            title="Home"
          >
            <span className="w-2 h-2 rounded-full led-berry" />
          </button>

          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-screen border border-rim/70">
            {WORKSPACES.map((ws) => (
              <button
                key={ws.id}
                type="button"
                onClick={() => onSelectTab(ws.id)}
                title={ws.label}
                aria-label={ws.label}
                className={`h-1.5 rounded-full transition-all ${
                  activeTab === ws.id
                    ? 'w-5 bg-berry'
                    : 'w-1.5 bg-muted/45 hover:bg-muted'
                }`}
              />
            ))}
          </div>

          <span className="font-display text-xs font-semibold text-cream truncate">
            {group?.name ?? 'Secret Santa'}
          </span>

          <button
            type="button"
            onClick={() => onSelectTab('aws')}
            title="Inspect AWS Amplify Gen 2, Cognito, AppSync, DynamoDB & Lambda architecture"
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-panel hover:border-pine/50 border border-rim font-mono text-[10px] text-cream transition-colors"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${isDemoMode ? 'led-amber' : 'led-green'}`}
            />
            <span>{isDemoMode ? 'SANDBOX' : 'AWS LIVE'}</span>
            <span className="text-muted">· Amplify · Cognito · AppSync · Lambda</span>
          </button>
        </div>

        {/* Right: Quick status pills + clock + user */}
        <div className="flex items-center gap-2">
          {group && (
            <>
              <button
                type="button"
                onClick={copyCode}
                onDoubleClick={onOpenInvite}
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-screen hover:border-muted/60 border border-rim font-mono text-[11px] text-cream"
                title="Click to copy invite code"
              >
                <span className="text-muted">INVITE</span>
                <span className="text-pineGlow">{group.inviteCode}</span>
              </button>
              <span className="hidden sm:inline-flex items-center px-2 py-1 rounded-lg bg-screen border border-rim font-mono text-[11px] text-amber">
                ₹{group.budgetInr.toLocaleString('en-IN')}
              </span>
            </>
          )}

          <button
            type="button"
            onClick={toggleSnow}
            title={snowEnabled ? 'Snow: On' : 'Snow: Off'}
            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border font-mono text-[10px] transition-colors ${
              snowEnabled
                ? 'bg-screen border-pine/40 text-cream'
                : 'bg-screen border-rim/60 text-muted'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                snowEnabled ? 'led-green led-twinkle-2' : 'bg-muted/40'
              }`}
            />
            ❄ {snowEnabled ? 'ON' : 'OFF'}
          </button>

          <span className="hidden sm:inline font-mono text-xs text-berry font-semibold px-1.5">
            {clock}
          </span>

          {/* User Switcher / Profile */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-lg border border-rim bg-panel hover:border-muted/60 transition-colors"
            >
              <PixelAvatar seed={currentMember?.displayName ?? currentEmail ?? 'santa'} size={20} />
              <span className="text-xs font-medium text-cream max-w-[95px] truncate">
                {currentMember?.displayName ?? 'Account'}
              </span>
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl os-window z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-rim">
                  <p className="text-xs font-semibold text-cream truncate">
                    {currentMember?.displayName ?? 'Guest'}
                  </p>
                  <p className="text-[11px] font-mono text-muted truncate">
                    {currentEmail ? `${currentEmail} · ` : ''}
                    {currentMember?.role ?? 'MEMBER'}
                  </p>
                </div>

                {isDemoMode && demoMembers.length > 0 && onSwitchDemoUser && (
                  <div className="px-3 py-2 border-b border-rim bg-screen/70">
                    <p className="px-1 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-muted">
                      Switch Friend View
                    </p>
                    <div className="space-y-1 max-h-44 overflow-y-auto cozy-scroll pr-1">
                      {demoMembers.map((m) => (
                        <button
                          key={m.userId}
                          type="button"
                          onClick={() => {
                            onSwitchDemoUser(m.userId);
                            setMenuOpen(false);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors ${
                            m.userId === currentMember?.userId
                              ? 'bg-berry/20 text-berry font-semibold border border-berry/40'
                              : 'text-cream hover:bg-panel'
                          }`}
                        >
                          <span className="truncate">
                            {m.displayName} ({m.city})
                          </span>
                          <span className="text-[10px] font-mono opacity-75 ml-1">{m.role}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {!isDemoMode && liveGroups.length > 1 && onSwitchLiveGroup && (
                  <div className="px-3 py-2 border-b border-rim bg-screen/70">
                    <p className="px-1 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-muted">
                      Your Groups
                    </p>
                    <div className="space-y-1 max-h-36 overflow-y-auto cozy-scroll pr-1">
                      {liveGroups.map((lg) => (
                        <button
                          key={lg.groupId}
                          type="button"
                          onClick={() => {
                            onSwitchLiveGroup(lg.groupId);
                            setMenuOpen(false);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors ${
                            lg.groupId === group?.id
                              ? 'bg-berry/20 text-berry font-semibold border border-berry/40'
                              : 'text-cream hover:bg-panel'
                          }`}
                        >
                          <span className="truncate">{lg.groupName}</span>
                          <span className="text-[10px] font-mono opacity-75 ml-1">{lg.role}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="p-1.5 space-y-0.5 text-xs">
                  {(!isDemoMode || hasAmplifyOutputs) && onOpenJoinOrCreate && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenJoinOrCreate('join');
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-panel text-pineGlow font-medium"
                    >
                      Join / Create Group
                    </button>
                  )}
                  {currentMember && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenSettings();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-panel text-cream"
                    >
                      Profile &amp; Shipping Address
                    </button>
                  )}
                  {group && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenInvite();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-panel text-cream"
                    >
                      Invite Friends
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onRequestSignOutOrReset();
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-berry/15 text-berry font-medium"
                  >
                    {isDemoMode ? 'Reset Sandbox' : 'Sign Out'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
