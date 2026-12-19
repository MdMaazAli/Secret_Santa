'use client';

import React, { useState } from 'react';
import { getAmplifyErrorMessage } from '@/lib/amplify-client';
import { useAmbient } from './layout/AmbientCanvases';

interface OnboardingGateProps {
  defaultEmail: string;
  initialMode?: 'create' | 'join';
  onCancel?: () => void;
  onCreateGroup: (payload: {
    name: string;
    budgetInr: number;
    exchangeDate: string;
    displayName: string;
    city: string;
    email: string;
    pinCode: string;
    fullAddress: string;
    householdTag: string;
  }) => Promise<void>;
  onJoinGroup: (payload: {
    inviteCode: string;
    displayName: string;
    city: string;
    email: string;
    pinCode: string;
    fullAddress: string;
    householdTag: string;
  }) => Promise<void>;
}

export function OnboardingGate({
  defaultEmail,
  initialMode = 'create',
  onCancel,
  onCreateGroup,
  onJoinGroup,
}: OnboardingGateProps) {
  const { showToast } = useAmbient();
  const [mode, setMode] = useState<'create' | 'join'>(initialMode);
  const [groupName, setGroupName] = useState('Winter Gift Exchange');
  const [budgetInr, setBudgetInr] = useState('1000');
  const [exchangeDate, setExchangeDate] = useState('2026-12-24');
  const [inviteCode, setInviteCode] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [city, setCity] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [householdTag, setHouseholdTag] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim() || !city.trim()) {
      showToast('Name and city are required.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'create') {
        const parsedBudget = Number.parseInt(budgetInr, 10);
        if (!Number.isFinite(parsedBudget) || parsedBudget < 50) {
          showToast('Set a budget of at least ₹50.', 'error');
          return;
        }
        await onCreateGroup({
          name: groupName.trim() || 'Secret Santa Group',
          budgetInr: parsedBudget,
          exchangeDate,
          displayName: displayName.trim(),
          city: city.trim(),
          email: defaultEmail,
          pinCode: pinCode.trim(),
          fullAddress: fullAddress.trim(),
          householdTag: householdTag.trim(),
        });
      } else {
        if (!inviteCode.trim()) {
          showToast('Enter an invite code.', 'error');
          return;
        }
        await onJoinGroup({
          inviteCode: inviteCode.trim().toUpperCase(),
          displayName: displayName.trim(),
          city: city.trim(),
          email: defaultEmail,
          pinCode: pinCode.trim(),
          fullAddress: fullAddress.trim(),
          householdTag: householdTag.trim(),
        });
      }
    } catch (err) {
      showToast(getAmplifyErrorMessage(err, 'Unable to complete setup.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto cozy-scroll w-full">
      <div className="max-w-xl mx-auto py-8 px-4 w-full">
        <div className="cozy-window rounded-2xl overflow-hidden">
          <div className="px-4 py-2.5 bg-[#1D221E] border-b border-warmFrame/40 flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-semibold text-warmFrame">setup_group.app</span>
            <div className="flex items-center gap-3 min-w-0">
              <span className="font-mono text-[10px] text-muted truncate max-w-[180px]">
                {defaultEmail}
              </span>
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="font-mono text-[10px] text-cream hover:text-berry shrink-0"
                >
                  ← BACK
                </button>
              )}
            </div>
          </div>

        <div className="p-6 space-y-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-cream">
              Start or Join a Gift Exchange
            </h1>
            <p className="mt-1 text-xs text-muted">
              Create a room for your friends or paste an invite code to join theirs.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode('create')}
              className={`py-2 rounded-xl font-mono text-xs font-semibold ${
                mode === 'create' ? 'hw-key-berry text-white' : 'hw-key text-muted'
              }`}
            >
              CREATE GROUP
            </button>
            <button
              type="button"
              onClick={() => setMode('join')}
              className={`py-2 rounded-xl font-mono text-xs font-semibold ${
                mode === 'join' ? 'hw-key-pine text-white' : 'hw-key text-muted'
              }`}
            >
              JOIN WITH CODE
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            {mode === 'create' ? (
              <>
                <div>
                  <label className="block font-mono text-muted mb-1">GROUP NAME</label>
                  <input
                    type="text"
                    required
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-screen border border-rim text-cream text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono text-muted mb-1">BUDGET CAP (₹)</label>
                    <input
                      type="number"
                      required
                      min={50}
                      value={budgetInr}
                      onChange={(e) => setBudgetInr(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-screen border border-rim text-cream text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-muted mb-1">EXCHANGE DATE</label>
                    <input
                      type="date"
                      value={exchangeDate}
                      onChange={(e) => setExchangeDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-screen border border-rim text-cream text-sm"
                    />
                  </div>
                </div>
              </>
            ) : (
              <div>
                <label className="block font-mono text-muted mb-1">INVITE CODE</label>
                <input
                  type="text"
                  required
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="SANTA-2026-XXXX"
                  className="w-full px-3 py-2 rounded-xl bg-screen border border-rim text-cream text-sm font-mono uppercase"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-rim">
              <div>
                <label className="block font-mono text-muted mb-1">YOUR NAME</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Aarav"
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
                  placeholder="Bengaluru"
                  className="w-full px-3 py-2 rounded-xl bg-screen border border-rim text-cream text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-muted mb-1">PIN CODE (PRIVATE)</label>
                <input
                  type="text"
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value)}
                  placeholder="560038"
                  className="w-full px-3 py-2 rounded-xl bg-screen border border-rim text-cream text-sm"
                />
              </div>
              <div>
                <label className="block font-mono text-muted mb-1">HOUSE TAG (OPTIONAL)</label>
                <input
                  type="text"
                  value={householdTag}
                  onChange={(e) => setHouseholdTag(e.target.value)}
                  placeholder="couple-1 or flat-a"
                  className="w-full px-3 py-2 rounded-xl bg-screen border border-rim text-cream text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono text-muted mb-1">
                SHIPPING ADDRESS (ONLY YOUR SANTA SEES THIS)
              </label>
              <textarea
                rows={2}
                value={fullAddress}
                onChange={(e) => setFullAddress(e.target.value)}
                placeholder="Street, apartment, landmark"
                className="w-full px-3 py-2 rounded-xl bg-screen border border-rim text-cream text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl hw-key-berry text-white font-display text-sm font-bold disabled:opacity-50"
            >
              {submitting ? 'LOADING…' : mode === 'create' ? 'CREATE & ENTER' : 'JOIN GROUP'}
            </button>
          </form>
        </div>
      </div>
      </div>
    </div>
  );
}
