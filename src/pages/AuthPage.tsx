import React, { useState } from 'react';
import { CheckCircle2, HardDrive, ShieldCheck } from 'lucide-react';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { signInWithGoogle } from '../lib/firebase';
import type { UserProfile } from '../types';

interface AuthPageProps {
  mode: 'login' | 'register';
  navigate: (to: string) => void;
  searchParams: URLSearchParams;
  brandAssets: Record<string, string>;
  user: UserProfile | null;
  onAuthComplete: () => Promise<void>;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  mode,
  navigate,
  searchParams,
  brandAssets,
  user,
  onAuthComplete,
}) => {
  const [busy, setBusy] = useState(false);
  const [includeDrive, setIncludeDrive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const nextPath = searchParams.get('next') || '/dashboard';

  if (user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="rounded-2xl border border-[#D1D5DB] bg-white p-8 shadow-xs">
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#257A1E]" />
          <h1 className="mt-3 font-serif-display text-2xl font-bold text-[#111827]">
            Signed in as {user.name || user.email}
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            Role: <span className="font-bold uppercase text-[#2E2B7A]">{user.role}</span>
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="rounded-xl bg-[#2E2B7A] px-5 py-2.5 text-sm font-bold text-white"
            >
              Customer Dashboard
            </button>
            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="rounded-xl bg-[#9B1C1C] px-5 py-2.5 text-sm font-bold text-white"
              >
                Admin Dashboard
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle(includeDrive);
      await onAuthComplete();
      navigate(nextPath);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked. Please allow the Google popup and try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-[#D1D5DB] bg-white shadow-sm md:grid-cols-12">
        {/* Left Brand Panel */}
        <div className="flex flex-col justify-between bg-[#2E2B7A] p-8 text-white md:col-span-5">
          <div>
            <div className="inline-flex flex-col gap-2.5 rounded-xl bg-white p-3">
              {brandAssets.kompassLogo && (
                <img src={brandAssets.kompassLogo} alt="Kompass Print" className="h-9 w-auto object-contain" />
              )}
              {brandAssets.zodiacLogo && (
                <img src={brandAssets.zodiacLogo} alt="Zodiac Forms" className="h-6 w-auto object-contain border-t border-[#E5E7EB] pt-2" />
              )}
            </div>
            <h1 className="mt-6 font-serif-display text-2xl font-bold leading-snug">
              {mode === 'register'
                ? 'Create Your Corporate B2B Account'
                : 'Welcome Back to Kompass Print & Zodiac Forms'}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#ECEBFF]">
              Access saved customization proofs, GST invoices, reorder histories, and seamless Google
              Drive artwork synchronization.
            </p>
          </div>

          <ul className="mt-8 space-y-2.5 text-xs text-[#ECEBFF]">
            <li className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#F08C1A]" />
              Private, authenticated customer artwork vault
            </li>
            <li className="flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-[#F08C1A]" />
              Optional Google Drive logo &amp; proof sync
            </li>
          </ul>
        </div>

        {/* Right Sign-In Form */}
        <div className="flex flex-col justify-center p-8 md:col-span-7">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#2E2B7A]">
            {mode === 'register' ? 'Customer Registration' : 'Customer & Admin Sign In'}
          </p>
          <h2 className="mt-1 font-serif-display text-2xl font-bold text-[#111827]">
            {mode === 'register' ? 'Register with Google Account' : 'Sign in securely'}
          </h2>
          <p className="mt-2 text-sm text-[#4B5563]">
            One-click authentication creates your GST-ready corporate profile automatically. Verified
            administrators are granted Admin Dashboard access automatically.
          </p>

          <label className="mt-5 flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#D1D5DB] bg-[#F7F8FA] p-3.5 text-xs">
            <input
              type="checkbox"
              checked={includeDrive}
              onChange={(e) => setIncludeDrive(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#2E2B7A]"
            />
            <span>
              <strong className="text-[#111827]">Enable Google Drive Artwork Sync</strong>
              <span className="mt-0.5 block text-[#4B5563]">
                Allows importing logos from your Drive into the Customization Studio and saving
                approved mockup proofs back to Drive (with explicit confirmation).
              </span>
            </span>
          </label>

          {error && (
            <div className="mt-4 rounded-lg bg-[#FEE2E2] p-3 text-xs font-semibold text-[#7F1D1D]">
              {error}
            </div>
          )}

          <div className="mt-6">
            <GoogleSignInButton
              onClick={handleGoogleSignIn}
              loading={busy}
              label={mode === 'register' ? 'Continue with Google' : 'Sign in with Google'}
              className="w-full py-3"
            />
          </div>

          <div className="mt-6 border-t border-[#E5E7EB] pt-4 text-center text-xs text-[#4B5563]">
            {mode === 'login' ? (
              <>
                New B2B corporate buyer?{' '}
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="font-bold text-[#2E2B7A] hover:underline"
                >
                  Register here
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="font-bold text-[#2E2B7A] hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
