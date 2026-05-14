'use client';

import { useQuery } from '@tanstack/react-query';
import api from '@/lib/axios';
import { Trip } from '@/lib/types';
import { DataTable, Column } from '@/components/shared/DataTable';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { StatCard } from '@/components/shared/StatCard';
import { PageHeader } from '@/components/shared/PageHeader';
import { TopBar } from '@/components/shared/TopBar';
import { Button } from '@/components/ui/button';
import { Plus, Truck, Navigation, PackageCheck, CheckCircle2, Droplets, DollarSign, MapPin, Receipt } from 'lucide-react';
import { formatDate, formatLitres, formatCurrency } from '@/lib/format';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import Link from 'next/link';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useState, useMemo } from 'react';

const STATUSES = ['ALL', 'ASSIGNED', 'IN_TRANSIT', 'DELIVERED', 'CLOSED'];

export default function TripsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState('ALL');

  const { data: trips = [], isLoading } = useQuery<Trip[]>({
    queryKey: ['trips'],
    queryFn: async () => {
      const { data } = await api.get('/trips');
      return data.data;
    },
  });

  const stats = useMemo(() => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const assigned    = trips.filter(t => t.status === 'ASSIGNED').length;
    const inTransit   = trips.filter(t => t.status === 'IN_TRANSIT').length;
    const delivered   = trips.filter(t => t.status === 'DELIVERED').length;
    const closedMonth = trips.filter(t => t.status === 'CLOSED' && t.closedAt && new Date(t.closedAt) >= monthStart).length;
    const totalVol    = trips.reduce((s, t) => s + Number(t.vol20cLitres ?? 0), 0);
    const totalRev    = trips.reduce((s, t) => s + Number(t.amountToPayUSD ?? 0), 0);

    return { assigned, inTransit, delivered, closedMonth, totalVol, totalRev };
  }, [trips]);

  const filtered = statusFilter === 'ALL' ? trips : trips.filter(t => t.status === statusFilter);

  const isClient = user?.role === 'CLIENT';

  const columns: Column<Trip>[] = [
    { key: 'tripCode', header: 'Shipment Code', render: (t) => (
      <div className="flex items-center gap-2">
        <span className="font-mono font-medium">{t.tripCode}</span>
        {t.invoice && (
          <span
            title={`Invoice ${t.invoice.status}`}
            className={
              t.invoice.status === 'PAID'
                ? 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/[0.12] dark:text-emerald-300 dark:border-emerald-500/30'
                : t.invoice.status === 'PARTIAL'
                  ? 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-500/[0.12] dark:text-blue-300 dark:border-blue-500/30'
                  : 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/[0.12] dark:text-amber-300 dark:border-amber-500/30'
            }
          >
            <Receipt className="w-3 h-3" /> {t.invoice.status}
          </span>
        )}
      </div>
    )},
    { key: 'loadingLocation', header: 'Origin', render: (t) => t.loadingLocation.replace(/_/g, ' ') },
    { key: 'productType', header: 'Product', render: (t) => t.productType },
    { key: 'vol20cLitres', header: 'Vol Loaded (20°C)', render: (t) => formatLitres(t.vol20cLitres) },
    ...(isClient ? [] : [
      { key: 'truck', header: 'Truck', render: (t: Trip) => t.truck?.plateNumber ?? '—' } as Column<Trip>,
      { key: 'driver', header: 'Driver', render: (t: Trip) => t.driver?.fullName ?? '—' } as Column<Trip>,
    ]),
    { key: 'status', header: 'Status', render: (t) => <StatusBadge status={t.status} /> },
    { key: 'createdAt', header: 'Date', render: (t) => formatDate(t.createdAt) },
  ];

  return (
    <div className="flex flex-col h-full">
      <TopBar title="Trips" />
      <div className="flex-1 p-4 sm:p-6 overflow-auto space-y-6">
        <PageHeader
          title={isClient ? 'My Shipments' : 'Trips'}
          subtitle={isClient ? 'Track your fuel cargo in real time' : 'Manage all fuel transport trips'}
          actions={
            (user?.role === 'ADMIN' || user?.role === 'PARTNER') && (
              <Link href="/trips/new">
                <Button className="bg-brand-500 hover:bg-brand-600">
                  <Plus className="mr-2 h-4 w-4" /> New Trip
                </Button>
              </Link>
            )
          }
        />

        {isClient ? (
          /* CLIENT stats — cargo tracking only, no revenue */
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <StatCard
              title="Active Shipments"
              value={stats.assigned + stats.inTransit}
              subtitle="Assigned or in transit"
              icon={Truck}
              iconBg="bg-amber-50 dark:bg-amber-500/[0.12]"
              iconColor="text-amber-600"
            />
            <StatCard
              title="In Transit"
              value={stats.inTransit}
              subtitle="Currently on the road"
              icon={Navigation}
              iconBg="bg-blue-50 dark:bg-blue-500/[0.12]"
              iconColor="text-blue-600"
            />
            <StatCard
              title="Delivered"
              value={stats.delivered}
              subtitle="Arrived, pending confirmation"
              icon={PackageCheck}
              iconBg="bg-violet-50 dark:bg-violet-500/[0.12]"
              iconColor="text-violet-600"
            />
            <StatCard
              title="Total Volume"
              value={formatLitres(stats.totalVol)}
              subtitle="All your shipments (20°C)"
              icon={Droplets}
              iconBg="bg-cyan-50"
              iconColor="text-cyan-600"
            />
          </div>
        ) : (
          /* ADMIN / PARTNER stats */
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <StatCard
              title="Assigned"
              value={stats.assigned}
              subtitle="Awaiting departure"
              icon={Truck}
              iconBg="bg-amber-50 dark:bg-amber-500/[0.12]"
              iconColor="text-amber-600"
            />
            <StatCard
              title="In Transit"
              value={stats.inTransit}
              subtitle="On the road now"
              icon={Navigation}
              iconBg="bg-blue-50 dark:bg-blue-500/[0.12]"
              iconColor="text-blue-600"
            />
            <StatCard
              title="Delivered"
              value={stats.delivered}
              subtitle="Pending closure"
              icon={PackageCheck}
              iconBg="bg-violet-50 dark:bg-violet-500/[0.12]"
              iconColor="text-violet-600"
            />
            <StatCard
              title="Closed This Month"
              value={stats.closedMonth}
              subtitle="Revenue confirmed"
              icon={CheckCircle2}
              iconBg="bg-emerald-50 dark:bg-emerald-500/[0.12]"
              iconColor="text-emerald-600"
            />
            <StatCard
              title="Total Volume"
              value={`${(stats.totalVol / 1_000_000).toFixed(2)}M L`}
              subtitle="All trips (20°C)"
              icon={Droplets}
              iconBg="bg-cyan-50"
              iconColor="text-cyan-600"
            />
            <StatCard
              title="Total Revenue"
              value={formatCurrency(stats.totalRev)}
              subtitle="Closed trips (USD)"
              icon={DollarSign}
              iconBg="bg-brand-50 dark:bg-brand-500/[0.12]"
              iconColor="text-brand-600 dark:text-brand-300"
            />
          </div>
        )}

        <DataTable
          data={filtered as unknown as Record<string, unknown>[]}
          columns={columns}
          loading={isLoading}
          searchable
          searchPlaceholder="Search trips, trucks, clients..."
          searchKeys={['tripCode', 'loadingLocation', 'productType'] as never[]}
          onRowClick={(row) => router.push(`/trips/${(row as unknown as Trip).id}`)}
          actions={
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? 'ALL')}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUSES.map(s => <SelectItem key={s} value={s}>{s === 'ALL' ? 'All Statuses' : s.replace(/_/g, ' ')}</SelectItem>)}
              </SelectContent>
            </Select>
          }
        />
      </div>
    </div>
  );
}
