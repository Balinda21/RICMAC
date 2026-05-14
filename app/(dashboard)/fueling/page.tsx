'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { FuelingEvent, Truck, Driver } from '@/lib/types';
import { DataTable, Column } from '@/components/shared/DataTable';
import { StatCard } from '@/components/shared/StatCard';
import { PageHeader } from '@/components/shared/PageHeader';
import { TopBar } from '@/components/shared/TopBar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Plus, Pencil, Droplets, DollarSign, Receipt, TrendingDown } from 'lucide-react';
import { toast } from 'sonner';
import { useAlert } from '@/contexts/AlertContext';
import { formatDate, formatCurrency, formatNumber } from '@/lib/format';

function FuelForm({ event, onClose }: { event?: FuelingEvent; onClose: () => void }) {
  const qc = useQueryClient();
  const alert = useAlert();
  const [form, setForm] = useState({
    truckId: event?.truckId ?? '',
    driverId: event?.driverId ?? '',
    litresFueled: event?.litresFueled ?? '',
    pricePerLitre: event?.pricePerLitre ?? '',
    stationName: event?.stationName ?? '',
    invoiceNumber: event?.invoiceNumber ?? '',
    discountPerL: event?.discountPerL ?? '',
    date: event?.date ? event.date.slice(0, 10) : new Date().toISOString().slice(0, 10),
    notes: event?.notes ?? '',
  });

  const { data: trucks = [] } = useQuery<Truck[]>({
    queryKey: ['trucks'],
    queryFn: async () => { const { data } = await api.get('/trucks'); return data.data; },
  });
  const { data: drivers = [] } = useQuery<Driver[]>({
    queryKey: ['drivers'],
    queryFn: async () => { const { data } = await api.get('/drivers'); return data.data; },
  });

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = { ...form, litresFueled: Number(form.litresFueled), pricePerLitre: Number(form.pricePerLitre), discountPerL: form.discountPerL ? Number(form.discountPerL) : undefined };
      if (event) { const { data } = await api.put(`/fueling/${event.id}`, payload); return data.data; }
      const { data } = await api.post('/fueling', payload); return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fueling'] });
      onClose();
      if (event) toast.success('Updated');
      else alert.success('Fueling event recorded', 'Fueling event saved and linked to the truck.');
    },
    onError: (err: unknown) => { toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Error'); },
  });

  return (
    <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2"><Label>Truck *</Label>
          <Select value={form.truckId} onValueChange={(v) => setForm(f => ({ ...f, truckId: v ?? '' }))}>
            <SelectTrigger>
              <SelectValue>{form.truckId ? (trucks.find(t => t.id === form.truckId)?.plateNumber ?? 'Select truck') : <span className="text-muted-foreground">Select truck</span>}</SelectValue>
            </SelectTrigger>
            <SelectContent>{trucks.map(t => <SelectItem key={t.id} value={t.id}>{t.plateNumber}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-2"><Label>Driver</Label>
          <Select value={form.driverId} onValueChange={(v) => setForm(f => ({ ...f, driverId: v ?? '' }))}>
            <SelectTrigger>
              <SelectValue>{form.driverId ? (drivers.find(d => d.id === form.driverId)?.fullName ?? 'Select driver') : <span className="text-muted-foreground">Select driver</span>}</SelectValue>
            </SelectTrigger>
            <SelectContent>{drivers.map(d => <SelectItem key={d.id} value={d.id}>{d.fullName}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-2"><Label>Litres Fueled *</Label><Input type="number" step="0.01" value={form.litresFueled} onChange={(e) => setForm(f => ({ ...f, litresFueled: e.target.value }))} /></div>
        <div className="space-y-2"><Label>Price per Litre *</Label><Input type="number" step="0.0001" value={form.pricePerLitre} onChange={(e) => setForm(f => ({ ...f, pricePerLitre: e.target.value }))} /></div>
        <div className="space-y-2"><Label>Station Name</Label><Input value={form.stationName} onChange={(e) => setForm(f => ({ ...f, stationName: e.target.value }))} /></div>
        <div className="space-y-2"><Label>Invoice #</Label><Input value={form.invoiceNumber} onChange={(e) => setForm(f => ({ ...f, invoiceNumber: e.target.value }))} /></div>
        <div className="space-y-2"><Label>Discount per Litre</Label><Input type="number" step="0.0001" value={form.discountPerL} onChange={(e) => setForm(f => ({ ...f, discountPerL: e.target.value }))} /></div>
        <div className="space-y-2"><Label>Date *</Label><Input type="date" value={form.date} onChange={(e) => setForm(f => ({ ...f, date: e.target.value }))} /></div>
        <div className="space-y-2 col-span-2"><Label>Notes</Label><Textarea value={form.notes} onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} /></div>
      </div>
      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button className="bg-brand-500 hover:bg-brand-600" onClick={() => mutation.mutate()} disabled={mutation.isPending}>{event ? 'Update' : 'Create'}</Button>
      </div>
    </div>
  );
}

export default function FuelingPage() {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<FuelingEvent | undefined>();
  const { data: events = [], isLoading } = useQuery<FuelingEvent[]>({
    queryKey: ['fueling'],
    queryFn: async () => { const { data } = await api.get('/fueling'); return data.data; },
  });

  const stats = useMemo(() => {
    const totalEvents = events.length;
    const totalLitres = events.reduce((s, e) => s + Number(e.litresFueled), 0);
    const totalCost   = events.reduce((s, e) => s + Number(e.totalCost), 0);
    const totalNet    = events.reduce((s, e) => s + Number(e.netDueAmount ?? e.totalCost), 0);
    const avgPrice    = totalLitres > 0
      ? events.reduce((s, e) => s + Number(e.pricePerLitre) * Number(e.litresFueled), 0) / totalLitres
      : 0;
    const totalDiscount = totalCost - totalNet;
    return { totalEvents, totalLitres, totalCost, totalNet, avgPrice, totalDiscount };
  }, [events]);

  const columns: Column<FuelingEvent>[] = [
    { key: 'date', header: 'Date', render: (e) => formatDate(e.date) },
    { key: 'truck', header: 'Truck', render: (e) => e.truck?.plateNumber ?? '—' },
    { key: 'driver', header: 'Driver', render: (e) => e.driver?.fullName ?? '—' },
    { key: 'stationName', header: 'Station', render: (e) => e.stationName ?? '—' },
    { key: 'litresFueled', header: 'Litres', render: (e) => `${formatNumber(e.litresFueled, 0)} L` },
    { key: 'pricePerLitre', header: 'Price/L', render: (e) => `$${e.pricePerLitre}` },
    { key: 'totalCost', header: 'Total', render: (e) => formatCurrency(e.totalCost) },
    { key: 'netDueAmount', header: 'Net Due', render: (e) => e.netDueAmount ? formatCurrency(e.netDueAmount) : '—' },
    { key: 'invoiceNumber', header: 'Invoice #', render: (e) => e.invoiceNumber ?? '—' },
    { key: 'actions', header: '', render: (e) => (
      <Button variant="ghost" size="sm" onClick={(ev) => { ev.stopPropagation(); setEditing(e); setOpen(true); }}>
        <Pencil className="h-4 w-4" />
      </Button>
    )},
  ];

  return (
    <div className="flex flex-col h-full">
      <TopBar title="Fueling" />
      <div className="flex-1 p-4 sm:p-6 overflow-auto space-y-6">
        <PageHeader title="Fueling Events" subtitle="Track fuel consumption" actions={
          <Button className="bg-brand-500 hover:bg-brand-600" onClick={() => { setEditing(undefined); setOpen(true); }}>
            <Plus className="mr-2 h-4 w-4" /> Add Fueling
          </Button>
        } />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard
            title="Total Events"
            value={stats.totalEvents}
            subtitle="All fueling records"
            icon={Receipt}
            iconBg="bg-slate-100 dark:bg-white/[0.06]"
            iconColor="text-slate-600 dark:text-gray-300"
          />
          <StatCard
            title="Total Litres"
            value={`${formatNumber(stats.totalLitres, 0)} L`}
            subtitle="Cumulative fuel dispensed"
            icon={Droplets}
            iconBg="bg-blue-50 dark:bg-blue-500/[0.12]"
            iconColor="text-blue-600"
          />
          <StatCard
            title="Gross Cost"
            value={formatCurrency(stats.totalCost)}
            subtitle="Before discounts"
            icon={DollarSign}
            iconBg="bg-brand-50 dark:bg-brand-500/[0.12]"
            iconColor="text-brand-600 dark:text-brand-300"
          />
          <StatCard
            title="Avg Price / L"
            value={`$${stats.avgPrice.toFixed(4)}`}
            subtitle="Weighted average"
            icon={TrendingDown}
            iconBg="bg-emerald-50 dark:bg-emerald-500/[0.12]"
            iconColor="text-emerald-600"
          />
        </div>

        <DataTable data={events as unknown as Record<string, unknown>[]} columns={columns} loading={isLoading} searchable searchKeys={['stationName', 'invoiceNumber'] as never[]} searchPlaceholder="Search fueling events..." />
      </div>
      <Dialog open={open} onOpenChange={(v) => { if (!v) { setOpen(false); setEditing(undefined); } }}>
        <DialogContent className="max-w-lg"><DialogHeader><DialogTitle>{editing ? 'Edit Fueling Event' : 'Add Fueling Event'}</DialogTitle></DialogHeader>
          <FuelForm event={editing} onClose={() => { setOpen(false); setEditing(undefined); }} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
