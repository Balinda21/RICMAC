'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { Driver, Partner, Truck } from '@/lib/types';
import { DataTable, Column } from '@/components/shared/DataTable';
import { StatCard } from '@/components/shared/StatCard';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PageHeader } from '@/components/shared/PageHeader';
import { TopBar } from '@/components/shared/TopBar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Pencil, Trash2, Users, Building2, UserCheck, CalendarPlus } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { useAlert } from '@/contexts/AlertContext';
import { formatDate } from '@/lib/format';

function DriverForm({ driver, onClose }: { driver?: Driver; onClose: () => void }) {
  const qc = useQueryClient();
  const alert = useAlert();
  const { user } = useAuth();
  const [form, setForm] = useState({
    fullName: driver?.fullName ?? '',
    phone: driver?.phone ?? '',
    partnerId: driver?.partnerId ?? '',
    truckId: driver?.truckId ?? '',
    userEmail: '',
    userPassword: '',
  });

  const { data: partners = [] } = useQuery<Partner[]>({
    queryKey: ['partners'],
    queryFn: async () => { const { data } = await api.get('/partners'); return data.data; },
    enabled: user?.role === 'ADMIN',
  });

  const { data: trucks = [] } = useQuery<Truck[]>({
    queryKey: ['trucks'],
    queryFn: async () => { const { data } = await api.get('/trucks'); return data.data; },
  });

  // ADMIN: filter trucks to selected partner. PARTNER: backend already scopes to own trucks.
  const availableTrucks = useMemo(() => {
    if (user?.role === 'ADMIN' && form.partnerId) {
      return trucks.filter(t => t.partnerId === form.partnerId);
    }
    return trucks;
  }, [trucks, form.partnerId, user?.role]);

  const mutation = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = { fullName: form.fullName, phone: form.phone, partnerId: form.partnerId };
      if (form.truckId) payload.truckId = form.truckId;
      else if (driver) payload.truckId = null;
      if (!driver && form.userEmail) { payload.userEmail = form.userEmail; payload.userPassword = form.userPassword; }
      if (driver) { const { data } = await api.put(`/drivers/${driver.id}`, payload); return data.data; }
      const { data } = await api.post('/drivers', payload); return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['drivers'] });
      onClose();
      if (driver) toast.success('Driver updated');
      else alert.success('Driver created', 'Driver added and ready to be assigned to a truck.');
    },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Error');
    },
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2 col-span-2">
          <Label>Full Name *</Label>
          <Input value={form.fullName} onChange={(e) => setForm(f => ({ ...f, fullName: e.target.value }))} placeholder="John Doe" />
        </div>
        <div className="space-y-2">
          <Label>Phone *</Label>
          <Input value={form.phone} onChange={(e) => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="+250 700 000000" />
        </div>
        {user?.role === 'ADMIN' && (
          <div className="space-y-2">
            <Label>Partner *</Label>
            <Select value={form.partnerId} onValueChange={(v) => setForm(f => ({ ...f, partnerId: v ?? '', truckId: '' }))}>
              <SelectTrigger>
                <SelectValue>{form.partnerId ? (partners.find(p => p.id === form.partnerId)?.name ?? 'Select partner') : <span className="text-muted-foreground">Select partner</span>}</SelectValue>
              </SelectTrigger>
              <SelectContent>{partners.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        )}
        <div className="space-y-2">
          <Label>Assigned Truck</Label>
          <Select
            value={form.truckId || 'NONE'}
            onValueChange={(v) => setForm(f => ({ ...f, truckId: v === 'NONE' ? '' : (v ?? '') }))}
            disabled={user?.role === 'ADMIN' && !form.partnerId}
          >
            <SelectTrigger>
              <SelectValue>
                {form.truckId
                  ? (availableTrucks.find(t => t.id === form.truckId)?.plateNumber ?? 'Select truck')
                  : (user?.role === 'ADMIN' && !form.partnerId
                      ? <span className="text-muted-foreground">Pick partner first</span>
                      : <span className="text-muted-foreground">Unassigned</span>)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="NONE">Unassigned</SelectItem>
              {availableTrucks.map(t => (
                <SelectItem key={t.id} value={t.id}>
                  {t.plateNumber}{t.trailerPlate ? ` / ${t.trailerPlate}` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {!driver && (
          <>
            <div className="space-y-2">
              <Label>Login Email (optional)</Label>
              <Input type="email" value={form.userEmail} onChange={(e) => setForm(f => ({ ...f, userEmail: e.target.value }))} placeholder="driver@example.com" />
            </div>
            <div className="space-y-2">
              <Label>Login Password</Label>
              <Input type="password" value={form.userPassword} onChange={(e) => setForm(f => ({ ...f, userPassword: e.target.value }))} placeholder="Min 8 chars" />
            </div>
          </>
        )}
      </div>
      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button className="bg-brand-500 hover:bg-brand-600" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
          {driver ? 'Update' : 'Create'}
        </Button>
      </div>
    </div>
  );
}

export default function DriversPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Driver | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<Driver | undefined>();

  const { data: drivers = [], isLoading } = useQuery<Driver[]>({
    queryKey: ['drivers'],
    queryFn: async () => { const { data } = await api.get('/drivers'); return data.data; },
  });

  const stats = useMemo(() => {
    const total        = drivers.length;
    const partners     = new Set(drivers.map(d => d.partnerId)).size;
    const avgPerPartner = partners > 0 ? (total / partners).toFixed(1) : '0';
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentlyAdded = drivers.filter(d => new Date(d.createdAt) >= thirtyDaysAgo).length;
    return { total, partners, avgPerPartner, recentlyAdded };
  }, [drivers]);

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => { await api.delete(`/drivers/${id}`); },
    onSuccess: () => { toast.success('Driver deleted'); qc.invalidateQueries({ queryKey: ['drivers'] }); },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Delete failed');
    },
  });

  const columns: Column<Driver>[] = [
    { key: 'fullName', header: 'Name', render: (d) => <span className="font-medium">{d.fullName}</span> },
    { key: 'phone', header: 'Phone' },
    { key: 'partner', header: 'Partner', render: (d) => d.partner?.name ?? '—' },
    {
      key: 'truck',
      header: 'Truck',
      render: (d) => d.truck?.plateNumber
        ? <span className="font-mono text-xs">{d.truck.plateNumber}</span>
        : <span className="text-slate-400 dark:text-gray-500">—</span>,
    },
    { key: 'createdAt', header: 'Added', render: (d) => formatDate(d.createdAt) },
    {
      key: 'actions', header: '', render: (d) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setEditing(d); setOpen(true); }}>
            <Pencil className="h-4 w-4" />
          </Button>
          {(user?.role === 'ADMIN' || user?.role === 'PARTNER') && (
            <Button variant="ghost" size="sm" className="text-brand-600 dark:text-brand-300" onClick={(e) => { e.stopPropagation(); setDeleteTarget(d); }}>
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      )
    },
  ];

  return (
    <div className="flex flex-col h-full">
      <TopBar title="Drivers" />
      <div className="flex-1 p-4 sm:p-6 overflow-auto space-y-6">
        <PageHeader
          title="Drivers"
          subtitle="Manage drivers"
          actions={
            user?.role !== 'DRIVER' && (
              <Button className="bg-brand-500 hover:bg-brand-600" onClick={() => { setEditing(undefined); setOpen(true); }}>
                <Plus className="mr-2 h-4 w-4" /> Add Driver
              </Button>
            )
          }
        />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard
            title="Total Drivers"
            value={stats.total}
            subtitle="Registered in system"
            icon={Users}
            iconBg="bg-blue-50 dark:bg-blue-500/[0.12]"
            iconColor="text-blue-600"
          />
          <StatCard
            title="Partners Covered"
            value={stats.partners}
            subtitle="Distinct transport partners"
            icon={Building2}
            iconBg="bg-violet-50 dark:bg-violet-500/[0.12]"
            iconColor="text-violet-600"
          />
          <StatCard
            title="Avg per Partner"
            value={stats.avgPerPartner}
            subtitle="Drivers per partner"
            icon={UserCheck}
            iconBg="bg-emerald-50 dark:bg-emerald-500/[0.12]"
            iconColor="text-emerald-600"
          />
          <StatCard
            title="Added This Month"
            value={stats.recentlyAdded}
            subtitle="Last 30 days"
            icon={CalendarPlus}
            iconBg="bg-amber-50 dark:bg-amber-500/[0.12]"
            iconColor="text-amber-600"
          />
        </div>

        <DataTable
          data={drivers as unknown as Record<string, unknown>[]}
          columns={columns}
          loading={isLoading}
          searchable
          searchKeys={['fullName', 'phone'] as never[]}
          searchPlaceholder="Search drivers..."
        />
      </div>
      <Dialog open={open} onOpenChange={(v) => { if (!v) { setOpen(false); setEditing(undefined); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit Driver' : 'Add Driver'}</DialogTitle></DialogHeader>
          <DriverForm driver={editing} onClose={() => { setOpen(false); setEditing(undefined); }} />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => { if (!v) setDeleteTarget(undefined); }}
        title="Delete driver?"
        description={`${deleteTarget?.fullName} will be permanently removed. This cannot be undone.`}
        confirmLabel="Delete Driver"
        loading={deleteMutation.isPending}
        onConfirm={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(undefined) }); }}
      />
    </div>
  );
}
