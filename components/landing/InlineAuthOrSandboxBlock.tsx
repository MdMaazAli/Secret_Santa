'use client';

import React, { useState } from 'react';
import { confirmSignUp, signIn, signUp } from 'aws-amplify/auth';
import { useAmbient } from '../layout/AmbientCanvases';

export type InlineAuthTab = 'signin' | 'signup' | 'confirm';

interface InlineAuthOrSandboxBlockProps {
  hasAmplifyOutputs: boolean;
  tab: InlineAuthTab;
  onTabChange: (tab: InlineAuthTab) => void;
  onAuthSuccess: () => Promise<void>;
  onEnterSandbox: () => void;
}

export function InlineAuthOrSandboxBlock({
  hasAmplifyOutputs,
  tab,
  onTabChange,
  onAuthSuccess,
  onEnterSandbox,
}: InlineAuthOrSandboxBlockProps) {
  const { showToast } = useAmbient();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [givenName, setGivenName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAmplifyOutputs) {
      showToast('AWS Cognito is not configured yet—use Launch Local Sandbox beside this form.', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await signIn({ username: email.trim(), password });
      if (res.isSignedIn) {
        showToast('Signed in!', 'success');
        await onAuthSuccess();
      } else if (res.nextStep.signInStep === 'CONFIRM_SIGN_UP') {
        onTabChange('confirm');
        showToast('Check your email for the verification code.');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sign-in failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAmplifyOutputs) {
      showToast('AWS Cognito is not configured yet—use Launch Local Sandbox beside this form.', 'error');
      return;
    }
    setBusy(true);
    try {
      await signUp({
        username: email.trim(),
        password,
        options: {
          userAttributes: {
            email: email.trim(),
            given_name: givenName.trim() || undefined,
          },
        },
      });
      onTabChange('confirm');
      showToast('Account created! Enter the verification code.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sign-up failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await confirmSignUp({
        username: email.trim(),
        confirmationCode: code.trim(),
      });
      await signIn({ username: email.trim(), password });
      showToast('Verified & signed in!', 'success');
      await onAuthSuccess();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Verification failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div id="entry-portal" className="scroll-mt-16">
      <div className="os-window rounded-2xl overflow-hidden">
        {/* Window Titlebar */}
        <div className="px-4 py-2.5 bg-[#141617] border-b border-rim flex items-center justify-between gap-2 text-[11px] font-mono text-muted">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-warmFrame/15 border border-warmFrame/40 text-warmFrame">
              entry_portal.santa
            </span>
            <span className="hidden sm:inline text-muted">Stay on / · No redirect required</span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-pineGlow">
            <span className="w-2 h-2 rounded-full led-green" />
            {hasAmplifyOutputs ? 'COGNITO + SANDBOX' : 'SANDBOX READY'}
          </span>
        </div>

        {/* Two-column inline div block: Auth Form (left) + Try Sandbox (right) */}
        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-5 items-stretch">
          {/* Option A: Sign In / Sign Up / Confirm right on / */}
          <div className="rounded-2xl border border-rim bg-screen p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-cream">
                  Sign In or Create Account
                </h2>
                <p className="text-xs text-muted">
                  Enter your friend exchange room directly on this page.
                </p>
              </div>
            </div>

            {!hasAmplifyOutputs && (
              <div className="rounded-xl border border-amber/40 bg-amber/10 p-3 text-xs text-amber">
                AWS Cognito sandbox isn&apos;t connected in this environment yet. You can still launch
                the full 6-friend experience using <strong>Try Local Sandbox</strong> on the right.
              </div>
            )}

            {tab !== 'confirm' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onTabChange('signin')}
                  className={`py-2 rounded-xl font-mono text-xs font-semibold ${
                    tab === 'signin' ? 'hw-key-berry text-white' : 'hw-key text-muted'
                  }`}
                >
                  SIGN IN
                </button>
                <button
                  type="button"
                  onClick={() => onTabChange('signup')}
                  className={`py-2 rounded-xl font-mono text-xs font-semibold ${
                    tab === 'signup' ? 'hw-key-pine text-white' : 'hw-key text-muted'
                  }`}
                >
                  SIGN UP
                </button>
              </div>
            )}

            {tab === 'signin' && (
              <form onSubmit={handleSignIn} className="space-y-3 text-xs">
                <div>
                  <label className="block font-mono text-muted mb-1">EMAIL</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.in"
                    className="w-full px-3 py-2.5 rounded-xl bg-panel border border-rim text-cream text-sm"
                  />
                </div>
                <div>
                  <label className="block font-mono text-muted mb-1">PASSWORD</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2.5 rounded-xl bg-panel border border-rim text-cream text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 rounded-xl hw-key-berry text-white font-display text-sm font-bold disabled:opacity-50"
                >
                  {busy ? 'SIGNING IN…' : 'ENTER DESK'}
                </button>
              </form>
            )}

            {tab === 'signup' && (
              <form onSubmit={handleSignUp} className="space-y-3 text-xs">
                <div>
                  <label className="block font-mono text-muted mb-1">YOUR NAME</label>
                  <input
                    type="text"
                    required
                    value={givenName}
                    onChange={(e) => setGivenName(e.target.value)}
                    placeholder="Priya"
                    className="w-full px-3 py-2.5 rounded-xl bg-panel border border-rim text-cream text-sm"
                  />
                </div>
                <div>
                  <label className="block font-mono text-muted mb-1">EMAIL</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.in"
                    className="w-full px-3 py-2.5 rounded-xl bg-panel border border-rim text-cream text-sm"
                  />
                </div>
                <div>
                  <label className="block font-mono text-muted mb-1">PASSWORD</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 characters"
                    className="w-full px-3 py-2.5 rounded-xl bg-panel border border-rim text-cream text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 rounded-xl hw-key-pine text-white font-display text-sm font-bold disabled:opacity-50"
                >
                  {busy ? 'CREATING…' : 'CREATE ACCOUNT'}
                </button>
              </form>
            )}

            {tab === 'confirm' && (
              <form onSubmit={handleConfirm} className="space-y-3 text-xs">
                <p className="text-muted">
                  Enter the 6-digit code sent to <strong className="text-cream">{email}</strong>.
                </p>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="123456"
                  className="w-full px-3 py-2.5 rounded-xl bg-panel border border-rim text-cream text-sm font-mono text-center tracking-widest"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onTabChange('signin')}
                    className="px-3 py-2.5 rounded-xl hw-key text-muted font-mono text-xs"
                  >
                    BACK
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 py-2.5 rounded-xl hw-key-berry text-white font-display text-sm font-bold disabled:opacity-50"
                  >
                    {busy ? 'VERIFYING…' : 'VERIFY & ENTER'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Option B: Instant Local Sandbox on / */}
          <div className="cozy-player-frame rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber/15 border border-amber/40 font-mono text-[10px] text-amber">
                  <span className="w-1.5 h-1.5 rounded-full led-amber" />
                  LOCAL SANDBOX
                </span>
                <span className="font-mono text-[10px] text-muted">NO SIGN-IN NEEDED</span>
              </div>

              <h3 className="font-display text-xl font-bold text-cream">
                Try the Full Console Locally
              </h3>
              <p className="text-xs text-muted leading-relaxed">
                Explore the full 6-friend interactive demo right on this URL—no sign-up or AWS
                account needed.
              </p>

              {/* Previous sandbox feature bullets commented out to avoid repeating FeatureShowcaseGrid:
              <ul className="space-y-1.5 text-xs text-cream/90 pt-1">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full led-green shrink-0" />
                  Switch between 6 demo friends across Indian cities
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full led-green shrink-0" />
                  Run the constrained draw &amp; test dropout cycle repair
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full led-green shrink-0" />
                  Edit wishlists, exclusion rules &amp; anonymous Santa chat
                </li>
              </ul>
              */}
            </div>

            <button
              type="button"
              onClick={onEnterSandbox}
              className="w-full py-3 rounded-xl hw-key-pine text-white font-display text-sm font-bold"
            >
              TRY LOCAL SANDBOX
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
