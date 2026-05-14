'use client';

import { useQuery } from '@tanstack/react-query';
import api from '@/lib/axios';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Skeleton } from '@/components/ui/skeleton';
import { TopBar } from '@/components/shared/TopBar';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip,
  ResponsiveContainer, BarChart, Bar, Legend,
} from 'recharts';
import {
  Truck, Package, CheckCircle2, DollarSign, TrendingUp,
  Fuel, AlertTriangle, ArrowRight, Droplets, Activity,
} from 'lucide-react';
import { formatDate, formatCurrency, formatNumber } from '@/lib/format';
import { Trip } from '@/lib/types';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';

interface DashboardSummary {
  totalActiveTrucks: number;
  ongoingTrips: number;
  completedTripsThisMonth: number;
  totalVolumeTransportedThisMonth: number;
  totalLossesThisMonth: { litres: number; debitUSD: number };
  totalAmountToPayUSDThisMonth: number;
}

const STAT_CARDS = (summary: DashboardSummary | undefined) => [
  {
    label: 'Active Trips',
    value: summary?.ongoingTrips ?? 0,
    sub: 'Assigned & in transit',
    icon: Package,
    bg: 'bg-blue-500',
    href: '/trips',
  },
  {
    label: 'Closed This Month',
    value: summary?.completedTripsThisMonth ?? 0,
    sub: 'Revenue confirmed',
    icon: CheckCircle2,
    bg: 'bg-emerald-500',
    href: '/trips',
  },
  {
    label: 'Active Trucks',
    value: summary?.totalActiveTrucks ?? 0,
    sub: 'Not in maintenance',
    icon: Truck,
    bg: 'bg-amber-500',
    href: '/trucks',
  },
  {
    label: 'Revenue This Month',
    value: formatCurrency(summary?.totalAmountToPayUSDThisMonth ?? 0),
    sub: 'Net USD payable',
    icon: DollarSign,
    bg: 'bg-brand-500',
    href: '/reports',
  },
];

function DashStatCard({
  label, value, sub, icon: Icon, bg, href, loading,
}: {
  label: string; value: string | number; sub: string;
  icon: React.ElementType; bg: string; href: string; loading?: boolean;
}) {
  if (loading) return <Skeleton className="h-[120px] rounded-2xl" />;
  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-100 dark:border-white/[0.06] p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04),0_8px_24px_-6px_rgba(15,23,42,0.07)] hover:-translate-y-0.5 hover:shadow-[0_2px_6px_rgba(15,23,42,0.06),0_12px_32px_-6px_rgba(15,23,42,0.1)] transition-all duration-200">
      <div className="flex items-start justify-between mb-4">
        <div className={`w-10 h-10 rounded-2xl ${bg} flex items-center justify-center shadow-sm`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        <Link href={href} className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 dark:text-gray-500 hover:text-brand-600 dark:hover:text-brand-300 transition-colors">
          View details <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
      <p className="text-2xl font-black text-slate-900 dark:text-white tracking-tight leading-none mb-1">{value}</p>
      <p className="text-[11px] font-bold uppercase tracking-[0.07em] text-slate-400 dark:text-gray-500">{label}</p>
      <p className="text-xs text-slate-400 dark:text-gray-500 mt-0.5">{sub}</p>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const { data: summary, isLoading } = useQuery<DashboardSummary>({
    queryKey: ['dashboard-summary'],
    queryFn: async () => { const { data } = await api.get('/dashboard/summary'); return data.data; },
    refetchInterval: 60_000,
  });

  const { data: recentTrips = [] } = useQuery<Trip[]>({
    queryKey: ['trips-recent'],
    queryFn: async () => { const { data } = await api.get('/trips?limit=8'); return data.data.slice(0, 8); },
  });

  const { data: monthlyData } = useQuery({
    queryKey: ['reports-monthly-chart'],
    queryFn: async () => {
      const promises = Array.from({ length: 6 }, (_, i) => {
        const d = new Date(); d.setMonth(d.getMonth() - i);
        return api.get(`/reports/monthly-transport?month=${d.getMonth() + 1}&year=${d.getFullYear()}`).catch(() => null);
      });
      const results = await Promise.all(promises);
      return results.reverse().map((r, i) => {
        const d = new Date(); d.setMonth(d.getMonth() - (5 - i));
        const label = d.toLocaleString('en', { month: 'short' });
        if (r) {
          const s = r.data.data?.summary ?? {};
          return { month: label, trips: s.totalTrips ?? 0, revenue: s.totalUSD ?? 0, litres: s.totalOffloading ?? 0 };
        }
        return { month: label, trips: 0, revenue: 0, litres: 0 };
      });
    },
  });

  const stats = STAT_CARDS(summary);
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="flex flex-col min-h-full bg-slate-50/50 dark:bg-gray-900">
      <TopBar title="Dashboard" />

      <div className="flex-1 p-6 space-y-6">

        {/* Welcome header */}
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-xl font-black text-slate-900 dark:text-white">
              {greeting()}, {user?.email.split('@')[0]} 👋
            </h1>
            <p className="text-sm text-slate-400 dark:text-gray-500 font-medium mt-0.5">{today}</p>
          </div>
          {(user?.role === 'ADMIN' || user?.role === 'PARTNER') && (
            <Link href="/trips/new" className="hidden sm:flex items-center gap-2 px-4 py-2.5 bg-brand-500 hover:bg-brand-600 text-white text-sm font-bold rounded-xl shadow-sm shadow-theme-sm transition-colors">
              <Package className="w-4 h-4" /> New Trip
            </Link>
          )}
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {stats.map((s) => (
            <DashStatCard key={s.label} {...s} loading={isLoading} />
          ))}
        </div>

        {/* Loss alerts */}
        {summary && summary.totalLossesThisMonth.litres > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-amber-100 dark:border-amber-500/[0.2] p-5 flex items-center gap-4 shadow-[0_1px_3px_rgba(217,119,6,0.05),0_6px_20px_-6px_rgba(217,119,6,0.1)]">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-500/[0.18] flex items-center justify-center shrink-0">
                <Droplets className="w-5 h-5 text-amber-600 dark:text-amber-300" />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-amber-600 dark:text-amber-300 mb-0.5">Volume Loss This Month</p>
                <p className="text-xl font-black text-amber-800 dark:text-amber-200">{formatNumber(summary.totalLossesThisMonth.litres, 0)} L</p>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-brand-100 dark:border-brand-500/[0.2] p-5 flex items-center gap-4 shadow-[0_1px_3px_rgba(220,38,38,0.05),0_6px_20px_-6px_rgba(220,38,38,0.1)]">
              <div className="w-10 h-10 rounded-2xl bg-brand-100 dark:bg-brand-500/[0.18] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-brand-600 dark:text-brand-300" />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-brand-600 dark:text-brand-300 mb-0.5">Loss Debit This Month</p>
                <p className="text-xl font-black text-brand-800 dark:text-brand-200">{formatCurrency(summary.totalLossesThisMonth.debitUSD)}</p>
              </div>
            </div>
          </div>
        )}

        {/* Charts row */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">

          {/* Revenue chart — wider */}
          <div className="lg:col-span-3 bg-white dark:bg-gray-800 rounded-2xl border border-slate-100 dark:border-white/[0.06] shadow-[0_1px_3px_rgba(15,23,42,0.04),0_8px_24px_-6px_rgba(15,23,42,0.07)] overflow-hidden">
            <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-slate-50 dark:border-white/[0.04]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-brand-50 dark:bg-brand-500/[0.12] flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-brand-600 dark:text-brand-300" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-gray-100">Revenue</p>
                  <p className="text-[11px] text-slate-400 dark:text-gray-500 font-medium">Last 6 months (USD)</p>
                </div>
              </div>
            </div>
            <div className="p-5">
              {monthlyData ? (
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={monthlyData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563EB" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 600 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} width={40} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, border: '1px solid #f1f5f9', fontSize: 12, fontWeight: 600, boxShadow: '0 4px 16px rgba(15,23,42,0.1)' }}
                      formatter={(v) => [`$${Number(v).toLocaleString()}`, 'Revenue']}
                    />
                    <Area type="monotone" dataKey="revenue" stroke="#2563EB" fill="url(#revGrad)" strokeWidth={2.5} dot={false} activeDot={{ r: 4, fill: '#2563EB', strokeWidth: 0 }} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : <Skeleton className="h-[200px] rounded-xl" />}
            </div>
          </div>

          {/* Trips + Litres bar — narrower */}
          <div className="lg:col-span-2 bg-white dark:bg-gray-800 rounded-2xl border border-slate-100 dark:border-white/[0.06] shadow-[0_1px_3px_rgba(15,23,42,0.04),0_8px_24px_-6px_rgba(15,23,42,0.07)] overflow-hidden">
            <div className="flex items-center gap-2.5 px-5 pt-5 pb-4 border-b border-slate-50 dark:border-white/[0.04]">
              <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-500/[0.12] flex items-center justify-center">
                <Fuel className="w-4 h-4 text-amber-600 dark:text-amber-300" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800 dark:text-gray-100">Trips & Litres</p>
                <p className="text-[11px] text-slate-400 dark:text-gray-500 font-medium">Monthly overview</p>
              </div>
            </div>
            <div className="p-5">
              {monthlyData ? (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={monthlyData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 600 }} axisLine={false} tickLine={false} width={28} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, border: '1px solid #f1f5f9', fontSize: 12, fontWeight: 600, boxShadow: '0 4px 16px rgba(15,23,42,0.1)' }}
                    />
                    <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11, fontWeight: 600 }} />
                    <Bar dataKey="trips" name="Trips" fill="#DC2626" radius={[5, 5, 0, 0]} maxBarSize={24} />
                    <Bar dataKey="litres" name="Litres (k)" fill="#F59E0B" radius={[5, 5, 0, 0]} maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <Skeleton className="h-[200px] rounded-xl" />}
            </div>
          </div>
        </div>

        {/* Recent trips */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-100 dark:border-white/[0.06] shadow-[0_1px_3px_rgba(15,23,42,0.04),0_8px_24px_-6px_rgba(15,23,42,0.07)] overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-50 dark:border-white/[0.04]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center">
                <Activity className="w-4 h-4 text-slate-500 dark:text-gray-400" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800 dark:text-gray-100">Recent Trips</p>
                <p className="text-[11px] text-slate-400 dark:text-gray-500 font-medium">Latest activity</p>
              </div>
            </div>
            <Link href="/trips" className="flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-300 hover:text-brand-700 dark:hover:text-brand-200 transition-colors">
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Scrollable table on mobile */}
          <div className="overflow-x-auto">
          {/* Table header */}
          <div className="grid grid-cols-[1fr_120px_120px_100px_90px] gap-4 px-6 py-2.5 border-b border-slate-50 dark:border-white/[0.04] min-w-[620px]">
            {['Trip Code', 'Truck', 'Client', 'Date', 'Status'].map(h => (
              <p key={h} className="text-[10px] font-bold uppercase tracking-[0.07em] text-slate-400 dark:text-gray-500">{h}</p>
            ))}
          </div>

          <div className="divide-y divide-slate-50 dark:divide-white/[0.04] min-w-[620px]">
            {recentTrips.length ? recentTrips.map((trip) => (
              <Link
                key={trip.id}
                href={`/trips/${trip.id}`}
                className="grid grid-cols-[1fr_120px_120px_100px_90px] gap-4 px-6 py-3.5 items-center hover:bg-slate-50/70 dark:hover:bg-white/[0.03] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-brand-50 dark:bg-brand-500/[0.12] border border-brand-100 dark:border-brand-500/[0.2] flex items-center justify-center shrink-0">
                    <Package className="w-3 h-3 text-brand-600 dark:text-brand-300" />
                  </div>
                  <span className="text-sm font-bold text-slate-800 dark:text-gray-100 font-mono tracking-tight truncate">
                    {trip.tripCode}
                  </span>
                </div>
                <p className="text-sm text-slate-600 dark:text-gray-300 font-medium truncate">{trip.truck?.plateNumber ?? '—'}</p>
                <p className="text-sm text-slate-400 dark:text-gray-500 font-medium">{formatDate(trip.createdAt)}</p>
                <StatusBadge status={trip.status} />
              </Link>
            )) : (
              <p className="text-center text-slate-400 dark:text-gray-500 text-sm font-medium py-12">No trips yet</p>
            )}
          </div>
          </div>
        </div>

      </div>
    </div>
  );
}
