'use client';

import { useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { TransportRequest, Trip } from '@/lib/types';
import { useAuth } from '@/contexts/AuthContext';
import { TopBar } from '@/components/shared/TopBar';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { TripTracker } from '@/components/shared/TripTracker';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Package, Truck, MapPin, Calendar, Building2, FileText, Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { formatDate, formatDateTime } from '@/lib/format';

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

export default function TransportRequestDetailPage() {
  const params = useParams();
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useAuth();
  const id = params?.id as string;
  const isAdmin = user?.role === 'ADMIN';

  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedTruckId, setSelectedTruckId] = useState('');
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [exchangeRate, setExchangeRate] = useState('');
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const { data: request, isLoading, error } = useQuery<TransportRequest>({
    queryKey: ['transport-request', id],
    queryFn: async () => {
      const { data } = await api.get(`/transport-requests/${id}`);
      return data.data;
    },
    enabled: !!id,
  });

  const canActOnRequest = isAdmin && (request?.status === 'PENDING' || request?.status === 'APPROVED');

  const { data: eligibleTrucks = [], isLoading: loadingTrucks } = useQuery<EligibleTruck[]>({
    queryKey: ['transport-request-eligible-trucks', id],
    queryFn: async () => {
      const { data } = await api.get(`/transport-requests/${id}/eligible-trucks`);
      return data.data;
    },
    enabled: !!id && assignOpen && isAdmin,
  });

  const selectedTruck = useMemo(
    () => eligibleTrucks.find(t => t.id === selectedTruckId),
    [eligibleTrucks, selectedTruckId],
  );

  const assignMut = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = {
        truckId: selectedTruckId,
        driverId: selectedDriverId,
      };
      if (exchangeRate && Number(exchangeRate) > 0) payload.exchangeRate = Number(exchangeRate);
      await api.post(`/transport-requests/${id}/approve-assign`, payload);
    },
    onSuccess: () => {
      toast.success('Approved and assigned');
      qc.invalidateQueries({ queryKey: ['transport-request', id] });
      qc.invalidateQueries({ queryKey: ['transport-requests'] });
      setAssignOpen(false);
      setSelectedTruckId('');
      setSelectedDriverId('');
      setExchangeRate('');
    },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Assign failed');
    },
  });

  const rejectMut = useMutation({
    mutationFn: async () => {
      await api.post(`/transport-requests/${id}/reject`, { reason: rejectReason.trim() });
    },
    onSuccess: () => {
      toast.success('Request rejected');
      qc.invalidateQueries({ queryKey: ['transport-request', id] });
      qc.invalidateQueries({ queryKey: ['transport-requests'] });
      setRejectOpen(false);
      setRejectReason('');
    },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Reject failed');
    },
  });

  if (isLoading) {
    return (
      <div className="flex flex-col h-full">
        <TopBar title="Transport Request" />
        <div className="flex-1 p-6 flex items-center justify-center">
          <p className="text-slate-500 dark:text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (error || !request) {
    return (
      <div className="flex flex-col h-full">
        <TopBar title="Transport Request" />
        <div className="flex-1 p-6 flex items-center justify-center">
          <p className="text-brand-600">Request not found</p>
        </div>
      </div>
    );
  }

  const cards = [
    {
      icon: Package,
      label: 'Product',
      value: request.product.replace('_', '-'),
      bg: 'bg-emerald-50 dark:bg-emerald-500/[0.12]',
      ic: 'text-emerald-600',
    },
    {
      icon: Truck,
      label: 'Capacity',
      value: `${Number(request.capacityLitres).toLocaleString()} L`,
      bg: 'bg-blue-50 dark:bg-blue-500/[0.12]',
      ic: 'text-blue-600',
    },
    {
      icon: Calendar,
      label: 'Loading Expected',
      value: formatDateTime(request.loadingExpectedAt),
      bg: 'bg-amber-50 dark:bg-amber-500/[0.12]',
      ic: 'text-amber-600',
    },
    {
      icon: Building2,
      label: 'Depot',
      value: request.depotName,
      bg: 'bg-violet-50 dark:bg-violet-500/[0.12]',
      ic: 'text-violet-600',
    },
  ];

  // Build a Trip-shaped object for TripTracker if trip exists
  const trackerTrip: Trip | null = request.trip
    ? ({
        id: request.trip.id,
        tripCode: request.trip.tripCode,
        status: request.trip.status as Trip['status'],
        truckId: '',
        driverId: '',
        truck: request.trip.truck ? ({ plateNumber: request.trip.truck.plateNumber } as unknown as Trip['truck']) : undefined,
        driver: request.trip.driver ? ({ fullName: request.trip.driver.fullName, phone: request.trip.driver.phone } as unknown as Trip['driver']) : undefined,
        loadingLocation: request.trip.loadingLocation ?? request.depotName,
        productType: request.trip.productType ?? request.product,
        volObsLitres: 0,
        allowableLossPercent: 0,
        createdAt: request.trip.createdAt ?? request.createdAt,
        closedAt: request.trip.closedAt ?? undefined,
        locationUpdates: request.trip.locationUpdates ?? [],
      } as unknown as Trip)
    : null;

  return (
    <div className="flex flex-col h-full">
      <TopBar title={`Request ${request.id.slice(0, 8)}`} />
      <div className="flex-1 p-4 sm:p-6 overflow-auto space-y-6">
        <Button
          variant="ghost"
          size="sm"
          className="text-slate-600 dark:text-gray-300"
          onClick={() => router.push('/transport-requests')}
        >
          <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back
        </Button>

        <PageHeader
          title={`Transport Request`}
          subtitle={`Submitted ${formatDate(request.createdAt)}`}
          actions={
            <div className="flex items-center gap-2">
              <StatusBadge status={request.status} />
              {canActOnRequest && (
                <>
                  <Button
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    onClick={() => setAssignOpen(true)}
                  >
                    <Check className="mr-1.5 h-3.5 w-3.5" /> Approve & Assign
                  </Button>
                  {request.status === 'PENDING' && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-brand-700 dark:text-brand-300 border-red-300 hover:bg-brand-50 dark:bg-brand-500/[0.12]"
                      onClick={() => setRejectOpen(true)}
                    >
                      <X className="mr-1.5 h-3.5 w-3.5" /> Reject
                    </Button>
                  )}
                </>
              )}
            </div>
          }
        />

        {/* Quick info cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {cards.map((c, i) => {
            const Icon = c.icon;
            return (
              <div key={i} className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-gray-800 p-4">
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${c.bg} mb-3`}>
                  <Icon className={`h-4 w-4 ${c.ic}`} />
                </div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400 mb-1">{c.label}</p>
                <p className="text-sm font-bold text-slate-800 dark:text-gray-100">{c.value}</p>
              </div>
            );
          })}
        </div>

        {/* Client info (admin only) */}
        {user?.role === 'ADMIN' && request.client && (
          <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-gray-800 p-5">
            <h3 className="text-sm font-bold text-slate-800 dark:text-gray-100 tracking-tight mb-3">Client</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider">Name</p>
                <p className="font-medium text-slate-800 dark:text-gray-100">{request.client.name}</p>
              </div>
              {request.client.contactPerson && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider">Contact</p>
                  <p className="font-medium text-slate-800 dark:text-gray-100">{request.client.contactPerson}</p>
                </div>
              )}
              {request.client.phone && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider">Phone</p>
                  <p className="font-medium text-slate-800 dark:text-gray-100">{request.client.phone}</p>
                </div>
              )}
              {request.client.email && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider">Email</p>
                  <p className="font-medium text-slate-800 dark:text-gray-100">{request.client.email}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Delivery + notes */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {request.deliveryLocation && (
            <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-gray-800 p-5">
              <div className="flex items-center gap-2 mb-2">
                <MapPin className="h-4 w-4 text-slate-500 dark:text-gray-400" />
                <h3 className="text-sm font-bold text-slate-800 dark:text-gray-100 tracking-tight">Delivery Location</h3>
              </div>
              <p className="text-sm text-slate-700 dark:text-gray-200">{request.deliveryLocation}</p>
            </div>
          )}
          {request.notes && (
            <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-gray-800 p-5">
              <div className="flex items-center gap-2 mb-2">
                <FileText className="h-4 w-4 text-slate-500 dark:text-gray-400" />
                <h3 className="text-sm font-bold text-slate-800 dark:text-gray-100 tracking-tight">Notes</h3>
              </div>
              <p className="text-sm text-slate-700 dark:text-gray-200 whitespace-pre-wrap">{request.notes}</p>
            </div>
          )}
        </div>

        {/* Rejection reason */}
        {request.status === 'REJECTED' && request.rejectionReason && (
          <div className="rounded-2xl border border-brand-200 bg-brand-50 dark:bg-brand-500/[0.12] p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300 mb-1">Rejection Reason</p>
            <p className="text-sm text-brand-800 dark:text-brand-200">{request.rejectionReason}</p>
            {request.reviewedAt && (
              <p className="text-[11px] text-brand-600 dark:text-brand-300 mt-2">Reviewed {formatDate(request.reviewedAt)}</p>
            )}
          </div>
        )}

        {/* Linked trip + tracking */}
        {trackerTrip ? (
          <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-gray-800 p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-gray-100 tracking-tight">Tracking</h3>
                <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
                  Trip <span className="font-mono font-semibold text-brand-600 dark:text-brand-300">{trackerTrip.tripCode}</span>
                  {trackerTrip.truck?.plateNumber && (
                    <> · Truck <span className="font-semibold">{trackerTrip.truck.plateNumber}</span></>
                  )}
                  {trackerTrip.driver?.fullName && (
                    <> · Driver <span className="font-semibold">{trackerTrip.driver.fullName}</span></>
                  )}
                </p>
              </div>
            </div>
            <TripTracker trip={trackerTrip} />
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.02] p-8 text-center">
            <Truck className="h-10 w-10 mx-auto text-slate-400 dark:text-gray-500 mb-3" />
            <p className="text-sm font-medium text-slate-600 dark:text-gray-300">
              {request.status === 'PENDING' && 'Waiting for admin review'}
              {request.status === 'APPROVED' && 'Approved — waiting for trip assignment'}
              {request.status === 'REJECTED' && 'Request was rejected'}
              {request.status === 'CANCELLED' && 'Request was cancelled'}
            </p>
            <p className="text-xs text-slate-400 dark:text-gray-500 mt-1">
              Tracking will be available once a truck is assigned.
            </p>
          </div>
        )}
      </div>

      {/* Approve & Assign dialog */}
      <Dialog open={assignOpen} onOpenChange={(v) => { if (!v) { setAssignOpen(false); setSelectedTruckId(''); setSelectedDriverId(''); setExchangeRate(''); } }}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>Approve &amp; Assign Truck</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.03] p-3">
              <p className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider mb-2">Request</p>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-slate-500 dark:text-gray-400">Client: </span>
                  <span className="font-semibold text-slate-800 dark:text-gray-100">{request.client?.name ?? '—'}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-gray-400">Product: </span>
                  <span className="font-semibold text-slate-800 dark:text-gray-100">{request.product.replace('_', '-')}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-gray-400">Capacity: </span>
                  <span className="font-semibold text-slate-800 dark:text-gray-100">{Number(request.capacityLitres).toLocaleString()} L</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-gray-400">Depot: </span>
                  <span className="font-semibold text-slate-800 dark:text-gray-100">{request.depotName}</span>
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider mb-1.5 block">
                Eligible Truck {!loadingTrucks && <span className="text-slate-400 dark:text-gray-500 normal-case font-normal">({eligibleTrucks.length} available)</span>}
              </label>
              {loadingTrucks ? (
                <p className="text-sm text-slate-500 dark:text-gray-400 py-2">Loading trucks...</p>
              ) : eligibleTrucks.length === 0 ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-500/[0.12] p-3">
                  <p className="text-sm text-amber-800 dark:text-amber-200 font-medium">No trucks available with sufficient capacity.</p>
                  <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">All matching trucks are busy or none have the capacity for {Number(request.capacityLitres).toLocaleString()} L {request.product}.</p>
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
                        request.product === 'PMS' ? t.capacityPMS :
                        request.product === 'AGO' ? t.capacityAGO :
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

            {selectedTruck && (
              <div>
                <label className="text-xs font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider mb-1.5 block">Driver</label>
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
              <Button variant="outline" onClick={() => setAssignOpen(false)}>Cancel</Button>
              <Button
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                disabled={!selectedTruckId || !selectedDriverId || assignMut.isPending}
                onClick={() => assignMut.mutate()}
              >
                <Check className="mr-2 h-4 w-4" /> Approve &amp; Assign
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reject dialog */}
      <Dialog open={rejectOpen} onOpenChange={(v) => { if (!v) { setRejectOpen(false); setRejectReason(''); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reject transport request</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-gray-300">Provide a reason. Client will be notified.</p>
            <Textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. No trucks available for requested date"
              rows={4}
            />
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => { setRejectOpen(false); setRejectReason(''); }}>Cancel</Button>
              <Button
                className="bg-brand-500 hover:bg-brand-600"
                disabled={!rejectReason.trim() || rejectMut.isPending}
                onClick={() => rejectMut.mutate()}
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
