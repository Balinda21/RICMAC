'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/axios';
import { Trip } from '@/lib/types';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { TopBar } from '@/components/shared/TopBar';
import { PageHeader } from '@/components/shared/PageHeader';
import { DataTable, Column } from '@/components/shared/DataTable';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts';
import { formatDate, formatLitres, formatCurrency, formatNumber } from '@/lib/format';
import { Download } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { SubmissionsView } from '@/components/reports/SubmissionsView';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const COLORS = ['#DC2626', '#EAB308', '#991B1B', '#16a34a', '#2563eb', '#9333ea'];

function MonthlyReport() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const { data, isLoading } = useQuery({
    queryKey: ['report-monthly', month, year],
    queryFn: async () => {
      const { data } = await api.get(`/reports/monthly-transport?month=${month}&year=${year}`);
      return data.data;
    },
  });

  const trips: Trip[] = data?.trips ?? [];
  const summary = data?.summary ?? {};

  type MonthRow = Record<string, unknown>;
  const columns: Column<MonthRow>[] = [
    { key: 'tripCode', header: 'Trip Code', render: (t) => <span className="font-mono">{t.tripCode as string}</span> },
    { key: 'truck', header: 'Truck', render: (t) => t.truck as string ?? '—' },
    { key: 'driver', header: 'Driver', render: (t) => t.driver as string ?? '—' },
    { key: 'product', header: 'Product', render: (t) => t.product as string ?? '—' },
    { key: 'vol20cLitres', header: 'Loaded (L)', render: (t) => formatNumber(t.vol20cLitres as number, 0) },
    { key: 'offloadingQty', header: 'Delivered (L)', render: (t) => t.offloadingQty ? formatNumber(t.offloadingQty as number, 0) : '—' },
    { key: 'excessLossL', header: 'Excess Loss (L)', render: (t) => t.excessLossL != null ? <span className={Number(t.excessLossL) > 0 ? 'text-brand-600 dark:text-brand-300' : 'text-green-600'}>{formatNumber(t.excessLossL as number)}</span> : '—' },
    { key: 'amountToPayUSD', header: 'Amount (USD)', render: (t) => t.amountToPayUSD ? formatCurrency(t.amountToPayUSD as number) : '—' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="space-y-1"><Label>Month</Label>
          <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>{MONTHS.map((m, i) => <SelectItem key={i+1} value={String(i+1)}>{m}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1"><Label>Year</Label>
          <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
            <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
            <SelectContent>
              {[2023, 2024, 2025, 2026].map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Summary cards */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total Trips</p><p className="text-2xl font-bold">{summary.totalTrips ?? 0}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Litres Loaded</p><p className="text-2xl font-bold">{formatNumber(summary.totalVol20c ?? 0, 0)}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Litres Delivered</p><p className="text-2xl font-bold">{formatNumber(summary.totalOffloading ?? 0, 0)}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Revenue (USD)</p><p className="text-2xl font-bold text-green-700">{formatCurrency(summary.totalUSD ?? 0)}</p></CardContent></Card>
        </div>
      )}

      <DataTable
        data={trips as unknown as Record<string, unknown>[]}
        columns={columns}
        loading={isLoading}
        searchable={false}
        emptyMessage={`No trips in ${MONTHS[month - 1]} ${year}`}
      />
    </div>
  );
}

function RevenueReport() {
  const [year, setYear] = useState(new Date().getFullYear());

  const { data, isLoading } = useQuery({
    queryKey: ['report-revenue', year],
    queryFn: async () => {
      const startDate = `${year}-01-01T00:00:00.000Z`;
      const endDate = `${year}-12-31T23:59:59.999Z`;
      const { data } = await api.get(`/reports/revenue?startDate=${startDate}&endDate=${endDate}`);
      return data.data;
    },
  });

  const chartData = data?.monthly ?? [];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Label>Year</Label>
        <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
          <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
          <SelectContent>{[2023, 2024, 2025, 2026].map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-sm">Monthly Revenue (USD)</CardTitle></CardHeader>
          <CardContent>
            {!isLoading && chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v) => [`$${Number(v).toLocaleString()}`, 'Revenue']} />
                  <Bar dataKey="revenue" fill="#DC2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">No data</div>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Revenue by Partner</CardTitle></CardHeader>
          <CardContent>
            {!isLoading && data?.byPartner?.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={data.byPartner} dataKey="revenue" nameKey="partner" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}>
                    {data.byPartner.map((_: unknown, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => [`$${Number(v).toLocaleString()}`, 'Revenue']} />
                </PieChart>
              </ResponsiveContainer>
            ) : <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">No data</div>}
          </CardContent>
        </Card>
      </div>

      {data?.trips && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Closed Trips</CardTitle></CardHeader>
          <CardContent className="p-0">
            <DataTable
              data={(data.trips as Trip[]).map(t => ({
                ...t,
                truckPlate: t.truck?.plateNumber ?? '—',
                partnerName: t.truck?.partner?.name ?? '—',
              })) as unknown as Record<string, unknown>[]}
              columns={[
                { key: 'tripCode', header: 'Trip', render: (r) => <span className="font-mono">{r.tripCode as string}</span> },
                { key: 'truckPlate', header: 'Truck' },
                { key: 'partnerName', header: 'Partner' },
                { key: 'offloadingQty', header: 'Litres Delivered', render: (r) => formatNumber(r.offloadingQty as number, 0) },
                { key: 'amountToPayUSD', header: 'Revenue', render: (r) => formatCurrency(r.amountToPayUSD as number) },
                { key: 'closedAt', header: 'Closed', render: (r) => formatDate(r.closedAt as string) },
              ]}
              searchable={false}
              pageSize={15}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function LossAnalysis() {
  const [year, setYear] = useState(new Date().getFullYear());
  const { data, isLoading } = useQuery({
    queryKey: ['report-loss', year],
    queryFn: async () => {
      const startDate = `${year}-01-01T00:00:00.000Z`;
      const endDate = `${year}-12-31T23:59:59.999Z`;
      const { data } = await api.get(`/reports/loss-analysis?startDate=${startDate}&endDate=${endDate}`);
      return data.data;
    },
  });

  const trips: Trip[] = data?.trips ?? [];
  const tripsWithExcess = trips.filter(t => Number(t.excessLossL) > 0);

  return (
    <div className="space-y-6">
      <div className="space-y-1"><Label>Year</Label>
        <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
          <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
          <SelectContent>{[2023, 2024, 2025, 2026].map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total Closed Trips</p><p className="text-2xl font-bold">{trips.length}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Trips with Excess Loss</p><p className="text-2xl font-bold text-brand-600 dark:text-brand-300">{tripsWithExcess.length}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total Excess Loss (L)</p><p className="text-2xl font-bold">{formatNumber(trips.reduce((s, t) => s + Number(t.excessLossL ?? 0), 0), 0)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total Debit Amount</p><p className="text-2xl font-bold text-brand-600 dark:text-brand-300">{formatCurrency(trips.reduce((s, t) => s + Number(t.debitAmount ?? 0), 0))}</p></CardContent></Card>
      </div>

      <DataTable
        loading={isLoading}
        data={trips as unknown as Record<string, unknown>[]}
        columns={[
          { key: 'tripCode', header: 'Trip', render: (t) => <span className="font-mono">{(t as unknown as Trip).tripCode}</span> },
          { key: 'truck', header: 'Truck', render: (t) => (t as unknown as Trip).truck?.plateNumber ?? '—' },
          { key: 'vol20cLitres', header: 'Loaded', render: (t) => formatLitres((t as unknown as Trip).vol20cLitres) },
          { key: 'offloadingQty', header: 'Delivered', render: (t) => formatLitres((t as unknown as Trip).offloadingQty) },
          { key: 'allowableLossL', header: 'Allowable Loss', render: (t) => formatLitres((t as unknown as Trip).allowableLossL) },
          { key: 'excessLossL', header: 'Excess Loss', render: (t) => {
            const v = Number((t as unknown as Trip).excessLossL ?? 0);
            return <span className={v > 0 ? 'text-brand-600 dark:text-brand-300 font-medium' : 'text-green-600'}>{formatLitres(v)}</span>;
          }},
          { key: 'debitAmount', header: 'Debit', render: (t) => formatCurrency((t as unknown as Trip).debitAmount) },
        ]}
        searchable={false}
        pageSize={20}
      />
    </div>
  );
}

function FuelReport() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const { data, isLoading } = useQuery({
    queryKey: ['report-fuel', startDate, endDate],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      const { data } = await api.get(`/reports/fuel-consumption${params.toString() ? '?' + params : ''}`);
      return data.data;
    },
  });

  const events = data?.events ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="space-y-1"><Label>From</Label><Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-40" /></div>
        <div className="space-y-1"><Label>To</Label><Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-40" /></div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total Events</p><p className="text-2xl font-bold">{events.length}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total Litres</p><p className="text-2xl font-bold">{formatNumber(events.reduce((s: number, e: { litresFueled: number }) => s + Number(e.litresFueled), 0), 0)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total Cost</p><p className="text-2xl font-bold">{formatCurrency(events.reduce((s: number, e: { totalCost: number }) => s + Number(e.totalCost), 0))}</p></CardContent></Card>
      </div>

      <DataTable
        loading={isLoading}
        data={events}
        columns={[
          { key: 'date', header: 'Date', render: (e) => formatDate((e as { date: string }).date) },
          { key: 'truck', header: 'Truck', render: (e) => (e as { truck?: { plateNumber: string } }).truck?.plateNumber ?? '—' },
          { key: 'stationName', header: 'Station', render: (e) => (e as { stationName?: string }).stationName ?? '—' },
          { key: 'litresFueled', header: 'Litres', render: (e) => formatNumber((e as { litresFueled: number }).litresFueled, 0) },
          { key: 'pricePerLitre', header: 'Price/L', render: (e) => `$${(e as { pricePerLitre: number }).pricePerLitre}` },
          { key: 'totalCost', header: 'Total Cost', render: (e) => formatCurrency((e as { totalCost: number }).totalCost) },
          { key: 'netDueAmount', header: 'Net Due', render: (e) => (e as { netDueAmount?: number }).netDueAmount ? formatCurrency((e as { netDueAmount: number }).netDueAmount) : '—' },
        ]}
        searchable={false}
      />
    </div>
  );
}

export default function ReportsPage() {
  const { user } = useAuth();
  const role = user?.role;

  if (role === 'PARTNER') {
    return (
      <div className="flex flex-col h-full">
        <TopBar title="Reports" />
        <div className="flex-1 p-4 sm:p-6 overflow-auto">
          <PageHeader title="My Reports" subtitle="Create and submit reports for admin review" />
          <SubmissionsView role="PARTNER" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <TopBar title="Reports" />
      <div className="flex-1 p-4 sm:p-6 overflow-auto">
        <PageHeader title="Reports" subtitle="Financial and operational reports" />
        <Tabs defaultValue="review">
          <TabsList className="mb-6">
            <TabsTrigger value="review">Review Queue</TabsTrigger>
            <TabsTrigger value="monthly">Monthly Transport</TabsTrigger>
            <TabsTrigger value="revenue">Revenue</TabsTrigger>
            <TabsTrigger value="loss">Loss Analysis</TabsTrigger>
            <TabsTrigger value="fuel">Fuel Consumption</TabsTrigger>
          </TabsList>
          <TabsContent value="review"><SubmissionsView role="ADMIN" /></TabsContent>
          <TabsContent value="monthly"><MonthlyReport /></TabsContent>
          <TabsContent value="revenue"><RevenueReport /></TabsContent>
          <TabsContent value="loss"><LossAnalysis /></TabsContent>
          <TabsContent value="fuel"><FuelReport /></TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
