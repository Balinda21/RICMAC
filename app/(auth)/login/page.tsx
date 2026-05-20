'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { Eye, EyeOff, Loader2, ArrowLeft, MailCheck } from 'lucide-react';
import Image from 'next/image';
import api from '@/lib/axios';

const SLIDES = [
  { src: '/truck-1.jpg', alt: 'Yellow fuel tanker on mountain road' },
  { src: '/truck-2.jpg', alt: 'Silver truck on desert highway' },
  { src: '/truck-3.jpg', alt: 'Truck on scenic highway at sunset' },
  { src: '/truck-4.jpg', alt: 'Truck on winding mountain road' },
];

type View = 'login' | 'forgot' | 'forgot-sent';

export default function LoginPage() {
  const { login, user } = useAuth();
  const router = useRouter();

  const [view, setView]           = useState<View>('login');
  const [current, setCurrent]     = useState(0);

  // login
  const [email, setEmail]         = useState('');
  const [password, setPassword]   = useState('');
  const [showPw, setShowPw]       = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);

  // forgot
  const [fEmail, setFEmail]       = useState('');
  const [sending, setSending]     = useState(false);

  useEffect(() => {
    const id = setInterval(() => setCurrent(c => (c + 1) % SLIDES.length), 8000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (user) router.replace('/dashboard');
  }, [user, router]);

  if (user) return null;

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoggingIn(true);
    try {
      await login(email.trim(), password);
      router.push('/dashboard');
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Login failed'
      );
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      await api.post('/auth/forgot-password', { email: fEmail.trim().toLowerCase() });
    } catch {
      // swallow — always show success
    } finally {
      setSending(false);
      setView('forgot-sent');
    }
  }

  return (
    <div className="min-h-screen flex bg-white">

      {/* ── Left panel — slideshow ── */}
      <div className="hidden lg:block relative w-1/2 shrink-0 overflow-hidden">
        {SLIDES.map((slide, i) => (
          <div
            key={slide.src}
            className="absolute inset-0 transition-opacity duration-1000"
            style={{ opacity: i === current ? 1 : 0 }}
          >
            <Image src={slide.src} alt={slide.alt} fill className="object-cover object-center" priority={i === 0} />
          </div>
        ))}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/30 z-10" />

        {/* Logo */}
        <div className="absolute top-0 left-0 z-20 p-8">
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl px-4 py-2 shadow-lg shadow-black/30">
            <Image src="/ricmac-logo.png" alt="RICMAC Fuel Transport" width={220} height={56} className="h-12 w-auto object-contain" priority />
          </div>
        </div>

        {/* Quote + dots */}
        <div className="absolute bottom-0 left-0 right-0 z-20 p-10">
          <blockquote className="text-white text-2xl font-black leading-snug mb-3">
            &ldquo;Fuel transport,<br /><span className="text-brand-300">managed smart.&rdquo;</span>
          </blockquote>
          <p className="text-white/50 text-sm font-medium mb-6">Fuel Transport Management Platform</p>
          <div className="flex items-center gap-2">
            {SLIDES.map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrent(i)}
                className="transition-all duration-300 rounded-full"
                style={{ width: i === current ? '24px' : '8px', height: '8px', background: i === current ? '#465fff' : 'rgba(255,255,255,0.35)' }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* ── Right panel ── */}
      <div className="flex-1 flex items-center justify-center p-8 bg-white">
        <div className="w-full max-w-[380px]">

          {/* Mobile logo */}
          <div className="flex items-center mb-10 lg:hidden">
            <Image src="/ricmac-logo.png" alt="RICMAC Fuel Transport" width={200} height={52} className="h-12 w-auto object-contain" priority />
          </div>

          {/* ── VIEW: LOGIN ── */}
          {view === 'login' && (
            <div>
              <div className="mb-8">
                <h1 className="text-[28px] font-black text-slate-900 tracking-tight leading-tight">Welcome back</h1>
                <p className="text-slate-500 text-sm font-medium mt-1.5">Sign in to your RICMAC account</p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label htmlFor="email" className="block text-xs font-semibold text-slate-500 mb-1.5">Email</label>
                  <Input
                    id="email" type="email" placeholder="admin@ricmac.com"
                    value={email} onChange={(e) => setEmail(e.target.value)}
                    required autoFocus
                    className="h-11 rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-300 focus-visible:ring-brand-500/30 focus-visible:border-brand-400 transition-colors dark:bg-white dark:text-slate-900 dark:border-slate-200 dark:placeholder:text-slate-300"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="password" className="text-xs font-semibold text-slate-500">Password</label>
                    <button
                      type="button"
                      onClick={() => { setFEmail(email); setView('forgot'); }}
                      className="text-xs font-semibold text-brand-500 hover:text-brand-600 transition-colors"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Input
                      id="password" type={showPw ? 'text' : 'password'} placeholder="••••••••••"
                      value={password} onChange={(e) => setPassword(e.target.value)}
                      required
                      className="h-11 rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-300 pr-11 focus-visible:ring-brand-500/30 focus-visible:border-brand-400 transition-colors dark:bg-white dark:text-slate-900 dark:border-slate-200 dark:placeholder:text-slate-300"
                    />
                    <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors" onClick={() => setShowPw(!showPw)}>
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <Button type="submit" disabled={loggingIn} className="w-full h-11 rounded-xl font-bold text-sm bg-brand-500 hover:bg-brand-600 text-white shadow-md shadow-theme-sm mt-1 transition-all">
                  {loggingIn ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Signing in…</> : 'Sign in'}
                </Button>
              </form>

              <p className="text-center text-[11px] text-slate-300 font-medium mt-8">RICMAC Consult © {new Date().getFullYear()}</p>
            </div>
          )}

          {/* ── VIEW: FORGOT FORM ── */}
          {view === 'forgot' && (
            <div>
              <button
                onClick={() => setView('login')}
                className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-slate-600 font-medium transition-colors mb-8"
              >
                <ArrowLeft className="h-4 w-4" /> Back to sign in
              </button>

              <div className="mb-8">
                <h1 className="text-[28px] font-black text-slate-900 tracking-tight leading-tight">Forgot password?</h1>
                <p className="text-slate-500 text-sm font-medium mt-1.5">Enter your email and we&apos;ll send a reset link.</p>
              </div>

              <form onSubmit={handleForgot} className="space-y-4">
                <div>
                  <label htmlFor="femail" className="block text-xs font-semibold text-slate-500 mb-1.5">Email address</label>
                  <Input
                    id="femail" type="email" placeholder="admin@ricmac.com"
                    value={fEmail} onChange={(e) => setFEmail(e.target.value)}
                    required autoFocus
                    className="h-11 rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-300 focus-visible:ring-brand-500/30 focus-visible:border-brand-400 transition-colors dark:bg-white dark:text-slate-900 dark:border-slate-200 dark:placeholder:text-slate-300"
                  />
                </div>

                <Button type="submit" disabled={sending} className="w-full h-11 rounded-xl font-bold text-sm bg-brand-500 hover:bg-brand-600 text-white shadow-md shadow-theme-sm mt-1 transition-all">
                  {sending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Sending…</> : 'Send reset link'}
                </Button>
              </form>
            </div>
          )}

          {/* ── VIEW: FORGOT SENT ── */}
          {view === 'forgot-sent' && (
            <div className="text-center">
              <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center mx-auto mb-5">
                <MailCheck className="w-8 h-8 text-emerald-600" />
              </div>
              <h1 className="text-2xl font-black text-slate-900 mb-2">Check your inbox</h1>
              <p className="text-slate-500 text-sm leading-relaxed mb-8">
                If <span className="font-semibold text-slate-700">{fEmail}</span> is registered,
                a reset link has been sent.
              </p>
              <Button
                variant="outline"
                className="w-full h-11 rounded-xl font-semibold"
                onClick={() => { setView('login'); setFEmail(''); }}
              >
                <ArrowLeft className="mr-2 h-4 w-4" /> Back to sign in
              </Button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
