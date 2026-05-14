'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { Loader2, ArrowLeft, MailCheck } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import api from '@/lib/axios';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email: email.trim().toLowerCase() });
      setSent(true);
    } catch {
      // Still show success — don't reveal whether email exists
      setSent(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-white p-6">
      <div className="w-full max-w-[380px]">

        {/* Logo */}
        <div className="flex items-center mb-10">
          <Image src="/ricmac-logo.png" alt="RICMAC Fuel Transport" width={220} height={56} className="h-12 w-auto object-contain" priority />
        </div>

        {sent ? (
          /* ── Success state ── */
          <div className="text-center">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center mx-auto mb-5">
              <MailCheck className="w-8 h-8 text-emerald-600" />
            </div>
            <h1 className="text-2xl font-black text-slate-900 mb-2">Check your inbox</h1>
            <p className="text-slate-500 text-sm leading-relaxed mb-8">
              If <span className="font-semibold text-slate-700">{email}</span> is registered,
              you will receive a password reset link shortly.
            </p>
            <Link href="/login">
              <Button variant="outline" className="w-full h-11 rounded-xl font-semibold">
                <ArrowLeft className="mr-2 h-4 w-4" /> Back to sign in
              </Button>
            </Link>
          </div>
        ) : (
          /* ── Form state ── */
          <>
            <div className="mb-8">
              <h1 className="text-[28px] font-black text-slate-900 tracking-tight leading-tight">
                Forgot password?
              </h1>
              <p className="text-slate-500 text-sm font-medium mt-1.5">
                Enter your email and we&apos;ll send a reset link.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-xs font-semibold text-slate-500 mb-1.5">
                  Email address
                </label>
                <Input
                  id="email"
                  type="email"
                  placeholder="admin@ricmac.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                  className="h-11 rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-300 focus-visible:ring-brand-500/30 focus-visible:border-brand-400 transition-colors"
                />
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl font-bold text-sm bg-brand-500 hover:bg-brand-600 text-white shadow-md shadow-theme-sm mt-1 transition-all"
              >
                {loading ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending…</>
                ) : (
                  'Send reset link'
                )}
              </Button>
            </form>

            <div className="mt-6 text-center">
              <Link href="/login" className="text-sm text-slate-400 hover:text-slate-600 font-medium transition-colors inline-flex items-center gap-1.5">
                <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
