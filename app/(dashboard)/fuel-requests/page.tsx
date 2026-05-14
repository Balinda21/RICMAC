'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { FuelRequest, Partner } from '@/lib/types';
import { useAuth } from '@/contexts/AuthContext';
import { DataTable, Column } from '@/components/shared/DataTable';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PageHeader } from '@/components/shared/PageHeader';
import { TopBar } from '@/components/shared/TopBar';
import { FuelRequestDialog } from '@/components/shared/FuelRequestDialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Fuel, Check, X, Clock, CheckCircle2, XCircle, Eye, Plus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { formatDate } from '@/lib/format';

export default function FuelRequestsPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [viewing, setViewing] = useState<FuelRequest | undefined>();
  const [approveTarget, setApproveTarget] = useState<FuelRequest | undefined>();
  const [rejectTarget, setRejectTarget] = useState<FuelRequest | undefined>();
  const [rejectReason, setRejectReason] = useState('');
  const [requestOpen, setRequestOpen] = useState(false);
  const [partnerFilter, setPartnerFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const { data: myPartner } = useQuery<Partner | null>({
    queryKey: ['my-partner'],
    queryFn: async () => {
      const { data } = await api.get(`/partners/me`);
      return data.data as Partner;
    },
    enabled: user?.role === 'PARTNER',
  });
  const canRequestFuel = user?.role === 'PARTNER' && !!myPartner?.canRequestFuel;

  const { data: requests = [], isLoading } = useQuery<FuelRequest[]>({
    queryKey: ['fuel-requests'],
    queryFn: async () => { const { data } = await api.get('/fuel-requests'); return data.data; },
  });

  const stats = useMemo(() => {
    const pending = requests.filter(r => r.status === 'PENDING').length;
    const approved = requests.filter(r => r.status === 'APPROVED').length;
    const rejected = requests.filter(r => r.status === 'REJECTED').length;
    const totalLitres = requests
      .filter(r => r.status === 'APPROVED' || r.status === 'FULFILLED')
      .reduce((s, r) => s + Number(r.quantityLitres), 0);
    return { pending, approved, rejected, totalLitres };
  }, [requests]);

  // Per-partner aggregation (admin view): only approved/fulfilled count toward delivered totals
  const perPartner = useMemo(() => {
    const map = new Map<string, {
      partnerId: string;
      partnerName: string;
      partnerEmail?: string;
      approvedLitres: number;
      pendingLitres: number;
      approvedCount: number;
      pendingCount: number;
      rejectedCount: number;
      lastApprovedAt?: string;
      stations: Set<string>;
    }>();
    for (const r of requests) {
      const id = r.partnerId;
      if (!map.has(id)) {
        map.set(id, {
          partnerId: id,
          partnerName: r.partner?.name ?? '—',
          partnerEmail: r.partner?.email,
          approvedLitres: 0,
          pendingLitres: 0,
          approvedCount: 0,
          pendingCount: 0,
          rejectedCount: 0,
          stations: new Set(),
        });
      }
      const row = map.get(id)!;
      const qty = Number(r.quantityLitres);
      if (r.status === 'APPROVED' || r.status === 'FULFILLED') {
        row.approvedLitres += qty;
        row.approvedCount += 1;
        if (r.station) row.stations.add(r.station);
        if (!row.lastApprovedAt || (r.reviewedAt && r.reviewedAt > row.lastApprovedAt)) {
          row.lastApprovedAt = r.reviewedAt ?? r.createdAt;
        }
      } else if (r.status === 'PENDING') {
        row.pendingLitres += qty;
        row.pendingCount += 1;
      } else if (r.status === 'REJECTED') {
        row.rejectedCount += 1;
      }
    }
    return Array.from(map.values()).sort((a, b) => b.approvedLitres - a.approvedLitres);
  }, [requests]);

  // Apply filters to table data
  const filteredRequests = useMemo(() => {
    return requests.filter(r => {
      if (partnerFilter !== 'ALL' && r.partnerId !== partnerFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      return true;
    });
  }, [requests, partnerFilter, statusFilter]);

  const approveMutation = useMutation({
    mutationFn: async (id: string) => { await api.post(`/fuel-requests/${id}/approve`); },
    onSuccess: () => {
      toast.success('Fuel request approved');
      qc.invalidateQueries({ queryKey: ['fuel-requests'] });
      setApproveTarget(undefined);
    },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Approve failed');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      await api.post(`/fuel-requests/${id}/reject`, { reason });
    },
    onSuccess: () => {
      toast.success('Fuel request rejected');
      qc.invalidateQueries({ queryKey: ['fuel-requests'] });
      setRejectTarget(undefined);
      setRejectReason('');
    },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Reject failed');
    },
  });

  const plateOf = (r: FuelRequest) => r.truck?.plateNumber ?? r.manualPlateNumber ?? '—';
  const trailerOf = (r: FuelRequest) => r.truck?.trailerPlate ?? r.manualTrailerPlate ?? null;

  const columns: Column<FuelRequest>[] = [
    { key: 'createdAt', header: 'Submitted', render: (r) => formatDate(r.createdAt) },
    { key: 'partner', header: 'Partner', render: (r) => <span className="font-medium">{r.partner?.name ?? '—'}</span> },
    {
      key: 'plate',
      header: 'Truck',
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-semibold text-slate-700 dark:text-gray-200">{plateOf(r)}</span>
          {trailerOf(r) && <span className="text-xs text-slate-400 dark:text-gray-500">{trailerOf(r)}</span>}
          {!r.truckId && <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600">manual</span>}
        </div>
      ),
    },
    { key: 'productType', header: 'Product', render: (r) => (
      <span className={`text-[11px] font-bold uppercase tracking-wider px-2 py-1 rounded-full ${r.productType === 'PETROL' ? 'bg-amber-50 dark:bg-amber-500/[0.12] text-amber-700' : 'bg-blue-50 dark:bg-blue-500/[0.12] text-blue-700'}`}>
        {r.productType}
      </span>
    )},
    { key: 'quantityLitres', header: 'Quantity', render: (r) => <span className="font-semibold">{Number(r.quantityLitres).toLocaleString()} L</span> },
    { key: 'station', header: 'Station', render: (r) => r.station ? <span className="text-sm font-medium text-slate-700 dark:text-gray-200">{r.station.charAt(0) + r.station.slice(1).toLowerCase()}</span> : <span className="text-slate-400 dark:text-gray-500">—</span> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions', header: '', render: (r) => (
        <div className="flex items-center gap-2 justify-end">
          <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); setViewing(r); }}>
            <Eye className="mr-1.5 h-3.5 w-3.5" /> View
          </Button>
          {isAdmin && r.status === 'PENDING' && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="text-emerald-700 border-emerald-300 hover:bg-emerald-50 dark:bg-emerald-500/[0.12]"
                onClick={(e) => { e.stopPropagation(); setApproveTarget(r); }}
              >
                <Check className="mr-1.5 h-3.5 w-3.5" /> Approve
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-brand-700 dark:text-brand-300 border-red-300 hover:bg-brand-50 dark:bg-brand-500/[0.12]"
                onClick={(e) => { e.stopPropagation(); setRejectTarget(r); }}
              >
                <X className="mr-1.5 h-3.5 w-3.5" /> Reject
              </Button>
            </>
          )}
        </div>
      )
    },
  ];

  return (
    <div className="flex flex-col h-full">
      <TopBar title="Fuel Requests" />
      <div className="flex-1 p-4 sm:p-6 overflow-auto space-y-6">
        <PageHeader
          title="Fuel Requests"
          subtitle={isAdmin ? 'Review and approve partner fuel requests' : 'Your submitted fuel requests'}
          actions={
            canRequestFuel ? (
              <Button className="bg-orange-600 hover:bg-orange-700" onClick={() => setRequestOpen(true)}>
                <Plus className="mr-2 h-4 w-4" /> New Fuel Request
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
            title="Approved"
            value={stats.approved}
            subtitle="Ready for fulfillment"
            icon={CheckCircle2}
            iconBg="bg-emerald-50 dark:bg-emerald-500/[0.12]"
            iconColor="text-emerald-600"
          />
          <StatCard
            title="Rejected"
            value={stats.rejected}
            subtitle="Declined requests"
            icon={XCircle}
            iconBg="bg-brand-50 dark:bg-brand-500/[0.12]"
            iconColor="text-brand-600 dark:text-brand-300"
          />
          <StatCard
            title="Approved Litres"
            value={`${stats.totalLitres.toLocaleString()} L`}
            subtitle="Total approved volume"
            icon={Fuel}
            iconBg="bg-blue-50 dark:bg-blue-500/[0.12]"
            iconColor="text-blue-600"
          />
        </div>

        {/* Per-partner fuel summary (admin only) */}
        {isAdmin && perPartner.length > 0 && (
          <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-gray-800 p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-slate-500 dark:text-gray-400" />
                <h3 className="text-sm font-bold text-slate-800 dark:text-gray-100 tracking-tight">Fuel Recipients</h3>
                <span className="text-xs text-slate-400 dark:text-gray-500">({perPartner.length} partner{perPartner.length !== 1 ? 's' : ''})</span>
              </div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-gray-500">Approved + Fulfilled</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-theme-sm">
                <thead className="border-b border-gray-100 dark:border-white/[0.05]">
                  <tr className="text-left">
                    <th className="px-5 py-3 font-medium text-gray-500 text-theme-xs dark:text-gray-400">Partner</th>
                    <th className="px-5 py-3 font-medium text-gray-500 text-theme-xs dark:text-gray-400 text-right">Approved Litres</th>
                    <th className="px-5 py-3 font-medium text-gray-500 text-theme-xs dark:text-gray-400 text-right">Approved #</th>
                    <th className="px-5 py-3 font-medium text-gray-500 text-theme-xs dark:text-gray-400 text-right">Pending #</th>
                    <th className="px-5 py-3 font-medium text-gray-500 text-theme-xs dark:text-gray-400 text-right">Rejected #</th>
                    <th className="px-5 py-3 font-medium text-gray-500 text-theme-xs dark:text-gray-400">Stations Used</th>
                    <th className="px-5 py-3 font-medium text-gray-500 text-theme-xs dark:text-gray-400">Last Approved</th>
                    <th className="px-5 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
                  {perPartner.map((row) => (
                    <tr key={row.partnerId} className="hover:bg-gray-50 dark:hover:bg-white/[0.03] transition-colors">
                      <td className="px-5 py-4">
                        <div className="flex flex-col">
                          <span className="font-medium text-gray-800 text-theme-sm dark:text-white/90">{row.partnerName}</span>
                          {row.partnerEmail && <span className="text-theme-xs text-gray-500 dark:text-gray-400">{row.partnerEmail}</span>}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <span className="font-semibold text-success-600 dark:text-success-400">{row.approvedLitres.toLocaleString()} L</span>
                      </td>
                      <td className="px-5 py-4 text-right text-gray-700 dark:text-gray-200 font-medium">{row.approvedCount}</td>
                      <td className="px-5 py-4 text-right">
                        {row.pendingCount > 0 ? (
                          <span className="text-warning-600 dark:text-warning-400 font-medium">{row.pendingCount}</span>
                        ) : <span className="text-gray-300 dark:text-gray-600">0</span>}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {row.rejectedCount > 0 ? (
                          <span className="text-error-600 dark:text-error-400 font-medium">{row.rejectedCount}</span>
                        ) : <span className="text-gray-300 dark:text-gray-600">0</span>}
                      </td>
                      <td className="px-5 py-4">
                        {row.stations.size > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {Array.from(row.stations).map(s => (
                              <span key={s} className="inline-block px-2 py-0.5 rounded-full bg-gray-100 dark:bg-white/[0.06] text-theme-xs font-medium text-gray-600 dark:text-gray-300">
                                {s.charAt(0) + s.slice(1).toLowerCase()}
                              </span>
                            ))}
                          </div>
                        ) : <span className="text-gray-300 dark:text-gray-600">—</span>}
                      </td>
                      <td className="px-5 py-4 text-theme-xs text-gray-500 dark:text-gray-400">
                        {row.lastApprovedAt ? formatDate(row.lastApprovedAt) : '—'}
                      </td>
                      <td className="px-5 py-4">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-brand-500 hover:bg-brand-500/[0.08] hover:text-brand-600 dark:hover:text-brand-300"
                          onClick={() => setPartnerFilter(row.partnerId)}
                        >
                          View Requests
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-gray-200 dark:border-white/[0.08] bg-gray-50 dark:bg-white/[0.02]">
                    <td className="px-5 py-3 text-theme-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Total</td>
                    <td className="px-5 py-3 text-right font-bold text-success-600 dark:text-success-400">
                      {perPartner.reduce((s, r) => s + r.approvedLitres, 0).toLocaleString()} L
                    </td>
                    <td className="px-5 py-3 text-right font-bold text-gray-700 dark:text-gray-200">
                      {perPartner.reduce((s, r) => s + r.approvedCount, 0)}
                    </td>
                    <td className="px-5 py-3 text-right font-bold text-warning-600 dark:text-warning-400">
                      {perPartner.reduce((s, r) => s + r.pendingCount, 0)}
                    </td>
                    <td className="px-5 py-3 text-right font-bold text-error-600 dark:text-error-400">
                      {perPartner.reduce((s, r) => s + r.rejectedCount, 0)}
                    </td>
                    <td colSpan={3} />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* Filters (admin only) */}
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider">Partner</span>
              <Select value={partnerFilter} onValueChange={(v) => setPartnerFilter(v ?? 'ALL')}>
                <SelectTrigger className="w-56">
                  <SelectValue>
                    {partnerFilter === 'ALL'
                      ? 'All partners'
                      : (perPartner.find(p => p.partnerId === partnerFilter)?.partnerName ?? 'All partners')}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All partners</SelectItem>
                  {perPartner.map(p => (
                    <SelectItem key={p.partnerId} value={p.partnerId}>{p.partnerName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider">Status</span>
              <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? 'ALL')}>
                <SelectTrigger className="w-44">
                  <SelectValue>{statusFilter === 'ALL' ? 'All statuses' : statusFilter.charAt(0) + statusFilter.slice(1).toLowerCase()}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All statuses</SelectItem>
                  <SelectItem value="PENDING">Pending</SelectItem>
                  <SelectItem value="APPROVED">Approved</SelectItem>
                  <SelectItem value="REJECTED">Rejected</SelectItem>
                  <SelectItem value="FULFILLED">Fulfilled</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {(partnerFilter !== 'ALL' || statusFilter !== 'ALL') && (
              <Button
                variant="ghost"
                size="sm"
                className="text-slate-500 dark:text-gray-400"
                onClick={() => { setPartnerFilter('ALL'); setStatusFilter('ALL'); }}
              >
                Clear filters
              </Button>
            )}
            <span className="ml-auto text-xs text-slate-400 dark:text-gray-500">
              Showing {filteredRequests.length} of {requests.length}
            </span>
          </div>
        )}

        <DataTable
          data={filteredRequests as unknown as Record<string, unknown>[]}
          columns={columns}
          loading={isLoading}
          searchable
          searchKeys={['manualPlateNumber'] as never[]}
          searchPlaceholder="Search fuel requests..."
        />
      </div>

      {/* View dialog */}
      <Dialog open={!!viewing} onOpenChange={(v) => { if (!v) setViewing(undefined); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Fuel Request Details</DialogTitle></DialogHeader>
          {viewing && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.03] p-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400">Status</span>
                <StatusBadge status={viewing.status} />
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider">Partner</p>
                  <p className="font-medium text-slate-800 dark:text-gray-100">{viewing.partner?.name ?? '—'}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider">Submitted</p>
                  <p className="font-medium text-slate-800 dark:text-gray-100">{formatDate(viewing.createdAt)}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider">Plate Number</p>
                  <p className="font-medium text-slate-800 dark:text-gray-100">{plateOf(viewing)} {!viewing.truckId && <span className="ml-1 text-[10px] font-bold uppercase text-amber-600">(manual)</span>}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider">Trailer</p>
                  <p className="font-medium text-slate-800 dark:text-gray-100">{trailerOf(viewing) ?? '—'}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider">Product</p>
                  <p className="font-medium text-slate-800 dark:text-gray-100">{viewing.productType}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider">Quantity</p>
                  <p className="font-medium text-slate-800 dark:text-gray-100">{Number(viewing.quantityLitres).toLocaleString()} L</p>
                </div>
                <div className="col-span-2">
                  <p className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider">Fuel Station</p>
                  <p className="font-medium text-slate-800 dark:text-gray-100">{viewing.station ? viewing.station.charAt(0) + viewing.station.slice(1).toLowerCase() : '—'}</p>
                </div>
              </div>

              {viewing.notes && (
                <div className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-gray-800 p-3">
                  <p className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider mb-1">Notes</p>
                  <p className="text-sm text-slate-700 dark:text-gray-200 whitespace-pre-wrap">{viewing.notes}</p>
                </div>
              )}

              {viewing.status === 'REJECTED' && viewing.rejectionReason && (
                <div className="rounded-lg border border-brand-200 bg-brand-50 dark:bg-brand-500/[0.12] p-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300 mb-1">Rejection Reason</p>
                  <p className="text-sm text-brand-800 dark:text-brand-200">{viewing.rejectionReason}</p>
                  {viewing.reviewedAt && <p className="text-[11px] text-brand-600 dark:text-brand-300 mt-1">Reviewed {formatDate(viewing.reviewedAt)}</p>}
                </div>
              )}

              {viewing.status === 'APPROVED' && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-500/[0.12] p-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Approved</p>
                  {viewing.reviewedAt && <p className="text-[11px] text-emerald-600 mt-1">Reviewed {formatDate(viewing.reviewedAt)}</p>}
                </div>
              )}

              {isAdmin && viewing.status === 'PENDING' && (
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
                  <Button variant="outline" className="text-brand-600 dark:text-brand-300 border-brand-200 hover:bg-brand-50 dark:bg-brand-500/[0.12]" onClick={() => { setRejectTarget(viewing); setViewing(undefined); }}>
                    <X className="mr-2 h-4 w-4" /> Reject
                  </Button>
                  <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => { setApproveTarget(viewing); setViewing(undefined); }}>
                    <Check className="mr-2 h-4 w-4" /> Approve
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Approve confirm */}
      <ConfirmDialog
        open={!!approveTarget}
        onOpenChange={(v) => { if (!v) setApproveTarget(undefined); }}
        title="Approve fuel request?"
        description={`Approve ${approveTarget?.quantityLitres}L ${approveTarget?.productType} for ${approveTarget ? plateOf(approveTarget) : ''}.`}
        confirmLabel="Approve"
        loading={approveMutation.isPending}
        onConfirm={() => { if (approveTarget) approveMutation.mutate(approveTarget.id); }}
      />

      {/* New fuel request dialog (partner) */}
      <FuelRequestDialog open={requestOpen} onClose={() => setRequestOpen(false)} />

      {/* Reject dialog with reason */}
      <Dialog open={!!rejectTarget} onOpenChange={(v) => { if (!v) { setRejectTarget(undefined); setRejectReason(''); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reject fuel request</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-gray-300">
              Provide a reason. Partner will see it in notification and email.
            </p>
            <Textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Quantity exceeds monthly allocation"
              rows={4}
            />
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => { setRejectTarget(undefined); setRejectReason(''); }}>Cancel</Button>
              <Button
                className="bg-brand-500 hover:bg-brand-600"
                disabled={!rejectReason.trim() || rejectMutation.isPending}
                onClick={() => { if (rejectTarget) rejectMutation.mutate({ id: rejectTarget.id, reason: rejectReason.trim() }); }}
              >
                Reject Request
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
