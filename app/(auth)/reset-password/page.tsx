'use client';

import { useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { Loader2, Eye, EyeOff, ShieldCheck, ArrowLeft, AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import api from '@/lib/axios';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get('token');

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  if (!token) {
    return (
      <div className="text-center">
        <div className="w-16 h-16 rounded-2xl bg-brand-50 border border-brand-100 flex items-center justify-center mx-auto mb-5">
          <AlertTriangle className="w-8 h-8 text-brand-500" />
        </div>
        <h1 className="text-2xl font-black text-slate-900 mb-2">Invalid link</h1>
        <p className="text-slate-500 text-sm mb-8">
          This reset link is missing a token. Please request a new one.
        </p>
        <Link href="/forgot-password">
          <Button className="w-full h-11 rounded-xl font-bold bg-brand-500 hover:bg-brand-600 text-white">
            Request new link
          </Button>
        </Link>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      toast.error('Passwords do not match');
      return;
    }
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, password });
      setDone(true);
      setTimeout(() => router.push('/login'), 3000);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ??
        'Reset failed. The link may have expired.';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="text-center">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center mx-auto mb-5">
          <ShieldCheck className="w-8 h-8 text-emerald-600" />
        </div>
        <h1 className="text-2xl font-black text-slate-900 mb-2">Password updated</h1>
        <p className="text-slate-500 text-sm mb-6">
          Your password has been reset successfully.
          <br />Redirecting to sign in…
        </p>
        <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full bg-brand-500 rounded-full animate-[shrink_3s_linear_forwards]" style={{ width: '100%' }} />
        </div>
      </div>
    );
  }

  const strength = password.length === 0 ? null : password.length < 8 ? 'weak' : password.length < 12 ? 'good' : 'strong';

  return (
    <>
      <div className="mb-8">
        <h1 className="text-[28px] font-black text-slate-900 tracking-tight leading-tight">
          Set new password
        </h1>
        <p className="text-slate-500 text-sm font-medium mt-1.5">
          Choose a strong password for your account.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="password" className="block text-xs font-semibold text-slate-500 mb-1.5">
            New password
          </label>
          <div className="relative">
            <Input
              id="password"
              type={showPw ? 'text' : 'password'}
              placeholder="Min 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoFocus
              className="h-11 rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-300 pr-11 focus-visible:ring-brand-500/30 focus-visible:border-brand-400 transition-colors"
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
              onClick={() => setShowPw(!showPw)}
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {/* Strength bar */}
          {strength && (
            <div className="mt-2 flex items-center gap-2">
              <div className="flex gap-1 flex-1">
                {(['weak', 'good', 'strong'] as const).map((level, i) => (
                  <div
                    key={level}
                    className="h-1.5 flex-1 rounded-full transition-colors duration-300"
                    style={{
                      background:
                        (strength === 'weak' && i === 0) ? '#465fff'
                        : (strength === 'good' && i <= 1) ? '#f59e0b'
                        : (strength === 'strong') ? '#10b981'
                        : '#e2e8f0',
                    }}
                  />
                ))}
              </div>
              <span className={`text-[11px] font-semibold ${strength === 'weak' ? 'text-brand-500' : strength === 'good' ? 'text-amber-500' : 'text-emerald-600'}`}>
                {strength.charAt(0).toUpperCase() + strength.slice(1)}
              </span>
            </div>
          )}
        </div>

        <div>
          <label htmlFor="confirm" className="block text-xs font-semibold text-slate-500 mb-1.5">
            Confirm password
          </label>
          <div className="relative">
            <Input
              id="confirm"
              type={showConfirm ? 'text' : 'password'}
              placeholder="Repeat password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              className={`h-11 rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-300 pr-11 transition-colors ${
                confirm && confirm !== password
                  ? 'border-red-300 focus-visible:ring-brand-500/30 focus-visible:border-brand-400'
                  : 'focus-visible:ring-brand-500/30 focus-visible:border-brand-400'
              }`}
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
              onClick={() => setShowConfirm(!showConfirm)}
            >
              {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {confirm && confirm !== password && (
            <p className="text-xs text-brand-500 font-medium mt-1">Passwords do not match</p>
          )}
        </div>

        <Button
          type="submit"
          disabled={loading || (!!confirm && confirm !== password)}
          className="w-full h-11 rounded-xl font-bold text-sm bg-brand-500 hover:bg-brand-600 text-white shadow-md shadow-theme-sm mt-1 transition-all disabled:opacity-50"
        >
          {loading ? (
            <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Updating…</>
          ) : (
            'Reset password'
          )}
        </Button>
      </form>

      <div className="mt-6 text-center">
        <Link href="/login" className="text-sm text-slate-400 hover:text-slate-600 font-medium transition-colors inline-flex items-center gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
        </Link>
      </div>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-white p-6">
      <div className="w-full max-w-[380px]">
        {/* Logo */}
        <div className="flex items-center mb-10">
          <Image src="/ricmac-logo.png" alt="RICMAC Fuel Transport" width={220} height={56} className="h-12 w-auto object-contain" priority />
        </div>
        <Suspense fallback={<div className="text-slate-400 text-sm">Loading…</div>}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}
