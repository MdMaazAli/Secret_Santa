'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  confirmResetPassword,
  confirmSignUp,
  resetPassword,
  signIn,
  signUp,
} from 'aws-amplify/auth';
import { getAmplifyErrorMessage } from '@/lib/amplify-client';
import { useAmplifyRuntime } from '../providers';
import { useAmbient } from '@/components/layout/AmbientCanvases';

export default function LoginPage() {
  const router = useRouter();
  const { hasAmplifyOutputs } = useAmplifyRuntime();
  const { showToast } = useAmbient();

  const [tab, setTab] = useState<'signin' | 'signup' | 'confirm' | 'forgot' | 'forgot_confirm'>(
    'signin'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [givenName, setGivenName] = useState('');
  const [code, setCode] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAmplifyOutputs) {
      showToast('Run npx ampx sandbox first to connect AWS Cognito.', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await signIn({ username: email.trim(), password });
      if (res.isSignedIn) {
        showToast('Signed in!', 'success');
        router.push('/');
        router.refresh();
      } else if (res.nextStep.signInStep === 'CONFIRM_SIGN_UP') {
        setTab('confirm');
        showToast('Check your email for the code.');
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
      showToast('Run npx ampx sandbox first to connect AWS Cognito.', 'error');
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
      setTab('confirm');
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
      router.push('/');
      router.refresh();
    } catch (err) {
      showToast(getAmplifyErrorMessage(err, 'Verification failed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAmplifyOutputs) {
      showToast('Run npx ampx sandbox first to connect AWS Cognito.', 'error');
      return;
    }
    setBusy(true);
    try {
      const output = await resetPassword({ username: email.trim() });
      if (output.nextStep.resetPasswordStep === 'CONFIRM_RESET_PASSWORD_WITH_CODE') {
        setResetCode('');
        setNewPassword('');
        setTab('forgot_confirm');
        showToast('Verification code sent to your email.', 'success');
      } else {
        setTab('signin');
        showToast('Password reset step completed.', 'success');
      }
    } catch (err) {
      showToast(getAmplifyErrorMessage(err, 'Could not start password reset'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await confirmResetPassword({
        username: email.trim(),
        confirmationCode: resetCode.trim(),
        newPassword,
      });
      setPassword(newPassword);
      try {
        const res = await signIn({ username: email.trim(), password: newPassword });
        if (res.isSignedIn) {
          showToast('Password updated & signed in!', 'success');
          router.push('/');
          router.refresh();
          return;
        }
      } catch {
        // Fallback to sign-in screen with pre-filled email if auto-login requires confirmation
      }
      setTab('signin');
      showToast('Password updated! Please sign in.', 'success');
    } catch (err) {
      showToast(getAmplifyErrorMessage(err, 'Could not reset password'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md os-window rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#141617] border-b border-rim text-[11px] font-mono text-muted">
          <span>login.santa</span>
          <span className="inline-flex items-center gap-1.5 text-pineGlow">
            <span className="w-2 h-2 rounded-full led-green" />
            COGNITO
          </span>
        </div>

        <div className="p-6 space-y-5">
          <div className="text-center space-y-1">
            <h1 className="font-display text-2xl font-bold text-cream">Secret Santa</h1>
            <p className="text-xs text-muted">Sign in to join your friend exchange</p>
          </div>

          {!hasAmplifyOutputs && (
            <div className="rounded-xl border border-amber/40 bg-amber/10 p-3 text-xs text-amber">
              AWS sandbox isn&apos;t running yet. You can still preview everything in the{' '}
              <Link href="/" className="underline font-semibold text-cream">
                Local Sandbox
              </Link>
              .
            </div>
          )}

          {(tab === 'signin' || tab === 'signup') && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTab('signin')}
                className={`py-2 rounded-xl font-mono text-xs font-semibold ${
                  tab === 'signin' ? 'hw-key-berry text-white' : 'hw-key text-muted'
                }`}
              >
                SIGN IN
              </button>
              <button
                type="button"
                onClick={() => setTab('signup')}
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
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-mono text-muted">PASSWORD</label>
                  <button
                    type="button"
                    onClick={() => setTab('forgot')}
                    className="font-mono text-[11px] text-amber hover:text-warmFrame hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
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
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl hw-key-berry text-white font-display text-sm font-bold"
              >
                {busy ? 'VERIFYING…' : 'VERIFY & ENTER'}
              </button>
            </form>
          )}

          {tab === 'forgot' && (
            <form onSubmit={handleRequestReset} className="space-y-3 text-xs">
              <p className="text-muted leading-relaxed">
                Enter your account email and we&apos;ll send a reset code via Cognito.
              </p>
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
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setTab('signin')}
                  className="px-3 py-2.5 rounded-xl hw-key text-muted font-mono text-xs"
                >
                  BACK
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 py-2.5 rounded-xl hw-key-berry text-white font-display text-sm font-bold disabled:opacity-50"
                >
                  {busy ? 'SENDING…' : 'SEND RESET CODE'}
                </button>
              </div>
            </form>
          )}

          {tab === 'forgot_confirm' && (
            <form onSubmit={handleConfirmReset} className="space-y-3 text-xs">
              <p className="text-muted">
                Enter the verification code sent to <strong className="text-cream">{email}</strong>{' '}
                and choose a new password.
              </p>
              <div>
                <label className="block font-mono text-muted mb-1">VERIFICATION CODE</label>
                <input
                  type="text"
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  placeholder="123456"
                  className="w-full px-3 py-2.5 rounded-xl bg-panel border border-rim text-cream text-sm font-mono text-center tracking-widest"
                />
              </div>
              <div>
                <label className="block font-mono text-muted mb-1">NEW PASSWORD</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  className="w-full px-3 py-2.5 rounded-xl bg-panel border border-rim text-cream text-sm"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setTab('forgot')}
                  className="px-3 py-2.5 rounded-xl hw-key text-muted font-mono text-xs"
                >
                  RESEND
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 py-2.5 rounded-xl hw-key-pine text-white font-display text-sm font-bold disabled:opacity-50"
                >
                  {busy ? 'UPDATING…' : 'RESET PASSWORD'}
                </button>
              </div>
            </form>
          )}

          <div className="pt-2 border-t border-rim text-center">
            <Link href="/" className="text-xs font-mono text-muted hover:text-cream">
              ← Back to Group
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
