'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { Partner, Truck, Driver } from '@/lib/types';
import { DataTable, Column } from '@/components/shared/DataTable';
import { StatCard } from '@/components/shared/StatCard';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PageHeader } from '@/components/shared/PageHeader';
import { TopBar } from '@/components/shared/TopBar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Plus, Pencil, Trash2, Handshake, TruckIcon, Users, Gauge, Fuel, Ban } from 'lucide-react';
import { toast } from 'sonner';
import { useAlert } from '@/contexts/AlertContext';
import { formatDate } from '@/lib/format';

function PartnerForm({ partner, onClose }: { partner?: Partner; onClose: () => void }) {
  const qc = useQueryClient();
  const alert = useAlert();
  const [form, setForm] = useState({
    name: partner?.name ?? '',
    contactPerson: partner?.contactPerson ?? '',
    phone: partner?.phone ?? '',
    email: partner?.email ?? '',
    userPassword: '',
    canRequestFuel: partner?.canRequestFuel ?? false,
    transportRatePerL: partner?.transportRatePerL != null ? String(partner.transportRatePerL) : '',
    productRatePerL: partner?.productRatePerL != null ? String(partner.productRatePerL) : '',
    allowableLossPercent: partner?.allowableLossPercent != null ? String(partner.allowableLossPercent) : '',
  });

  const mutation = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = {
        name: form.name,
        contactPerson: form.contactPerson,
        phone: form.phone,
        email: form.email,
        canRequestFuel: form.canRequestFuel,
      };
      if (form.transportRatePerL.trim() !== '') payload.transportRatePerL = Number(form.transportRatePerL);
      if (form.productRatePerL.trim() !== '') payload.productRatePerL = Number(form.productRatePerL);
      if (form.allowableLossPercent.trim() !== '') payload.allowableLossPercent = Number(form.allowableLossPercent);
      if (!partner && form.userPassword) payload.userPassword = form.userPassword;
      if (partner) { const { data } = await api.put(`/partners/${partner.id}`, payload); return data.data; }
      const { data } = await api.post('/partners', payload); return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['partners'] });
      onClose();
      if (partner) toast.success('Partner updated');
      else alert.success('Partner created', 'Partner registered and ready to assign trucks and drivers.');
    },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Error');
    },
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2 col-span-2">
          <Label>Company Name *</Label>
          <Input value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Partner Company Ltd" />
        </div>
        <div className="space-y-2">
          <Label>Contact Person *</Label>
          <Input value={form.contactPerson} onChange={(e) => setForm(f => ({ ...f, contactPerson: e.target.value }))} placeholder="John Doe" />
        </div>
        <div className="space-y-2">
          <Label>Phone *</Label>
          <Input value={form.phone} onChange={(e) => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="+250 700 000000" />
        </div>
        <div className="space-y-2 col-span-2">
          <Label>Email *</Label>
          <Input type="email" value={form.email} onChange={(e) => setForm(f => ({ ...f, email: e.target.value }))} placeholder="partner@example.com" />
        </div>
        {!partner && (
          <div className="space-y-2 col-span-2">
            <Label>Portal Password (optional)</Label>
            <Input type="password" value={form.userPassword} onChange={(e) => setForm(f => ({ ...f, userPassword: e.target.value }))} placeholder="Min 8 characters" />
          </div>
        )}
        <div className="col-span-2 flex items-start gap-3 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.03] p-3">
          <input
            id="canRequestFuel"
            type="checkbox"
            className="mt-1 h-4 w-4 rounded border-slate-300 text-brand-600 dark:text-brand-300 focus:ring-red-500"
            checked={form.canRequestFuel}
            onChange={(e) => setForm(f => ({ ...f, canRequestFuel: e.target.checked }))}
          />
          <label htmlFor="canRequestFuel" className="text-sm cursor-pointer">
            <span className="font-semibold text-slate-800 dark:text-gray-100">Allow partner to request fuel</span>
            <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">When enabled, this partner can submit fuel requests for their trucks (subject to admin approval).</p>
          </label>
        </div>

        <div className="col-span-2 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-gray-800 p-4 space-y-3">
          <div>
            <h4 className="text-sm font-semibold text-slate-800 dark:text-gray-100">Financial Configuration</h4>
            <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">Per-partner rates and tolerances. Used to auto-fill trip pricing on creation.</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Transport Rate (USD/L)</Label>
              <Input
                type="number"
                step="0.0001"
                min="0"
                value={form.transportRatePerL}
                onChange={(e) => setForm(f => ({ ...f, transportRatePerL: e.target.value }))}
                placeholder="0.0500"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Product Rate (USD/L)</Label>
              <Input
                type="number"
                step="0.0001"
                min="0"
                value={form.productRatePerL}
                onChange={(e) => setForm(f => ({ ...f, productRatePerL: e.target.value }))}
                placeholder="1.2000"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Allowable Loss (%)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={form.allowableLossPercent}
                onChange={(e) => setForm(f => ({ ...f, allowableLossPercent: e.target.value }))}
                placeholder="0.30"
              />
            </div>
          </div>
        </div>
      </div>
      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button className="bg-brand-500 hover:bg-brand-600" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
          {partner ? 'Update' : 'Create'}
        </Button>
      </div>
    </div>
  );
}

export default function PartnersPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Partner | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<Partner | undefined>();

  const { data: partners = [], isLoading } = useQuery<Partner[]>({
    queryKey: ['partners'],
    queryFn: async () => { const { data } = await api.get('/partners'); return data.data; },
  });

  const { data: trucks = [] } = useQuery<Truck[]>({
    queryKey: ['trucks'],
    queryFn: async () => { const { data } = await api.get('/trucks'); return data.data; },
  });

  const { data: drivers = [] } = useQuery<Driver[]>({
    queryKey: ['drivers'],
    queryFn: async () => { const { data } = await api.get('/drivers'); return data.data; },
  });

  const stats = useMemo(() => {
    const totalPartners = partners.length;
    const totalTrucks   = trucks.length;
    const totalDrivers  = drivers.length;
    const avgTrucksPerPartner = totalPartners > 0 ? (totalTrucks / totalPartners).toFixed(1) : '0';
    return { totalPartners, totalTrucks, totalDrivers, avgTrucksPerPartner };
  }, [partners, trucks, drivers]);

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => { await api.delete(`/partners/${id}`); },
    onSuccess: () => { toast.success('Partner deleted'); qc.invalidateQueries({ queryKey: ['partners'] }); },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Delete failed');
    },
  });

  const toggleFuelMutation = useMutation({
    mutationFn: async ({ id, canRequestFuel }: { id: string; canRequestFuel: boolean }) => {
      await api.put(`/partners/${id}`, { canRequestFuel });
    },
    onSuccess: (_data, vars) => {
      toast.success(vars.canRequestFuel ? 'Fuel request authority granted' : 'Fuel request authority revoked');
      qc.invalidateQueries({ queryKey: ['partners'] });
    },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Update failed');
    },
  });

  const columns: Column<Partner>[] = [
    { key: 'name', header: 'Company', render: (p) => <span className="font-medium">{p.name}</span> },
    { key: 'contactPerson', header: 'Contact' },
    { key: 'phone', header: 'Phone' },
    { key: 'email', header: 'Email' },
    {
      key: 'fleet',
      header: 'Fleet',
      render: (p) => {
        const count = trucks.filter(t => t.partnerId === p.id).length;
        return <span className="font-semibold text-slate-700 dark:text-gray-200">{count} truck{count !== 1 ? 's' : ''}</span>;
      },
    },
    {
      key: 'crew',
      header: 'Drivers',
      render: (p) => {
        const count = drivers.filter(d => d.partnerId === p.id).length;
        return <span className="font-semibold text-slate-700 dark:text-gray-200">{count} driver{count !== 1 ? 's' : ''}</span>;
      },
    },
    {
      key: 'fuelAccess',
      header: 'Fuel Access',
      render: (p) => (
        p.canRequestFuel ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-500/[0.12] text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Allowed
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-50 dark:bg-white/[0.03] text-slate-600 dark:text-gray-300 border border-slate-200 dark:border-white/[0.08]">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            Disabled
          </span>
        )
      ),
    },
    { key: 'createdAt', header: 'Joined', render: (p) => formatDate(p.createdAt) },
    {
      key: 'actions', header: '', render: (p) => (
        <div className="flex items-center gap-2 justify-end">
          {p.canRequestFuel ? (
            <Button
              variant="outline"
              size="sm"
              className="text-amber-700 border-amber-300 hover:bg-amber-50 dark:bg-amber-500/[0.12]"
              disabled={toggleFuelMutation.isPending}
              onClick={(e) => { e.stopPropagation(); toggleFuelMutation.mutate({ id: p.id, canRequestFuel: false }); }}
            >
              <Ban className="mr-1.5 h-3.5 w-3.5" /> Revoke Fuel
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="text-emerald-700 border-emerald-300 hover:bg-emerald-50 dark:bg-emerald-500/[0.12]"
              disabled={toggleFuelMutation.isPending}
              onClick={(e) => { e.stopPropagation(); toggleFuelMutation.mutate({ id: p.id, canRequestFuel: true }); }}
            >
              <Fuel className="mr-1.5 h-3.5 w-3.5" /> Grant Fuel
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); setEditing(p); setOpen(true); }}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit
          </Button>
          <Button variant="outline" size="sm" className="text-brand-600 dark:text-brand-300 border-brand-200 hover:bg-brand-50 dark:bg-brand-500/[0.12]" onClick={(e) => { e.stopPropagation(); setDeleteTarget(p); }}>
            <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Delete
          </Button>
        </div>
      )
    },
  ];

  return (
    <div className="flex flex-col h-full">
      <TopBar title="Partners" />
      <div className="flex-1 p-4 sm:p-6 overflow-auto space-y-6">
        <PageHeader
          title="Partners"
          subtitle="Manage transport partners"
          actions={
            <Button className="bg-brand-500 hover:bg-brand-600" onClick={() => { setEditing(undefined); setOpen(true); }}>
              <Plus className="mr-2 h-4 w-4" /> Add Partner
            </Button>
          }
        />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard
            title="Total Partners"
            value={stats.totalPartners}
            subtitle="Transport companies"
            icon={Handshake}
            iconBg="bg-blue-50 dark:bg-blue-500/[0.12]"
            iconColor="text-blue-600"
          />
          <StatCard
            title="Total Trucks"
            value={stats.totalTrucks}
            subtitle="Combined fleet size"
            icon={TruckIcon}
            iconBg="bg-amber-50 dark:bg-amber-500/[0.12]"
            iconColor="text-amber-600"
          />
          <StatCard
            title="Total Drivers"
            value={stats.totalDrivers}
            subtitle="Across all partners"
            icon={Users}
            iconBg="bg-emerald-50 dark:bg-emerald-500/[0.12]"
            iconColor="text-emerald-600"
          />
          <StatCard
            title="Avg Fleet / Partner"
            value={stats.avgTrucksPerPartner}
            subtitle="Trucks per partner"
            icon={Gauge}
            iconBg="bg-violet-50 dark:bg-violet-500/[0.12]"
            iconColor="text-violet-600"
          />
        </div>

        <DataTable
          data={partners as unknown as Record<string, unknown>[]}
          columns={columns}
          loading={isLoading}
          searchable
          searchKeys={['name', 'contactPerson', 'email'] as never[]}
          searchPlaceholder="Search partners..."
        />
      </div>
      <Dialog open={open} onOpenChange={(v) => { if (!v) { setOpen(false); setEditing(undefined); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit Partner' : 'Add Partner'}</DialogTitle></DialogHeader>
          <PartnerForm partner={editing} onClose={() => { setOpen(false); setEditing(undefined); }} />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => { if (!v) setDeleteTarget(undefined); }}
        title="Delete partner?"
        description={`${deleteTarget?.name} and all associated data will be permanently removed.`}
        confirmLabel="Delete Partner"
        loading={deleteMutation.isPending}
        onConfirm={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(undefined) }); }}
      />
    </div>
  );
}
