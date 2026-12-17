'use client';

import React, { useMemo, useState } from 'react';
import { useAmbient } from '../layout/AmbientCanvases';
import { PixelAvatar } from '../hardware/PixelAvatar';
import { WishlistTab } from '../tabs/WishlistTab';
import { QaTab } from '../tabs/QaTab';
import { AwsArchitectureTab } from '../tabs/AwsArchitectureTab';
import type {
  ExclusionView,
  GroupView,
  MemberView,
  QaMessageView,
  QaPerspective,
  TabId,
  WishlistItemView,
} from '@/lib/types';

interface RightFilesWindowProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  group: GroupView;
  members: MemberView[];
  exclusions: ExclusionView[];
  currentMember: MemberView | null;
  myWishlist: WishlistItemView[];
  qaMessages: QaMessageView[];
  qaUnreadCount: number;
  busyAction: string | null;
  onOpenAddWishlist: () => void;
  onDeleteWishlist: (id: string) => Promise<void>;
  onAddExclusion: (payload: {
    fromMemberId: string;
    toMemberId: string;
    isDirected: boolean;
    reason: string;
  }) => Promise<void>;
  onDeleteExclusion: (id: string) => Promise<void>;
  onRepairDropout: (droppedMemberId: string, force?: boolean) => Promise<void>;
  onSendQa: (perspective: QaPerspective, body: string) => Promise<void>;
  onMarkThreadRead: (perspective: QaPerspective) => Promise<void>;
}

const FOLDERS: { id: TabId; label: string }[] = [
  { id: 'lobby', label: 'friends' },
  { id: 'wishlist', label: 'wishlist' },
  { id: 'match', label: 'rules' },
  { id: 'qa', label: 'chat' },
  { id: 'aws', label: 'cloud' },
];

export function RightFilesWindow({
  activeTab,
  onSelectTab,
  group,
  members,
  exclusions,
  currentMember,
  myWishlist,
  qaMessages,
  qaUnreadCount,
  busyAction,
  onOpenAddWishlist,
  onDeleteWishlist,
  onAddExclusion,
  onDeleteExclusion,
  onRepairDropout,
  onSendQa,
  onMarkThreadRead,
}: RightFilesWindowProps) {
  const { showToast } = useAmbient();
  const isHost = currentMember?.role === 'HOST';

  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [shippedOverrideMember, setShippedOverrideMember] = useState<MemberView | null>(null);
  const [exFrom, setExFrom] = useState('');
  const [exTo, setExTo] = useState('');
  const [exDirected, setExDirected] = useState(false);
  const [exReason, setExReason] = useState('Couple');

  const activeMembers = useMemo(() => members.filter((m) => m.isActive), [members]);
  const selectedMember = useMemo(
    () => members.find((m) => m.id === selectedMemberId) ?? null,
    [members, selectedMemberId]
  );

  const memberName = (id: string) => members.find((m) => m.id === id)?.displayName ?? 'Friend';

  const handleDropoutClick = async (member: MemberView) => {
    try {
      await onRepairDropout(member.id, false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('DROPOUT_GIFT_ALREADY_SHIPPED')) {
        setShippedOverrideMember(member);
      }
    }
  };

  const handleAddExclusion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exFrom || !exTo) {
      showToast('Pick two friends first.', 'error');
      return;
    }
    if (exFrom === exTo) {
      showToast("Someone can't block themselves.", 'error');
      return;
    }
    const duplicate = exclusions.some(
      (x) =>
        (x.fromMemberId === exFrom && x.toMemberId === exTo && x.isDirected === exDirected) ||
        (!exDirected && !x.isDirected && x.fromMemberId === exTo && x.toMemberId === exFrom)
    );
    if (duplicate) {
      showToast('That rule is already in the list.', 'error');
      return;
    }
    await onAddExclusion({
      fromMemberId: exFrom,
      toMemberId: exTo,
      isDirected: exDirected,
      reason: exReason.trim() || 'No-pair rule',
    });
    setExFrom('');
    setExTo('');
  };

  return (
    <section className="os-window rounded-2xl overflow-hidden flex flex-col lg:h-full lg:max-h-full min-h-0">
      {/* Pcmanfm-style Window Titlebar */}
      <div className="shrink-0 px-4 py-2.5 bg-[#151718] border-b border-rim flex items-center justify-between">
        <div className="flex items-center gap-2 font-mono text-xs text-cream">
          <svg className="w-3.5 h-3.5 text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
          </svg>
          <span>Group Files</span>
        </div>
        <div className="flex items-center gap-2 text-muted text-[11px] font-mono select-none">
          <span>—</span>
          <span>□</span>
          <span>×</span>
        </div>
      </div>

      {/* Breadcrumb Folder Bar */}
      <div className="shrink-0 px-3.5 py-2 bg-[#1A1D1E] border-b border-rim flex flex-wrap items-center gap-1.5 font-mono text-xs">
        <span className="text-muted px-1">/</span>
        <span className="text-muted truncate max-w-[110px]">{group.inviteCode}</span>
        <span className="text-muted">/</span>
        {FOLDERS.map((folder) => {
          const active = activeTab === folder.id;
          return (
            <button
              key={folder.id}
              type="button"
              onClick={() => onSelectTab(folder.id)}
              className={`relative px-2.5 py-1 rounded-lg transition-colors ${
                active
                  ? 'bg-panel border border-rim text-cream font-semibold'
                  : 'text-muted hover:text-cream'
              }`}
            >
              {folder.label}
              {folder.id === 'qa' && qaUnreadCount > 0 && (
                <span className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full led-berry align-middle" />
              )}
            </button>
          );
        })}
      </div>

      {/* Folder Body (inner scroll only) */}
      <div className="flex-1 min-h-0 overflow-y-auto cozy-scroll p-4 sm:p-5 flex flex-col justify-between gap-4">
        {activeTab === 'lobby' && (
          <>
            {/* 3x3 / 3x2 Square Folder Tile Grid (matching reference file manager) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {members.map((m) => {
                const isSelected = selectedMemberId === m.id;
                const isMe = m.userId === currentMember?.userId;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMemberId(isSelected ? null : m.id)}
                    className={`group rounded-xl p-2 border text-center transition-all flex flex-col items-center gap-2 ${
                      !m.isActive
                        ? 'border-rim/40 bg-screen/40 opacity-55'
                        : isSelected
                          ? 'border-warmFrame bg-panel shadow-md'
                          : 'border-rim/70 bg-[#1B1E20] hover:border-muted/50'
                    }`}
                  >
                    <div className="relative w-full aspect-[4/3] rounded-lg bg-screen border border-rim/60 flex items-center justify-center overflow-hidden">
                      <PixelAvatar seed={m.displayName} size={64} dimmed={!m.isActive} />
                      <span
                        className={`absolute top-2 right-2 w-2 h-2 rounded-full ${
                          !m.isActive
                            ? 'led-berry'
                            : group.status === 'DRAWN'
                              ? 'led-green'
                              : 'led-amber'
                        }`}
                      />
                      {m.role === 'HOST' && (
                        <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/65 font-mono text-[9px] text-amber">
                          HOST
                        </span>
                      )}
                    </div>

                    <div className="w-full min-w-0">
                      <p className="font-display text-xs sm:text-sm font-semibold text-cream truncate">
                        {m.displayName}
                        {isMe ? ' (You)' : ''}
                      </p>
                      <p className="text-[11px] text-muted truncate">
                        {m.city} · {m.wishlistCount} {m.wishlistCount === 1 ? 'item' : 'items'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Friend Action Bar */}
            {selectedMember && (
              <div className="rounded-xl border border-rim bg-panel px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold text-cream">{selectedMember.displayName}</span>
                  <span className="text-muted">· {selectedMember.city}</span>
                  {selectedMember.householdTag && (
                    <span className="px-2 py-0.5 rounded bg-screen font-mono text-[10px] text-muted">
                      {selectedMember.householdTag}
                    </span>
                  )}
                </div>

                {isHost &&
                group.status === 'DRAWN' &&
                selectedMember.isActive &&
                activeMembers.length > 2 ? (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => handleDropoutClick(selectedMember)}
                    className="px-3 py-1 rounded-lg hw-key text-berry font-mono text-[11px] font-semibold"
                  >
                    {busyAction === `repair:${selectedMember.id}`
                      ? 'Fixing…'
                      : 'Mark Dropped Out'}
                  </button>
                ) : (
                  <span className="font-mono text-[10px] text-muted">
                    {!selectedMember.isActive
                      ? 'Dropped out'
                      : group.status === 'DRAWN'
                        ? 'Matched (hidden)'
                        : 'Ready'}
                  </span>
                )}
              </div>
            )}

            {shippedOverrideMember && (
              <div className="rounded-xl border border-berry/70 bg-[#251515] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-cream">
                  Someone already shipped a gift for{' '}
                  <strong>{shippedOverrideMember.displayName}</strong>. Remove anyway?
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShippedOverrideMember(null)}
                    className="px-2.5 py-1 rounded hw-key text-cream font-mono text-[10px]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const target = shippedOverrideMember;
                      setShippedOverrideMember(null);
                      await onRepairDropout(target.id, true);
                    }}
                    className="px-2.5 py-1 rounded hw-key-berry text-white font-mono text-[10px]"
                  >
                    Remove Anyway
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'wishlist' && (
          <WishlistTab
            items={myWishlist}
            budgetInr={group.budgetInr}
            onOpenAddModal={onOpenAddWishlist}
            onDeleteItem={onDeleteWishlist}
          />
        )}

        {activeTab === 'match' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-cream">Off-Limits Rules</h2>
              <p className="text-xs text-muted">
                Friends with the same house tag or listed below won&apos;t draw each other.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {exclusions.length === 0 ? (
                <p className="text-xs text-muted">No rules added yet.</p>
              ) : (
                exclusions.map((ex) => (
                  <span
                    key={ex.id}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-panel border border-rim text-xs text-cream"
                  >
                    <span>
                      {memberName(ex.fromMemberId)} {ex.isDirected ? '→✗→' : '×'}{' '}
                      {memberName(ex.toMemberId)}
                    </span>
                    {ex.reason && <span className="text-muted text-[11px]">({ex.reason})</span>}
                    {isHost && group.status === 'OPEN' && (
                      <button
                        type="button"
                        onClick={() => onDeleteExclusion(ex.id)}
                        className="text-muted hover:text-berry font-bold"
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))
              )}
            </div>

            {isHost && group.status === 'OPEN' ? (
              <form
                onSubmit={handleAddExclusion}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 border-t border-rim"
              >
                <select
                  value={exFrom}
                  onChange={(e) => setExFrom(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-screen border border-rim text-xs text-cream"
                >
                  <option value="">Person A…</option>
                  {activeMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.displayName}
                    </option>
                  ))}
                </select>

                <select
                  value={exTo}
                  onChange={(e) => setExTo(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-screen border border-rim text-xs text-cream"
                >
                  <option value="">Person B…</option>
                  {activeMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.displayName}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  value={exReason}
                  onChange={(e) => setExReason(e.target.value)}
                  placeholder="Reason (e.g. Couple)"
                  className="px-3 py-2 rounded-xl bg-screen border border-rim text-xs text-cream"
                />

                <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-panel border border-rim text-xs text-cream cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exDirected}
                    onChange={(e) => setExDirected(e.target.checked)}
                    className="accent-berry"
                  />
                  <span>Last year (1-way block)</span>
                </label>

                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="sm:col-span-2 py-2 rounded-xl hw-key-pine text-xs font-mono font-semibold text-white"
                >
                  + ADD OFF-LIMITS RULE
                </button>
              </form>
            ) : (
              <p className="text-xs text-muted pt-2 border-t border-rim">
                {group.status === 'DRAWN'
                  ? 'Rules are locked while names are drawn (Reset round in the left window to edit).'
                  : 'Only the group host can edit rules.'}
              </p>
            )}
          </div>
        )}

        {activeTab === 'qa' && (
          <QaTab
            groupStatus={group.status}
            messages={qaMessages}
            sending={busyAction === 'sendQa'}
            onSendMessage={onSendQa}
            onMarkThreadRead={onMarkThreadRead}
          />
        )}

        {activeTab === 'aws' && <AwsArchitectureTab />}
      </div>
    </section>
  );
}
