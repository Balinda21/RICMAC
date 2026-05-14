'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { Truck, Partner } from '@/lib/types';
import { DataTable, Column } from '@/components/shared/DataTable';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { StatCard } from '@/components/shared/StatCard';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { FuelRequestDialog } from '@/components/shared/FuelRequestDialog';
import { PageHeader } from '@/components/shared/PageHeader';
import { TopBar } from '@/components/shared/TopBar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Pencil, Trash2, Truck as TruckIcon, CheckCircle2, Navigation, Wrench, Gauge, Check, X, Clock, Eye, FileText, ExternalLink, PowerOff, RotateCcw, Fuel } from 'lucide-react';
import { API_URL } from '@/lib/constants';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { useAlert } from '@/contexts/AlertContext';
import { formatDate } from '@/lib/format';
import { useQuery as usePartnersQuery } from '@tanstack/react-query';

function TruckForm({ truck, onClose }: { truck?: Truck; onClose: () => void }) {
  const qc = useQueryClient();
  const alert = useAlert();
  const { user } = useAuth();
  const isPartnerCreate = !truck && user?.role === 'PARTNER';

  const [form, setForm] = useState({
    plateNumber: truck?.plateNumber ?? '',
    trailerPlate: truck?.trailerPlate ?? '',
    capacityM3: truck?.capacityM3 ?? 33,
    capacityAGO: '',
    capacityPMS: '',
    volObsLitres: truck?.volObsLitres != null ? String(truck.volObsLitres) : '',
    partnerId: truck?.partnerId ?? '',
    status: truck?.status ?? 'AVAILABLE',
    // Driver fields (partner-create only)
    driverFullName: '',
    driverPhone: '',
    driverLicenseNumber: '',
    driverPassportNumber: '',
  });
  const [licenseDocument, setLicenseDocument] = useState<File | null>(null);
  const [yellowCard, setYellowCard] = useState<File | null>(null);
  const [passportDocument, setPassportDocument] = useState<File | null>(null);

  const { data: partners = [] } = usePartnersQuery<Partner[]>({
    queryKey: ['partners'],
    queryFn: async () => { const { data } = await api.get('/partners'); return data.data; },
    enabled: user?.role === 'ADMIN',
  });

  const mutation = useMutation({
    mutationFn: async () => {
      if (truck) { const { data } = await api.put(`/trucks/${truck.id}`, form); return data.data; }

      if (isPartnerCreate) {
        const fd = new FormData();
        fd.append('plateNumber', form.plateNumber);
        if (form.trailerPlate) fd.append('trailerPlate', form.trailerPlate);
        if (form.capacityAGO) fd.append('capacityAGO', form.capacityAGO);
        if (form.capacityPMS) fd.append('capacityPMS', form.capacityPMS);
        if (form.volObsLitres) fd.append('volObsLitres', form.volObsLitres);
        fd.append('driverFullName', form.driverFullName);
        fd.append('driverPhone', form.driverPhone);
        if (form.driverLicenseNumber) fd.append('driverLicenseNumber', form.driverLicenseNumber);
        if (form.driverPassportNumber) fd.append('driverPassportNumber', form.driverPassportNumber);
        if (licenseDocument) fd.append('licenseDocument', licenseDocument);
        if (yellowCard) fd.append('yellowCard', yellowCard);
        if (passportDocument) fd.append('passportDocument', passportDocument);
        const { data } = await api.post('/trucks', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        return data.data;
      }

      // Admin create — JSON
      const { data } = await api.post('/trucks', {
        plateNumber: form.plateNumber,
        trailerPlate: form.trailerPlate || undefined,
        capacityM3: form.capacityM3,
        volObsLitres: form.volObsLitres ? Number(form.volObsLitres) : undefined,
        partnerId: form.partnerId,
        status: form.status,
      });
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trucks'] });
      onClose();
      if (truck) {
        toast.success('Truck updated');
      } else if (isPartnerCreate) {
        alert.info(
          'Truck submitted',
          'Truck submitted for admin approval. You will be notified once reviewed.',
        );
      } else {
        alert.success('Truck created', 'Truck added to fleet and ready to be assigned.');
      }
    },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Error');
    },
  });

  const canSubmit = isPartnerCreate
    ? form.plateNumber.trim() !== '' && form.driverFullName.trim() !== '' && form.driverPhone.trim() !== '' && (Number(form.capacityAGO) > 0 || Number(form.capacityPMS) > 0)
    : form.plateNumber.trim() !== '';

  return (
    <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Plate Number *</Label>
          <Input value={form.plateNumber} onChange={(e) => setForm(f => ({ ...f, plateNumber: e.target.value }))} placeholder="RAA 001 A" />
        </div>
        <div className="space-y-2">
          <Label>Trailer Plate</Label>
          <Input value={form.trailerPlate} onChange={(e) => setForm(f => ({ ...f, trailerPlate: e.target.value }))} placeholder="KAA 123B" />
        </div>

        {isPartnerCreate ? (
          <>
            <div className="space-y-2">
              <Label>Capacity AGO (L)</Label>
              <Input type="number" min="0" step="0.01" value={form.capacityAGO} onChange={(e) => setForm(f => ({ ...f, capacityAGO: e.target.value }))} placeholder="0" />
            </div>
            <div className="space-y-2">
              <Label>Capacity PMS (L)</Label>
              <Input type="number" min="0" step="0.01" value={form.capacityPMS} onChange={(e) => setForm(f => ({ ...f, capacityPMS: e.target.value }))} placeholder="0" />
            </div>

            <div className="col-span-2 space-y-2">
              <Label>Default VOL OBS (Litres)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.volObsLitres}
                onChange={(e) => setForm(f => ({ ...f, volObsLitres: e.target.value }))}
                placeholder="e.g. 33000"
              />
              <p className="text-xs text-slate-500 dark:text-gray-400">Standard observed-volume capacity in litres. Auto-fills VOL OBS when creating a trip with this truck.</p>
            </div>

            <div className="col-span-2 space-y-2">
              <Label>Yellow Card (COMESA insurance)</Label>
              <Input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setYellowCard(e.target.files?.[0] ?? null)} />
              {yellowCard && <p className="text-xs text-slate-500 dark:text-gray-400 truncate">{yellowCard.name}</p>}
            </div>

            <div className="col-span-2 pt-3 mt-1 border-t">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-gray-200">Driver Details</h3>
            </div>

            <div className="space-y-2">
              <Label>Driver&apos;s Names *</Label>
              <Input value={form.driverFullName} onChange={(e) => setForm(f => ({ ...f, driverFullName: e.target.value }))} placeholder="Jean Bosco" />
            </div>
            <div className="space-y-2">
              <Label>Driver&apos;s Phone *</Label>
              <Input type="tel" value={form.driverPhone} onChange={(e) => setForm(f => ({ ...f, driverPhone: e.target.value }))} placeholder="+250 7XX XXX XXX" />
            </div>

            <div className="space-y-2">
              <Label>Driving License Number</Label>
              <Input value={form.driverLicenseNumber} onChange={(e) => setForm(f => ({ ...f, driverLicenseNumber: e.target.value }))} placeholder="DL-XXXX" />
            </div>
            <div className="space-y-2">
              <Label>Passport Number</Label>
              <Input value={form.driverPassportNumber} onChange={(e) => setForm(f => ({ ...f, driverPassportNumber: e.target.value }))} placeholder="PC-XXXX" />
            </div>

            <div className="space-y-2">
              <Label>Driving License (attachment)</Label>
              <Input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setLicenseDocument(e.target.files?.[0] ?? null)} />
              {licenseDocument && <p className="text-xs text-slate-500 dark:text-gray-400 truncate">{licenseDocument.name}</p>}
            </div>
            <div className="space-y-2">
              <Label>Passport (attachment)</Label>
              <Input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setPassportDocument(e.target.files?.[0] ?? null)} />
              {passportDocument && <p className="text-xs text-slate-500 dark:text-gray-400 truncate">{passportDocument.name}</p>}
            </div>
          </>
        ) : (
          <>
            <div className="space-y-2">
              <Label>Capacity (m³)</Label>
              <Input type="number" value={form.capacityM3} onChange={(e) => setForm(f => ({ ...f, capacityM3: Number(e.target.value) }))} />
            </div>
            <div className="space-y-2">
              <Label>Default VOL OBS (Litres)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.volObsLitres}
                onChange={(e) => setForm(f => ({ ...f, volObsLitres: e.target.value }))}
                placeholder="33000"
              />
            </div>
          </>
        )}

        {!isPartnerCreate && user?.role === 'ADMIN' && (
          <div className="space-y-2">
            <Label>Partner *</Label>
            <Select value={form.partnerId} onValueChange={(v) => setForm(f => ({ ...f, partnerId: v ?? '' }))}>
              <SelectTrigger>
                <SelectValue>{form.partnerId ? (partners.find(p => p.id === form.partnerId)?.name ?? 'Select partner') : <span className="text-muted-foreground">Select partner</span>}</SelectValue>
              </SelectTrigger>
              <SelectContent>{partners.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        )}
        {truck && (
          <div className="space-y-2">
            <Label>Status</Label>
            <Select value={form.status} onValueChange={(v) => setForm(f => ({ ...f, status: (v ?? 'AVAILABLE') as Truck['status'] }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {['AVAILABLE', 'IN_TRANSIT', 'DELIVERED', 'MAINTENANCE'].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
      <div className="flex justify-end gap-3 pt-2 border-t">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button className="bg-brand-500 hover:bg-brand-600" onClick={() => mutation.mutate()} disabled={mutation.isPending || !canSubmit}>
          {truck ? 'Update' : isPartnerCreate ? 'Submit for Approval' : 'Create'}
        </Button>
      </div>
    </div>
  );
}

export default function TrucksPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Truck | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<Truck | undefined>();
  const [reviewTarget, setReviewTarget] = useState<Truck | undefined>();
  const [deactivateTarget, setDeactivateTarget] = useState<Truck | undefined>();
  const [deactivateReason, setDeactivateReason] = useState('');

  const { data: trucks = [], isLoading } = useQuery<Truck[]>({
    queryKey: ['trucks'],
    queryFn: async () => { const { data } = await api.get('/trucks'); return data.data; },
  });

  // For PARTNER user: fetch own partner record to know if canRequestFuel
  const { data: myPartner } = useQuery<Partner | null>({
    queryKey: ['my-partner'],
    queryFn: async () => {
      const { data } = await api.get(`/partners/me`);
      return data.data as Partner;
    },
    enabled: user?.role === 'PARTNER',
  });
  const canRequestFuel = user?.role === 'PARTNER' && !!myPartner?.canRequestFuel;
  const [fuelDialogOpen, setFuelDialogOpen] = useState(false);

  const stats = useMemo(() => {
    const total       = trucks.length;
    const available   = trucks.filter(t => t.status === 'AVAILABLE').length;
    const active      = trucks.filter(t => t.status === 'IN_TRANSIT' || t.status === 'DELIVERED').length;
    const maintenance = trucks.filter(t => t.status === 'MAINTENANCE').length;
    const avgCapacity = total > 0 ? trucks.reduce((s, t) => s + Number(t.capacityM3), 0) / total : 0;
    const utilization = total > 0 ? Math.round(((total - available - maintenance) / total) * 100) : 0;
    return { total, available, active, maintenance, avgCapacity, utilization };
  }, [trucks]);

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => { await api.delete(`/trucks/${id}`); },
    onSuccess: () => { toast.success('Truck deleted'); qc.invalidateQueries({ queryKey: ['trucks'] }); },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Delete failed');
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (id: string) => { await api.post(`/trucks/${id}/approve`); },
    onSuccess: () => { toast.success('Truck approved'); qc.invalidateQueries({ queryKey: ['trucks'] }); },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Approve failed');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => { await api.post(`/trucks/${id}/reject`, { reason }); },
    onSuccess: () => { toast.success('Truck rejected'); qc.invalidateQueries({ queryKey: ['trucks'] }); },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Reject failed');
    },
  });

  const requestDeactivationMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => { await api.post(`/trucks/${id}/request-deactivation`, { reason }); },
    onSuccess: () => { toast.success('Deactivation requested — awaiting admin approval'); qc.invalidateQueries({ queryKey: ['trucks'] }); },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Request failed');
    },
  });

  const approveDeactivationMutation = useMutation({
    mutationFn: async (id: string) => { await api.post(`/trucks/${id}/approve-deactivation`); },
    onSuccess: () => { toast.success('Truck deactivated'); qc.invalidateQueries({ queryKey: ['trucks'] }); },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Approve failed');
    },
  });

  const rejectDeactivationMutation = useMutation({
    mutationFn: async ({ id, note }: { id: string; note?: string }) => { await api.post(`/trucks/${id}/reject-deactivation`, { note }); },
    onSuccess: () => { toast.success('Deactivation request declined'); qc.invalidateQueries({ queryKey: ['trucks'] }); },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Reject failed');
    },
  });

  const reactivateMutation = useMutation({
    mutationFn: async (id: string) => { await api.post(`/trucks/${id}/reactivate`); },
    onSuccess: () => { toast.success('Truck reactivated'); qc.invalidateQueries({ queryKey: ['trucks'] }); },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Reactivate failed');
    },
  });

  const approvalBadge = (t: Truck) => {
    if (t.isActive === false) return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-gray-300"><PowerOff className="h-3 w-3" />Deactivated</span>;
    if (t.deactivationRequestedAt) return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-orange-50 text-orange-700"><Clock className="h-3 w-3" />Deactivation Pending</span>;
    if (t.approvalStatus === 'APPROVED') return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-emerald-50 dark:bg-emerald-500/[0.12] text-emerald-700"><Check className="h-3 w-3" />Approved</span>;
    if (t.approvalStatus === 'PENDING') return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-amber-50 dark:bg-amber-500/[0.12] text-amber-700"><Clock className="h-3 w-3" />Pending</span>;
    return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-brand-50 dark:bg-brand-500/[0.12] text-brand-700 dark:text-brand-300"><X className="h-3 w-3" />Rejected</span>;
  };

  const columns: Column<Truck>[] = [
    { key: 'plateNumber', header: 'Plate Number', render: (t) => <span className="font-medium">{t.plateNumber}</span> },
    { key: 'trailerPlate', header: 'Trailer', render: (t) => t.trailerPlate ?? '—' },
    { key: 'partner', header: 'Partner', render: (t) => t.partner?.name ?? '—' },
    { key: 'capacityM3', header: 'Capacity', render: (t) => `${t.capacityM3} m³` },
    { key: 'status', header: 'Status', render: (t) => <StatusBadge status={t.status} /> },
    { key: 'approvalStatus', header: 'Approval', render: (t) => approvalBadge(t) },
    { key: 'createdAt', header: 'Added', render: (t) => formatDate(t.createdAt) },
    {
      key: 'actions', header: '', render: (t) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" className="text-blue-600" title="View details" onClick={(e) => { e.stopPropagation(); setReviewTarget(t); }}>
            <Eye className="h-4 w-4" />
          </Button>
          {user?.role === 'ADMIN' && t.approvalStatus === 'PENDING' && (
            <>
              <Button variant="ghost" size="sm" className="text-emerald-600" title="Approve" onClick={(e) => { e.stopPropagation(); approveMutation.mutate(t.id); }}>
                <Check className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" className="text-brand-600 dark:text-brand-300" title="Reject" onClick={(e) => { e.stopPropagation(); const reason = window.prompt('Reason for rejection (optional):') ?? undefined; rejectMutation.mutate({ id: t.id, reason: reason || undefined }); }}>
                <X className="h-4 w-4" />
              </Button>
            </>
          )}
          {/* Admin: review deactivation request */}
          {user?.role === 'ADMIN' && t.deactivationRequestedAt && t.isActive && (
            <>
              <Button variant="ghost" size="sm" className="text-emerald-600" title="Approve deactivation" onClick={(e) => { e.stopPropagation(); if (window.confirm(`Deactivate truck ${t.plateNumber}? Records preserved.`)) approveDeactivationMutation.mutate(t.id); }}>
                <PowerOff className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" className="text-brand-600 dark:text-brand-300" title="Decline deactivation" onClick={(e) => { e.stopPropagation(); const note = window.prompt('Note for partner (optional):') ?? undefined; rejectDeactivationMutation.mutate({ id: t.id, note: note || undefined }); }}>
                <X className="h-4 w-4" />
              </Button>
            </>
          )}
          {/* Admin: reactivate deactivated truck */}
          {user?.role === 'ADMIN' && t.isActive === false && (
            <Button variant="ghost" size="sm" className="text-emerald-600" title="Reactivate truck" onClick={(e) => { e.stopPropagation(); if (window.confirm(`Reactivate truck ${t.plateNumber}?`)) reactivateMutation.mutate(t.id); }}>
              <RotateCcw className="h-4 w-4" />
            </Button>
          )}
          {/* Partner/Admin: request deactivation (only if active, approved, no pending request) */}
          {(user?.role === 'PARTNER' || user?.role === 'ADMIN') && t.isActive && t.approvalStatus === 'APPROVED' && !t.deactivationRequestedAt && (
            <Button variant="ghost" size="sm" className="text-orange-600" title="Request deactivation" onClick={(e) => { e.stopPropagation(); setDeactivateTarget(t); setDeactivateReason(''); }}>
              <PowerOff className="h-4 w-4" />
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setEditing(t); setOpen(true); }}>
            <Pencil className="h-4 w-4" />
          </Button>
          {user?.role === 'ADMIN' && (
            <Button variant="ghost" size="sm" className="text-brand-600 dark:text-brand-300" onClick={(e) => { e.stopPropagation(); setDeleteTarget(t); }}>
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      )
    },
  ];

  return (
    <div className="flex flex-col h-full">
      <TopBar title="Trucks" />
      <div className="flex-1 p-4 sm:p-6 overflow-auto space-y-6">
        <PageHeader
          title="Trucks"
          subtitle="Manage fleet"
          actions={
            (user?.role === 'ADMIN' || user?.role === 'PARTNER') && (
              <div className="flex items-center gap-2">
                {canRequestFuel && (
                  <Button variant="outline" className="border-orange-300 text-orange-700 hover:bg-orange-50" onClick={() => setFuelDialogOpen(true)}>
                    <Fuel className="mr-2 h-4 w-4" /> Request Fuel
                  </Button>
                )}
                <Button className="bg-brand-500 hover:bg-brand-600" onClick={() => { setEditing(undefined); setOpen(true); }}>
                  <Plus className="mr-2 h-4 w-4" /> Add Truck
                </Button>
              </div>
            )
          }
        />

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <StatCard
            title="Total Fleet"
            value={stats.total}
            subtitle="All registered trucks"
            icon={TruckIcon}
            iconBg="bg-slate-100 dark:bg-white/[0.06]"
            iconColor="text-slate-600 dark:text-gray-300"
          />
          <StatCard
            title="Available"
            value={stats.available}
            subtitle="Ready for dispatch"
            icon={CheckCircle2}
            iconBg="bg-emerald-50 dark:bg-emerald-500/[0.12]"
            iconColor="text-emerald-600"
          />
          <StatCard
            title="On Mission"
            value={stats.active}
            subtitle="In transit or delivered"
            icon={Navigation}
            iconBg="bg-blue-50 dark:bg-blue-500/[0.12]"
            iconColor="text-blue-600"
          />
          <StatCard
            title="Maintenance"
            value={stats.maintenance}
            subtitle="Under service"
            icon={Wrench}
            iconBg="bg-amber-50 dark:bg-amber-500/[0.12]"
            iconColor="text-amber-600"
          />
          <StatCard
            title="Avg Capacity"
            value={`${stats.avgCapacity.toFixed(1)} m³`}
            subtitle="Per truck"
            icon={Gauge}
            iconBg="bg-violet-50 dark:bg-violet-500/[0.12]"
            iconColor="text-violet-600"
          />
          <StatCard
            title="Utilization"
            value={`${stats.utilization}%`}
            subtitle="Active / total"
            icon={TruckIcon}
            iconBg="bg-brand-50 dark:bg-brand-500/[0.12]"
            iconColor="text-brand-600 dark:text-brand-300"
          />
        </div>

        <DataTable
          data={trucks as unknown as Record<string, unknown>[]}
          columns={columns}
          loading={isLoading}
          searchable
          searchKeys={['plateNumber', 'trailerPlate'] as never[]}
          searchPlaceholder="Search trucks..."
        />
      </div>

      <Dialog open={open} onOpenChange={(v) => { if (!v) { setOpen(false); setEditing(undefined); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit Truck' : 'Add Truck'}</DialogTitle></DialogHeader>
          <TruckForm truck={editing} onClose={() => { setOpen(false); setEditing(undefined); }} />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => { if (!v) setDeleteTarget(undefined); }}
        title="Delete truck?"
        description={`Truck ${deleteTarget?.plateNumber} will be permanently removed. This cannot be undone.`}
        confirmLabel="Delete Truck"
        loading={deleteMutation.isPending}
        onConfirm={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(undefined) }); }}
      />

      <Dialog open={!!deactivateTarget} onOpenChange={(v) => { if (!v) { setDeactivateTarget(undefined); setDeactivateReason(''); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Truck Deactivation</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-gray-300">
              Truck <strong>{deactivateTarget?.plateNumber}</strong> will be marked inactive after admin approval. All historical records (trips, fueling events, location updates) will be preserved.
            </p>
            <div className="space-y-2">
              <Label>Reason for deactivation *</Label>
              <Input value={deactivateReason} onChange={(e) => setDeactivateReason(e.target.value)} placeholder="e.g. Truck sold, retired, or under long-term repair" />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button variant="outline" onClick={() => { setDeactivateTarget(undefined); setDeactivateReason(''); }}>Cancel</Button>
              <Button
                className="bg-orange-600 hover:bg-orange-700"
                disabled={!deactivateReason.trim() || requestDeactivationMutation.isPending}
                onClick={() => {
                  if (!deactivateTarget) return;
                  requestDeactivationMutation.mutate(
                    { id: deactivateTarget.id, reason: deactivateReason.trim() },
                    { onSuccess: () => { setDeactivateTarget(undefined); setDeactivateReason(''); } },
                  );
                }}
              >
                Submit Request
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <FuelRequestDialog
        open={fuelDialogOpen}
        onClose={() => setFuelDialogOpen(false)}
        partnerTrucks={trucks.filter(t => t.partnerId === user?.partnerId && t.approvalStatus === 'APPROVED' && t.isActive !== false)}
      />

      <ReviewDialog
        truck={reviewTarget}
        canModerate={user?.role === 'ADMIN' && reviewTarget?.approvalStatus === 'PENDING'}
        onClose={() => setReviewTarget(undefined)}
        onApprove={(id) => { approveMutation.mutate(id); setReviewTarget(undefined); }}
        onReject={(id, reason) => { rejectMutation.mutate({ id, reason }); setReviewTarget(undefined); }}
        loading={approveMutation.isPending || rejectMutation.isPending}
      />
    </div>
  );
}

function ReviewDialog({
  truck,
  canModerate,
  onClose,
  onApprove,
  onReject,
  loading,
}: {
  truck: Truck | undefined;
  canModerate?: boolean;
  onClose: () => void;
  onApprove: (id: string) => void;
  onReject: (id: string, reason?: string) => void;
  loading: boolean;
}) {
  const [reason, setReason] = useState('');
  const [showReject, setShowReject] = useState(false);
  // Files served from backend root (strip /api off API_URL)
  const fileBase = API_URL.replace(/\/api\/?$/, '');
  const fileUrl = (u?: string | null) => (u ? `${fileBase}${u}` : null);
  const driver = truck?.drivers?.[0];

  const isImage = (u?: string | null) => !!u && /\.(jpe?g|png|gif|webp)$/i.test(u);

  const FilePreview = ({ url, label }: { url?: string | null; label: string }) => {
    const full = fileUrl(url);
    if (!full) return (
      <div className="border rounded-lg p-3 bg-slate-50 dark:bg-white/[0.03]">
        <p className="text-xs font-semibold text-slate-600 dark:text-gray-300 mb-1">{label}</p>
        <p className="text-xs text-slate-400 dark:text-gray-500">Not provided</p>
      </div>
    );
    return (
      <div className="border rounded-lg p-3 bg-white dark:bg-gray-800">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-semibold text-slate-700 dark:text-gray-200">{label}</p>
          <a href={full} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline inline-flex items-center gap-1">
            Open <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        {isImage(url) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={full} alt={label} className="max-h-48 rounded border object-contain w-full bg-slate-50 dark:bg-white/[0.03]" />
        ) : (
          <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-gray-300 bg-slate-50 dark:bg-white/[0.03] rounded p-3">
            <FileText className="h-4 w-4" /> Document attached (PDF / Doc)
          </div>
        )}
      </div>
    );
  };

  return (
    <Dialog open={!!truck} onOpenChange={(v) => { if (!v) { onClose(); setReason(''); setShowReject(false); } }}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Truck Details</DialogTitle>
        </DialogHeader>
        {truck && (
          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            {/* Approval status banner */}
            {truck.approvalStatus === 'APPROVED' && (
              <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-500/[0.12] p-3">
                <Check className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-semibold text-emerald-800">Approved</p>
                  {truck.approvedAt && (
                    <p className="text-xs text-emerald-700 mt-0.5">Approved on {formatDate(truck.approvedAt)}</p>
                  )}
                </div>
              </div>
            )}
            {truck.approvalStatus === 'REJECTED' && (
              <div className="flex items-start gap-3 rounded-lg border border-brand-200 bg-brand-50 dark:bg-brand-500/[0.12] p-3">
                <X className="h-5 w-5 text-brand-600 dark:text-brand-300 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-semibold text-brand-800 dark:text-brand-200">Rejected</p>
                  {truck.rejectionReason ? (
                    <p className="text-xs text-brand-700 dark:text-brand-300 mt-0.5"><span className="font-medium">Reason:</span> {truck.rejectionReason}</p>
                  ) : (
                    <p className="text-xs text-brand-700 dark:text-brand-300 mt-0.5">No reason provided</p>
                  )}
                  {truck.approvedAt && (
                    <p className="text-[11px] text-brand-600 dark:text-brand-300 mt-1">Reviewed on {formatDate(truck.approvedAt)}</p>
                  )}
                </div>
              </div>
            )}
            {truck.approvalStatus === 'PENDING' && (
              <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-500/[0.12] p-3">
                <Clock className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-semibold text-amber-800">Pending Approval</p>
                  <p className="text-xs text-amber-700 mt-0.5">Awaiting admin review</p>
                </div>
              </div>
            )}
            {truck.isActive === false && (
              <div className="flex items-start gap-3 rounded-lg border border-slate-300 bg-slate-100 dark:bg-white/[0.06] p-3">
                <PowerOff className="h-5 w-5 text-slate-600 dark:text-gray-300 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-semibold text-slate-800 dark:text-gray-100">Deactivated</p>
                  {truck.deactivationReason && (
                    <p className="text-xs text-slate-700 dark:text-gray-200 mt-0.5"><span className="font-medium">Reason:</span> {truck.deactivationReason}</p>
                  )}
                  {truck.deactivatedAt && (
                    <p className="text-[11px] text-slate-600 dark:text-gray-300 mt-1">Deactivated on {formatDate(truck.deactivatedAt)} — records preserved</p>
                  )}
                </div>
              </div>
            )}
            {truck.isActive && truck.deactivationRequestedAt && (
              <div className="flex items-start gap-3 rounded-lg border border-orange-200 bg-orange-50 p-3">
                <Clock className="h-5 w-5 text-orange-600 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-semibold text-orange-800">Deactivation Requested</p>
                  {truck.deactivationReason && (
                    <p className="text-xs text-orange-700 mt-0.5"><span className="font-medium">Reason:</span> {truck.deactivationReason}</p>
                  )}
                  <p className="text-[11px] text-orange-600 mt-1">Requested on {formatDate(truck.deactivationRequestedAt)} — awaiting admin review</p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="bg-slate-50 dark:bg-white/[0.03] rounded p-3">
                <p className="text-xs text-slate-500 dark:text-gray-400">Plate Number</p>
                <p className="font-semibold">{truck.plateNumber}</p>
              </div>
              <div className="bg-slate-50 dark:bg-white/[0.03] rounded p-3">
                <p className="text-xs text-slate-500 dark:text-gray-400">Trailer Plate</p>
                <p className="font-semibold">{truck.trailerPlate ?? '—'}</p>
              </div>
              <div className="bg-slate-50 dark:bg-white/[0.03] rounded p-3">
                <p className="text-xs text-slate-500 dark:text-gray-400">Capacity AGO</p>
                <p className="font-semibold">{truck.capacityAGO ? `${truck.capacityAGO} L` : '—'}</p>
              </div>
              <div className="bg-slate-50 dark:bg-white/[0.03] rounded p-3">
                <p className="text-xs text-slate-500 dark:text-gray-400">Capacity PMS</p>
                <p className="font-semibold">{truck.capacityPMS ? `${truck.capacityPMS} L` : '—'}</p>
              </div>
              <div className="bg-slate-50 dark:bg-white/[0.03] rounded p-3 col-span-2">
                <p className="text-xs text-slate-500 dark:text-gray-400">Submitted by Partner</p>
                <p className="font-semibold">{truck.partner?.name ?? '—'}</p>
              </div>
            </div>

            <div className="border-t pt-3">
              <h3 className="text-sm font-bold text-slate-800 dark:text-gray-100 mb-2">Driver</h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="bg-slate-50 dark:bg-white/[0.03] rounded p-3">
                  <p className="text-xs text-slate-500 dark:text-gray-400">Full Name</p>
                  <p className="font-semibold">{driver?.fullName ?? '—'}</p>
                </div>
                <div className="bg-slate-50 dark:bg-white/[0.03] rounded p-3">
                  <p className="text-xs text-slate-500 dark:text-gray-400">Phone</p>
                  <p className="font-semibold">{driver?.phone ?? '—'}</p>
                </div>
                <div className="bg-slate-50 dark:bg-white/[0.03] rounded p-3">
                  <p className="text-xs text-slate-500 dark:text-gray-400">License Number</p>
                  <p className="font-semibold">{driver?.licenseNumber ?? '—'}</p>
                </div>
                <div className="bg-slate-50 dark:bg-white/[0.03] rounded p-3">
                  <p className="text-xs text-slate-500 dark:text-gray-400">Passport Number</p>
                  <p className="font-semibold">{driver?.passportNumber ?? '—'}</p>
                </div>
              </div>
            </div>

            <div className="border-t pt-3">
              <h3 className="text-sm font-bold text-slate-800 dark:text-gray-100 mb-2">Attachments</h3>
              <div className="grid grid-cols-2 gap-3">
                <FilePreview url={truck.yellowCardUrl} label="Yellow Card (COMESA)" />
                <FilePreview url={driver?.licenseDocumentUrl} label="Driving License" />
                <FilePreview url={driver?.passportDocumentUrl} label="Passport" />
              </div>
            </div>

            {canModerate && showReject && (
              <div className="border-t pt-3 space-y-2">
                <Label>Reason for rejection (optional)</Label>
                <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Yellow card expired" />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t">
              <Button variant="outline" onClick={onClose}>Close</Button>
              {canModerate && (!showReject ? (
                <>
                  <Button variant="outline" className="text-brand-600 dark:text-brand-300 border-brand-200 hover:bg-brand-50 dark:bg-brand-500/[0.12]" onClick={() => setShowReject(true)}>
                    <X className="mr-2 h-4 w-4" /> Reject
                  </Button>
                  <Button className="bg-emerald-600 hover:bg-emerald-700" disabled={loading} onClick={() => onApprove(truck.id)}>
                    <Check className="mr-2 h-4 w-4" /> Approve
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="outline" onClick={() => { setShowReject(false); setReason(''); }}>Back</Button>
                  <Button className="bg-brand-500 hover:bg-brand-600" disabled={loading} onClick={() => onReject(truck.id, reason || undefined)}>
                    Confirm Reject
                  </Button>
                </>
              ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

