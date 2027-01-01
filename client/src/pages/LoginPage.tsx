import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, Lock, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BotanicalSprig } from '../components/FloralDecor';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login, setupPasscode, needsSetup } = useAuth();
  const navigate = useNavigate();
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (needsSetup) {
      if (passcode.length < 4) {
        setError('Please choose a passcode of at least 4 characters.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setError('Passcode and confirmation do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (needsSetup) {
        await setupPasscode(passcode, confirmPasscode);
      } else {
        await login(passcode);
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : needsSetup
            ? 'Could not save passcode. Please try again.'
            : 'Incorrect passcode. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4 sm:p-6">
      <div className="vintage-card relative w-full max-w-md overflow-hidden p-8 sm:p-10 notebook-fade-in">
        <div className="text-center">
          <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#C7AE98] bg-[#F2E9DC] text-[#765747]">
            {needsSetup ? <Sparkles className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
          </div>
          <p className="font-hand text-2xl text-[#8d6d5c]">
            {needsSetup ? 'first-time setup' : 'private personal journal'}
          </p>
          <h1 className="font-serif text-4xl font-semibold tracking-tight text-[#5a4033]">
            Lytra&apos;s Diary <span className="text-[#765747]">♡</span>
          </h1>
          <p className="mt-1.5 text-sm italic text-[#7a6457]">
            {needsSetup
              ? 'Create your own private passcode to lock your diary. No old password needed.'
              : 'My days, my dreams, my memories.'}
          </p>
          <BotanicalSprig className="mx-auto mt-4 h-7 w-32 opacity-85" />
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          {error && (
            <div className="rounded-xl border border-[#c9918b] bg-[#fdf3f2] px-4 py-3 text-sm text-[#8a423a]">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="passcode"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#765747]"
            >
              {needsSetup ? 'Create New Passcode' : 'Private Passcode'}
            </label>
            <div className="relative">
              <input
                id="passcode"
                type={showPasscode ? 'text' : 'password'}
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                autoFocus
                required
                minLength={needsSetup ? 4 : 1}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder={needsSetup ? 'Choose your own passcode (min 4 chars)' : 'Enter your private passcode'}
                className="journal-input pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPasscode((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8d6d5c] hover:text-[#5a4033]"
                aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
              >
                {showPasscode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {needsSetup && (
            <div>
              <label
                htmlFor="confirm-passcode"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#765747]"
              >
                Confirm Passcode
              </label>
              <input
                id="confirm-passcode"
                type={showPasscode ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={4}
                value={confirmPasscode}
                onChange={(e) => setConfirmPasscode(e.target.value)}
                placeholder="Type your passcode again"
                className="journal-input"
              />
            </div>
          )}

          <button type="submit" disabled={submitting} className="journal-btn-primary mt-2 w-full py-3">
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            {needsSetup ? 'Save Passcode & Open My Diary' : 'Unlock My Diary'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#8d6d5c]">
          {needsSetup
            ? 'Your passcode is stored securely as a hash. You can change it anytime in Settings.'
            : 'Private sanctuary for Lytra only. All pages and photos remain securely locked.'}
        </p>
      </div>
    </div>
  );
}
