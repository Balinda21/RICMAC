'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { TransportRequest } from '@/lib/types';
import { useAuth } from '@/contexts/AuthContext';
import { DataTable, Column } from '@/components/shared/DataTable';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PageHeader } from '@/components/shared/PageHeader';
import { TopBar } from '@/components/shared/TopBar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Truck, Plus, Eye, Check, X, Clock, CheckCircle2, XCircle, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { formatDate } from '@/lib/format';

const PRODUCTS = [
  { value: 'PMS', label: 'PMS (Petrol)' },
  { value: 'AGO', label: 'AGO (Diesel)' },
  { value: 'KEROSENE', label: 'Kerosene' },
  { value: 'JET_A1', label: 'Jet A-1' },
];

export default function TransportRequestsPage() {
  const qc = useQueryClient();
  const router = useRouter();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const isClient = user?.role === 'CLIENT';

  const [createOpen, setCreateOpen] = useState(false);
  const [assignTarget, setAssignTarget] = useState<TransportRequest | undefined>();
  const [selectedTruckId, setSelectedTruckId] = useState<string>('');
  const [selectedDriverId, setSelectedDriverId] = useState<string>('');
  const [exchangeRate, setExchangeRate] = useState<string>('');
  const [rejectTarget, setRejectTarget] = useState<TransportRequest | undefined>();
  const [rejectReason, setRejectReason] = useState('');
  const [cancelTarget, setCancelTarget] = useState<TransportRequest | undefined>();
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Create form state
  const [product, setProduct] = useState<string>('PMS');
  const [capacityLitres, setCapacityLitres] = useState<string>('');
  const [loadingExpectedAt, setLoadingExpectedAt] = useState<string>('');
  const [depotName, setDepotName] = useState<string>('');
  const [deliveryLocation, setDeliveryLocation] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const { data: requests = [], isLoading } = useQuery<TransportRequest[]>({
    queryKey: ['transport-requests'],
    queryFn: async () => {
      const { data } = await api.get('/transport-requests');
      return data.data;
    },
  });

  const stats = useMemo(() => {
    const pending = requests.filter(r => r.status === 'PENDING').length;
    const inProgress = requests.filter(r => ['APPROVED', 'ASSIGNED', 'IN_TRANSIT'].includes(r.status)).length;
    const delivered = requests.filter(r => r.status === 'DELIVERED').length;
    const totalLitres = requests
      .filter(r => ['APPROVED', 'ASSIGNED', 'IN_TRANSIT', 'DELIVERED'].includes(r.status))
      .reduce((s, r) => s + Number(r.capacityLitres), 0);
    return { pending, inProgress, delivered, totalLitres };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    if (statusFilter === 'ALL') return requests;
    return requests.filter(r => r.status === statusFilter);
  }, [requests, statusFilter]);

  function resetForm() {
    setProduct('PMS');
    setCapacityLitres('');
    setLoadingExpectedAt('');
    setDepotName('');
    setDeliveryLocation('');
    setNotes('');
  }

  const createMut = useMutation({
    mutationFn: async () => {
      const payload = {
        product,
        capacityLitres: Number(capacityLitres),
        loadingExpectedAt: new Date(loadingExpectedAt).toISOString(),
        depotName,
        deliveryLocation: deliveryLocation || undefined,
        notes: notes || undefined,
      };
      const { data } = await api.post('/transport-requests', payload);
      return data.data;
    },
    onSuccess: () => {
      toast.success('Transport request submitted');
      qc.invalidateQueries({ queryKey: ['transport-requests'] });
      resetForm();
      setCreateOpen(false);
    },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Submit failed');
    },
  });

  // Eligible trucks for assign dialog
  type EligibleTruck = {
    id: string;
    plateNumber: string;
    trailerPlate?: string | null;
    capacityM3: number;
    capacityAGO?: number | null;
    capacityPMS?: number | null;
    partner: { id: string; name: string };
    drivers: { id: string; fullName: string; phone: string }[];
  };

  const { data: eligibleTrucks = [], isLoading: loadingTrucks } = useQuery<EligibleTruck[]>({
    queryKey: ['transport-request-eligible-trucks', assignTarget?.id],
    queryFn: async () => {
      if (!assignTarget) return [];
      const { data } = await api.get(`/transport-requests/${assignTarget.id}/eligible-trucks`);
      return data.data;
    },
    enabled: !!assignTarget,
  });

  const selectedTruck = useMemo(
    () => eligibleTrucks.find(t => t.id === selectedTruckId),
    [eligibleTrucks, selectedTruckId],
  );

  function openAssign(r: TransportRequest) {
    setAssignTarget(r);
    setSelectedTruckId('');
    setSelectedDriverId('');
    setExchangeRate('');
  }

  function closeAssign() {
    setAssignTarget(undefined);
    setSelectedTruckId('');
    setSelectedDriverId('');
    setExchangeRate('');
  }

  const assignMut = useMutation({
    mutationFn: async () => {
      if (!assignTarget) return;
      const payload: Record<string, unknown> = {
        truckId: selectedTruckId,
        driverId: selectedDriverId,
      };
      if (exchangeRate && Number(exchangeRate) > 0) payload.exchangeRate = Number(exchangeRate);
      await api.post(`/transport-requests/${assignTarget.id}/approve-assign`, payload);
    },
    onSuccess: () => {
      toast.success('Approved and assigned');
      qc.invalidateQueries({ queryKey: ['transport-requests'] });
      closeAssign();
    },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Assign failed');
    },
  });

  const rejectMut = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      await api.post(`/transport-requests/${id}/reject`, { reason });
    },
    onSuccess: () => {
      toast.success('Request rejected');
      qc.invalidateQueries({ queryKey: ['transport-requests'] });
      setRejectTarget(undefined);
      setRejectReason('');
    },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Reject failed');
    },
  });

  const cancelMut = useMutation({
    mutationFn: async (id: string) => { await api.post(`/transport-requests/${id}/cancel`); },
    onSuccess: () => {
      toast.success('Request cancelled');
      qc.invalidateQueries({ queryKey: ['transport-requests'] });
      setCancelTarget(undefined);
    },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Cancel failed');
    },
  });

  const columns: Column<TransportRequest>[] = [
    { key: 'createdAt', header: 'Submitted', render: (r) => formatDate(r.createdAt) },
    ...(isAdmin ? [{
      key: 'client',
      header: 'Client',
      render: (r: TransportRequest) => <span className="font-medium">{r.client?.name ?? '—'}</span>,
    } as Column<TransportRequest>] : []),
    {
      key: 'product',
      header: 'Product',
      render: (r) => (
        <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-1 rounded-full bg-blue-50 dark:bg-blue-500/[0.12] text-blue-700 dark:text-blue-300">
          {r.product.replace('_', '-')}
        </span>
      ),
    },
    {
      key: 'capacityLitres',
      header: 'Capacity',
      render: (r) => <span className="font-semibold">{Number(r.capacityLitres).toLocaleString()} L</span>,
    },
    {
      key: 'loadingExpectedAt',
      header: 'Loading',
      render: (r) => <span className="text-sm text-slate-700 dark:text-gray-200">{formatDate(r.loadingExpectedAt)}</span>,
    },
    { key: 'depotName', header: 'Depot', render: (r) => <span className="text-sm">{r.depotName}</span> },
    {
      key: 'trip',
      header: 'Trip',
      render: (r) => r.trip ? (
        <span className="text-sm font-mono text-brand-600 dark:text-brand-300">{r.trip.tripCode}</span>
      ) : <span className="text-slate-400 dark:text-gray-500">—</span>,
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: '',
      render: (r) => (
        <div className="flex items-center gap-2 justify-end">
          <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); router.push(`/transport-requests/${r.id}`); }}>
            <Eye className="mr-1.5 h-3.5 w-3.5" /> {r.trip ? 'Track' : 'View'}
          </Button>
          {isAdmin && (r.status === 'PENDING' || r.status === 'APPROVED') && (
            <>
              <Button
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={(e) => { e.stopPropagation(); openAssign(r); }}
              >
                <Check className="mr-1.5 h-3.5 w-3.5" /> Approve & Assign
              </Button>
              {r.status === 'PENDING' && (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-brand-700 dark:text-brand-300 border-red-300 hover:bg-brand-50 dark:bg-brand-500/[0.12]"
                  onClick={(e) => { e.stopPropagation(); setRejectTarget(r); }}
                >
                  <X className="mr-1.5 h-3.5 w-3.5" /> Reject
                </Button>
              )}
            </>
          )}
          {isClient && (r.status === 'PENDING' || r.status === 'APPROVED') && (
            <Button
              variant="outline"
              size="sm"
              className="text-slate-600 dark:text-gray-300"
              onClick={(e) => { e.stopPropagation(); setCancelTarget(r); }}
            >
              Cancel
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col h-full">
      <TopBar title="Transport Requests" />
      <div className="flex-1 p-4 sm:p-6 overflow-auto space-y-6">
        <PageHeader
          title={isClient ? 'My Transport Requests' : 'Transport Requests'}
          subtitle={isClient ? 'Request fuel transportation and track your shipments' : 'Review and approve client transport requests'}
          actions={
            isClient ? (
              <Button className="bg-brand-500 hover:bg-brand-600" onClick={() => setCreateOpen(true)}>
                <Plus className="mr-2 h-4 w-4" /> New Request
              </Button>
            ) : undefined
          }
        />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard
            title="Pending"
            value={stats.pending}
            subtitle="Awaiting review"
            icon={Clock}
            iconBg="bg-amber-50 dark:bg-amber-500/[0.12]"
            iconColor="text-amber-600"
          />
          <StatCard
            title="In Progress"
            value={stats.inProgress}
            subtitle="Approved or in transit"
            icon={Truck}
            iconBg="bg-blue-50 dark:bg-blue-500/[0.12]"
            iconColor="text-blue-600"
          />
          <StatCard
            title="Delivered"
            value={stats.delivered}
            subtitle="Completed shipments"
            icon={CheckCircle2}
            iconBg="bg-emerald-50 dark:bg-emerald-500/[0.12]"
            iconColor="text-emerald-600"
          />
          <StatCard
            title="Total Capacity"
            value={`${stats.totalLitres.toLocaleString()} L`}
            subtitle="Approved + in transit"
            icon={MapPin}
            iconBg="bg-violet-50 dark:bg-violet-500/[0.12]"
            iconColor="text-violet-600"
          />
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider">Status</span>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? 'ALL')}>
            <SelectTrigger className="w-44">
              <SelectValue>{statusFilter === 'ALL' ? 'All' : statusFilter.charAt(0) + statusFilter.slice(1).toLowerCase()}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All</SelectItem>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="APPROVED">Approved</SelectItem>
              <SelectItem value="ASSIGNED">Assigned</SelectItem>
              <SelectItem value="IN_TRANSIT">In Transit</SelectItem>
              <SelectItem value="DELIVERED">Delivered</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
              <SelectItem value="CANCELLED">Cancelled</SelectItem>
            </SelectContent>
          </Select>
          {statusFilter !== 'ALL' && (
            <Button variant="ghost" size="sm" onClick={() => setStatusFilter('ALL')}>Clear</Button>
          )}
          <span className="ml-auto text-xs text-slate-400 dark:text-gray-500">
            Showing {filteredRequests.length} of {requests.length}
          </span>
        </div>

        <DataTable
          data={filteredRequests as unknown as Record<string, unknown>[]}
          columns={columns}
          loading={isLoading}
          searchable
          searchKeys={['depotName', 'deliveryLocation'] as never[]}
          searchPlaceholder="Search depot, location..."
        />
      </div>

      {/* Create dialog (CLIENT) */}
      <Dialog open={createOpen} onOpenChange={(v) => { if (!v) { resetForm(); setCreateOpen(false); } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Request fuel transportation</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider mb-1.5 block">Product</label>
              <Select value={product} onValueChange={(v) => setProduct(v ?? 'PMS')}>
                <SelectTrigger><SelectValue>{PRODUCTS.find(p => p.value === product)?.label}</SelectValue></SelectTrigger>
                <SelectContent>
                  {PRODUCTS.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider mb-1.5 block">Capacity (litres)</label>
              <Input
                type="number"
                min={1}
                value={capacityLitres}
                onChange={(e) => setCapacityLitres(e.target.value)}
                placeholder="e.g. 30000"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider mb-1.5 block">Loading expected (date &amp; time)</label>
              <Input
                type="datetime-local"
                value={loadingExpectedAt}
                onChange={(e) => setLoadingExpectedAt(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider mb-1.5 block">Depot (where fuel is located)</label>
              <Input
                value={depotName}
                onChange={(e) => setDepotName(e.target.value)}
                placeholder="e.g. Kigali Depot"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider mb-1.5 block">Delivery location (optional)</label>
              <Input
                value={deliveryLocation}
                onChange={(e) => setDeliveryLocation(e.target.value)}
                placeholder="e.g. Goma, DRC"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider mb-1.5 block">Notes (optional)</label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any special instructions"
                rows={3}
              />
            </div>
            <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
              <Button variant="outline" onClick={() => { resetForm(); setCreateOpen(false); }}>Cancel</Button>
              <Button
                className="bg-brand-500 hover:bg-brand-600"
                disabled={
                  !product ||
                  !capacityLitres || Number(capacityLitres) <= 0 ||
                  !loadingExpectedAt ||
                  !depotName ||
                  createMut.isPending
                }
                onClick={() => createMut.mutate()}
              >
                Submit Request
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Approve & Assign dialog */}
      <Dialog open={!!assignTarget} onOpenChange={(v) => { if (!v) closeAssign(); }}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>Approve &amp; Assign Truck</DialogTitle></DialogHeader>
          {assignTarget && (
            <div className="space-y-4">
              {/* Request summary */}
              <div className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.03] p-3">
                <p className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider mb-2">Request</p>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <span className="text-slate-500 dark:text-gray-400">Client: </span>
                    <span className="font-semibold text-slate-800 dark:text-gray-100">{assignTarget.client?.name ?? '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-gray-400">Product: </span>
                    <span className="font-semibold text-slate-800 dark:text-gray-100">{assignTarget.product.replace('_', '-')}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-gray-400">Capacity: </span>
                    <span className="font-semibold text-slate-800 dark:text-gray-100">{Number(assignTarget.capacityLitres).toLocaleString()} L</span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-gray-400">Depot: </span>
                    <span className="font-semibold text-slate-800 dark:text-gray-100">{assignTarget.depotName}</span>
                  </div>
                </div>
              </div>

              {/* Truck picker */}
              <div>
                <label className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider mb-1.5 block">
                  Eligible Truck {!loadingTrucks && <span className="text-slate-400 dark:text-gray-500 normal-case font-normal">({eligibleTrucks.length} available)</span>}
                </label>
                {loadingTrucks ? (
                  <p className="text-sm text-slate-500 dark:text-gray-400 py-2">Loading trucks...</p>
                ) : eligibleTrucks.length === 0 ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-500/[0.12] p-3">
                    <p className="text-sm text-amber-800 dark:text-amber-200 font-medium">No trucks available with sufficient capacity.</p>
                    <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">All matching trucks are busy or none have the capacity for {Number(assignTarget.capacityLitres).toLocaleString()} L {assignTarget.product}.</p>
                  </div>
                ) : (
                  <Select value={selectedTruckId} onValueChange={(v) => { setSelectedTruckId(v ?? ''); setSelectedDriverId(''); }}>
                    <SelectTrigger>
                      <SelectValue>
                        {selectedTruck
                          ? `${selectedTruck.plateNumber} — ${selectedTruck.partner.name} — ${selectedTruck.capacityM3} m³`
                          : 'Select truck...'}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {eligibleTrucks.map(t => {
                        const productCap =
                          assignTarget.product === 'PMS' ? t.capacityPMS :
                          assignTarget.product === 'AGO' ? t.capacityAGO :
                          t.capacityM3;
                        return (
                          <SelectItem key={t.id} value={t.id}>
                            {t.plateNumber} — {t.partner.name} — {productCap ?? 0} m³ ({Number(productCap ?? 0) * 1000} L)
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* Driver picker (depends on truck) */}
              {selectedTruck && (
                <div>
                  <label className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider mb-1.5 block">
                    Driver
                  </label>
                  {selectedTruck.drivers.length === 0 ? (
                    <p className="text-sm text-brand-600 dark:text-brand-300 py-2">No drivers assigned to this truck.</p>
                  ) : (
                    <Select value={selectedDriverId} onValueChange={(v) => setSelectedDriverId(v ?? '')}>
                      <SelectTrigger>
                        <SelectValue>
                          {selectedDriverId
                            ? selectedTruck.drivers.find(d => d.id === selectedDriverId)?.fullName ?? 'Select driver...'
                            : 'Select driver...'}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {selectedTruck.drivers.map(d => (
                          <SelectItem key={d.id} value={d.id}>{d.fullName} — {d.phone}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              )}

              {/* Exchange rate (optional) */}
              <div>
                <label className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider mb-1.5 block">
                  Exchange Rate (USD → RWF, optional)
                </label>
                <Input
                  type="number"
                  step="0.01"
                  value={exchangeRate}
                  onChange={(e) => setExchangeRate(e.target.value)}
                  placeholder="e.g. 1450"
                />
                <p className="text-[11px] text-slate-400 dark:text-gray-500 mt-1">Can be set later at trip close.</p>
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
                <Button variant="outline" onClick={closeAssign}>Cancel</Button>
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  disabled={!selectedTruckId || !selectedDriverId || assignMut.isPending}
                  onClick={() => assignMut.mutate()}
                >
                  <Check className="mr-2 h-4 w-4" /> Approve &amp; Assign
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject dialog */}
      <Dialog open={!!rejectTarget} onOpenChange={(v) => { if (!v) { setRejectTarget(undefined); setRejectReason(''); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reject transport request</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-gray-300">
              Provide a reason. Client will be notified.
            </p>
            <Textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. No trucks available for requested date"
              rows={4}
            />
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => { setRejectTarget(undefined); setRejectReason(''); }}>Cancel</Button>
              <Button
                className="bg-brand-500 hover:bg-brand-600"
                disabled={!rejectReason.trim() || rejectMut.isPending}
                onClick={() => { if (rejectTarget) rejectMut.mutate({ id: rejectTarget.id, reason: rejectReason.trim() }); }}
              >
                Reject Request
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Cancel confirm (CLIENT) */}
      <ConfirmDialog
        open={!!cancelTarget}
        onOpenChange={(v) => { if (!v) setCancelTarget(undefined); }}
        title="Cancel this request?"
        description="This action cannot be undone."
        confirmLabel="Cancel Request"
        loading={cancelMut.isPending}
        onConfirm={() => { if (cancelTarget) cancelMut.mutate(cancelTarget.id); }}
      />

    </div>
  );
}
