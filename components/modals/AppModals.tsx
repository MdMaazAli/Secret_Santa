'use client';

import React, { useState } from 'react';
import { useAmbient } from '../layout/AmbientCanvases';
import type { GroupView, MemberSecretView, MemberView } from '@/lib/types';

function ModalBackdrop({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-md cozy-window rounded-2xl overflow-hidden animate-slide-up"
      >
        <div className="px-4 py-2.5 bg-[#1D221E] border-b border-warmFrame/40 flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-warmFrame">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-muted hover:text-cream text-lg leading-none px-1"
          >
            ×
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function WishlistModal({
  open,
  budgetInr,
  onClose,
  onSubmit,
}: {
  open: boolean;
  budgetInr: number;
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    priceInr: number;
    note: string;
    url: string;
  }) => Promise<void>;
}) {
  const { showToast } = useAmbient();
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');
  const [url, setUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPrice = Number.parseInt(price, 10);
    if (!title.trim() || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      showToast('Enter an item name and price.', 'error');
      return;
    }
    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        priceInr: parsedPrice,
        note: note.trim(),
        url: url.trim(),
      });
      setTitle('');
      setPrice('');
      setNote('');
      setUrl('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalBackdrop open={open} onClose={onClose} title="Add Gift Idea">
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div>
          <label className="block text-muted mb-1 font-mono">ITEM NAME</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Ceramic Pour-Over Set"
            className="w-full px-3 py-2 rounded-xl bg-screen border border-rim text-cream text-sm"
          />
        </div>
        <div>
          <label className="block text-muted mb-1 font-mono">
            PRICE (INR) · CAP ₹{budgetInr.toLocaleString('en-IN')}
          </label>
          <input
            type="number"
            required
            min={1}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="850"
            className="w-full px-3 py-2 rounded-xl bg-screen border border-rim text-cream text-sm"
          />
        </div>
        <div>
          <label className="block text-muted mb-1 font-mono">NOTE (OPTIONAL)</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Size, color, or preference"
            className="w-full px-3 py-2 rounded-xl bg-screen border border-rim text-cream text-sm"
          />
        </div>
        <div>
          <label className="block text-muted mb-1 font-mono">LINK (OPTIONAL)</label>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-3 py-2 rounded-xl bg-screen border border-rim text-cream text-sm"
          />
        </div>
        <div className="pt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl hw-key text-muted font-mono"
          >
            CANCEL
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl hw-key-berry text-white font-mono font-bold"
          >
            {saving ? 'SAVING…' : 'SAVE'}
          </button>
        </div>
      </form>
    </ModalBackdrop>
  );
}

export function InviteModal({
  open,
  group,
  onClose,
}: {
  open: boolean;
  group: GroupView;
  onClose: () => void;
}) {
  const { showToast } = useAmbient();

  const copyInvite = async () => {
    const shareText = `Join "${group.name}" Secret Santa! Budget: ₹${group.budgetInr}. Invite code: ${group.inviteCode}`;
    try {
      await navigator.clipboard.writeText(shareText);
      showToast(`Copied invite for ${group.inviteCode}`, 'success');
    } catch {
      showToast(`Code: ${group.inviteCode}`);
    }
  };

  return (
    <ModalBackdrop open={open} onClose={onClose} title="Invite Friends">
      <div className="space-y-4 text-xs">
        <p className="text-muted leading-relaxed">
          Send this code to your friends. Everyone signs in, adds their own city &amp; address,
          and writes their wishlist privately.
        </p>

        <div className="rounded-xl bg-screen border border-rim p-4 text-center space-y-1">
          <p className="font-mono text-[10px] text-muted">INVITE CODE</p>
          <p className="font-mono text-xl font-bold text-pineGlow tracking-wider">
            {group.inviteCode}
          </p>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={copyInvite}
            className="px-4 py-2 rounded-xl hw-key-pine text-white font-mono font-semibold"
          >
            COPY MESSAGE
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl hw-key text-cream font-mono"
          >
            DONE
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
}

function SettingsModalForm({
  member,
  secret,
  onClose,
  onSave,
}: {
  member: MemberView | null;
  secret: MemberSecretView | null;
  onClose: () => void;
  onSave: (payload: {
    displayName: string;
    city: string;
    householdTag: string;
    pinCode: string;
    fullAddress: string;
  }) => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState(member?.displayName ?? '');
  const [city, setCity] = useState(member?.city ?? '');
  const [householdTag, setHouseholdTag] = useState(member?.householdTag ?? '');
  const [pinCode, setPinCode] = useState(secret?.pinCode ?? '');
  const [fullAddress, setFullAddress] = useState(secret?.fullAddress ?? '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        displayName: displayName.trim(),
        city: city.trim(),
        householdTag: householdTag.trim(),
        pinCode: pinCode.trim(),
        fullAddress: fullAddress.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 text-xs">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-mono text-muted mb-1">NAME</label>
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-screen border border-rim text-cream text-sm"
          />
        </div>
        <div>
          <label className="block font-mono text-muted mb-1">CITY</label>
          <input
            type="text"
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-screen border border-rim text-cream text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block font-mono text-muted mb-1">HOUSEHOLD TAG (OPTIONAL)</label>
        <input
          type="text"
          value={householdTag}
          onChange={(e) => setHouseholdTag(e.target.value)}
          placeholder="Same tag = never matched together"
          className="w-full px-3 py-2 rounded-xl bg-screen border border-rim text-cream text-sm"
        />
      </div>

      <div>
        <label className="block font-mono text-muted mb-1">PIN CODE</label>
        <input
          type="text"
          value={pinCode}
          onChange={(e) => setPinCode(e.target.value)}
          placeholder="560038"
          className="w-full px-3 py-2 rounded-xl bg-screen border border-rim text-cream text-sm"
        />
      </div>

      <div>
        <label className="block font-mono text-muted mb-1">
          SHIPPING ADDRESS (ONLY YOUR SANTA SEES THIS)
        </label>
        <textarea
          rows={2}
          value={fullAddress}
          onChange={(e) => setFullAddress(e.target.value)}
          className="w-full px-3 py-2 rounded-xl bg-screen border border-rim text-cream text-sm"
        />
      </div>

      <div className="pt-2 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl hw-key text-muted font-mono"
        >
          CANCEL
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 rounded-xl hw-key-berry text-white font-mono font-bold"
        >
          {saving ? 'SAVING…' : 'SAVE'}
        </button>
      </div>
    </form>
  );
}

export function SettingsModal({
  open,
  member,
  secret,
  onClose,
  onSave,
}: {
  open: boolean;
  member: MemberView | null;
  secret: MemberSecretView | null;
  onClose: () => void;
  onSave: (payload: {
    displayName: string;
    city: string;
    householdTag: string;
    pinCode: string;
    fullAddress: string;
  }) => Promise<void>;
}) {
  return (
    <ModalBackdrop open={open} onClose={onClose} title="Profile & Shipping Info">
      {open && (
        <SettingsModalForm
          key={`${member?.id ?? 'none'}-${member?.displayName ?? ''}-${secret?.pinCode ?? ''}`}
          member={member}
          secret={secret}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </ModalBackdrop>
  );
}

export function ResetOrSignOutModal({
  open,
  isDemoMode,
  onClose,
  onConfirm,
}: {
  open: boolean;
  isDemoMode: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);

  return (
    <ModalBackdrop
      open={open}
      onClose={onClose}
      title={isDemoMode ? 'Reset Sandbox?' : 'Sign Out?'}
    >
      <div className="space-y-4 text-xs">
        <p className="text-muted leading-relaxed">
          {isDemoMode
            ? 'Reset the 6-friend sandbox back to the open lobby?'
            : 'Sign out of your account on this browser?'}
        </p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl hw-key text-cream font-mono"
          >
            CANCEL
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
                onClose();
              } finally {
                setBusy(false);
              }
            }}
            className="px-4 py-2 rounded-xl hw-key-berry text-white font-mono font-bold"
          >
            {busy ? '…' : isDemoMode ? 'RESET' : 'SIGN OUT'}
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
}
