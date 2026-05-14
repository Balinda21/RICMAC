'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { use, useState } from 'react';
import { Trip, LocationUpdate, Document } from '@/lib/types';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { TopBar } from '@/components/shared/TopBar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate, formatDateTime, formatLitres, formatCurrency, formatNumber } from '@/lib/format';
import {
  ArrowLeft, MapPin, FileText, X, CheckCircle, Loader2,
  Package, Truck, UserCheck, Droplets, DollarSign,
  TrendingDown, Clock, BarChart3, Upload, Download, Eye,
  Navigation, Gauge, Calendar,
} from 'lucide-react';
import { TripTracker } from '@/components/shared/TripTracker';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { useAlert } from '@/contexts/AlertContext';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { UPDATE_TYPES, LOCATION_STATUSES } from '@/lib/constants';
import { cn } from '@/lib/utils';

/* ─── tiny helpers ───────────────────────────────────────────── */

function SectionCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn(
      'bg-white dark:bg-gray-800 rounded-2xl border border-slate-100 dark:border-white/[0.06] overflow-hidden',
      'shadow-[0_1px_3px_rgba(15,23,42,0.04),0_8px_24px_-6px_rgba(15,23,42,0.07)]',
      className,
    )}>
      {children}
    </div>
  );
}

function SectionHeader({
  icon: Icon, iconBg, title, subtitle, action,
}: {
  icon: React.ElementType; iconBg: string; title: string; subtitle?: string; action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between px-5 py-4 border-b border-slate-50 dark:border-white/[0.04]">
      <div className="flex items-center gap-3">
        <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center shrink-0', iconBg)}>
          <Icon className="w-4 h-4" />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-800 dark:text-gray-100">{title}</p>
          {subtitle && <p className="text-[11px] text-slate-400 dark:text-gray-500 font-medium">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-slate-50 dark:border-white/[0.04] last:border-0">
      <span className="text-xs font-semibold uppercase tracking-[0.07em] text-slate-400 dark:text-gray-500 w-44 shrink-0">{label}</span>
      <span className="text-sm font-semibold text-slate-700 dark:text-gray-200 text-right">{value ?? '—'}</span>
    </div>
  );
}

/* ─── dialogs ─────────────────────────────────────────────────── */

function CloseDialog({ tripId, open, onClose, onClosed }: { tripId: string; open: boolean; onClose: () => void; onClosed?: () => void }) {
  const qc = useQueryClient();
  const [qty, setQty] = useState('');
  const [vol20c, setVol20c] = useState('');
  const mutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post(`/trips/${tripId}/close`, {
        offloadingQty: Number(qty),
        vol20cLitres: Number(vol20c),
      });
      return data.data;
    },
    onSuccess: () => {
      toast.success('Trip closed successfully');
      qc.invalidateQueries({ queryKey: ['trip', tripId] });
      qc.invalidateQueries({ queryKey: ['trips'] });
      onClose();
      onClosed?.();
    },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Close failed');
    },
  });

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Close Trip</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Volume at 20°C (L) *</Label>
            <Input type="number" step="0.01" value={vol20c} onChange={(e) => setVol20c(e.target.value)} placeholder="e.g. 44418" />
            <p className="text-xs text-slate-400 dark:text-gray-500">Loaded volume corrected to 20°C, recorded at depot departure.</p>
          </div>
          <div className="space-y-2">
            <Label>Offloading Quantity (L) *</Label>
            <Input type="number" step="0.01" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="e.g. 44162" />
          </div>
          <div className="flex gap-3 justify-end">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700"
              onClick={() => mutation.mutate()}
              disabled={!qty || !vol20c || mutation.isPending}
            >
              {mutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />}
              Close Trip
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const SUGGESTED_PLACES = [
  'Mombasa, KE', 'Nairobi, KE', 'Naivasha, KE', 'Eldoret, KE',
  'Malaba, KE/UG', 'Kampala, UG', 'Kigali, RW', 'Goma, DRC',
];

function LocationDialog({ tripId, open, onClose }: { tripId: string; open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const alert = useAlert();
  const [form, setForm] = useState({ location: '', updateType: 'MORNING', status: 'ON_ROUTE', notes: '' });

  function resetForm() {
    setForm({ location: '', updateType: 'MORNING', status: 'ON_ROUTE', notes: '' });
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post('/locations', { tripId, ...form });
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trip', tripId] });
      resetForm();
      onClose();
      const isArrived = form.status === 'ARRIVED';
      const isOffloaded = form.status === 'OFFLOADED';
      alert.success(
        isArrived ? 'Arrival recorded' : isOffloaded ? 'Offload recorded' : 'Location updated',
        isArrived
          ? 'Trip marked as DELIVERED. Admin can now close it with final figures.'
          : isOffloaded
            ? 'Truck released and now AVAILABLE for the next trip.'
            : `Update logged at ${form.location}. Trip continues on route.`,
      );
    },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Failed to submit update');
    },
  });

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { resetForm(); onClose(); } }}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Submit Location Update</DialogTitle>
        </DialogHeader>
        <div className="space-y-5 mt-2">
          <div>
            <Label>Location *</Label>
            <Input
              value={form.location}
              onChange={(e) => setForm(f => ({ ...f, location: e.target.value }))}
              placeholder="e.g. Naivasha, KE"
              autoFocus
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {SUGGESTED_PLACES.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setForm(f => ({ ...f, location: p }))}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-xs font-medium transition-colors',
                    form.location === p
                      ? 'bg-brand-500 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/[0.05] dark:text-gray-300 dark:hover:bg-white/[0.08]',
                  )}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Update Type</Label>
              <Select value={form.updateType} onValueChange={(v) => setForm(f => ({ ...f, updateType: v ?? '' }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{UPDATE_TYPES.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm(f => ({ ...f, status: v ?? '' }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{LOCATION_STATUSES.map(s => <SelectItem key={s} value={s}>{s.replace(/_/g, ' ')}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          {(form.status === 'ARRIVED' || form.status === 'OFFLOADED') && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-warning-50 dark:bg-warning-500/[0.1] border border-warning-400/30">
              <Navigation className="w-4 h-4 text-warning-600 dark:text-warning-400 mt-0.5 shrink-0" />
              <p className="text-xs text-warning-700 dark:text-warning-400 leading-relaxed">
                {form.status === 'ARRIVED'
                  ? 'Submitting will mark the trip as DELIVERED.'
                  : 'Submitting will release the truck back to AVAILABLE.'}
              </p>
            </div>
          )}

          <div>
            <Label>Notes</Label>
            <Textarea
              value={form.notes}
              onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="Optional notes — delays, fuel stops, road conditions..."
              rows={3}
            />
          </div>

          <div className="flex gap-3 justify-end pt-2">
            <Button variant="outline" onClick={() => { resetForm(); onClose(); }}>Cancel</Button>
            <Button
              className="bg-brand-500 hover:bg-brand-600"
              onClick={() => mutation.mutate()}
              disabled={!form.location.trim() || mutation.isPending}
            >
              {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Submit update
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ─── document preview modal ──────────────────────────────────── */

function DocPreviewModal({ doc, onClose }: { doc: Document; onClose: () => void }) {
  const fileUrl = `${process.env.NEXT_PUBLIC_SOCKET_URL}${doc.fileUrl}`;
  const ext = doc.fileName.split('.').pop()?.toLowerCase() ?? '';
  const isImage = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'].includes(ext);
  const isPdf = ext === 'pdf';
  const [downloading, setDownloading] = useState(false);

  async function handleDownload() {
    setDownloading(true);
    try {
      const res = await fetch(fileUrl);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Download failed');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/80 backdrop-blur-sm">
      {/* header bar */}
      <div className="flex items-center justify-between px-5 py-3 bg-slate-900/90 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-violet-500/20 border border-violet-400/30 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4 text-violet-300" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white truncate">{doc.fileName}</p>
            <p className="text-[11px] text-slate-400 dark:text-gray-500 font-medium">
              {doc.documentType.replace(/_/g, ' ')}
              {doc.fileSize ? ` · ${(doc.fileSize / 1024).toFixed(0)} KB` : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 ml-4">
          <Button
            size="sm"
            variant="ghost"
            className="h-8 px-3 text-xs font-semibold text-slate-300 dark:text-gray-600 hover:text-white hover:bg-white/10 gap-1.5"
            onClick={handleDownload}
            disabled={downloading}
          >
            {downloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Download
          </Button>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 dark:text-gray-600 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* content */}
      <div className="flex-1 overflow-auto flex items-center justify-center p-4">
        {isPdf && (
          <iframe
            src={fileUrl}
            className="w-full h-full rounded-lg"
            style={{ minHeight: '70vh' }}
            title={doc.fileName}
          />
        )}
        {isImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={fileUrl}
            alt={doc.fileName}
            className="max-w-full max-h-full rounded-lg shadow-2xl object-contain"
          />
        )}
        {!isPdf && !isImage && (
          <div className="text-center py-16 px-8">
            <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center mx-auto mb-4">
              <FileText className="w-7 h-7 text-slate-300 dark:text-gray-600" />
            </div>
            <p className="text-white font-bold text-lg mb-2">{doc.fileName}</p>
            <p className="text-slate-400 dark:text-gray-500 text-sm mb-6">Preview not available for this file type</p>
            <Button
              className="bg-white dark:bg-gray-800 text-slate-900 dark:text-white hover:bg-slate-100 dark:bg-white/[0.06] font-semibold gap-2"
              onClick={handleDownload}
              disabled={downloading}
            >
              {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Download File
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── documents tab ───────────────────────────────────────────── */

function DocumentsTab({ tripId, documents }: { tripId: string; documents: Document[] }) {
  const qc = useQueryClient();
  const [uploading, setUploading] = useState(false);
  const [docType, setDocType] = useState('AA_DOCUMENT');
  const [previewDoc, setPreviewDoc] = useState<Document | null>(null);
  const DOC_TYPES = ['AA_DOCUMENT', 'DELIVERY_NOTE', 'WAYBILL', 'INSPECTION_REPORT', 'OTHER'];

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append('tripId', tripId);
      form.append('documentType', docType);
      form.append('file', file);
      await api.post('/documents/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Document uploaded');
      qc.invalidateQueries({ queryKey: ['trip', tripId] });
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  const deleteMutation = useMutation({
    mutationFn: async (docId: string) => { await api.delete(`/documents/${docId}`); },
    onSuccess: () => { toast.success('Deleted'); qc.invalidateQueries({ queryKey: ['trip', tripId] }); },
    onError: () => toast.error('Delete failed'),
  });

  return (
    <>
      {previewDoc && <DocPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />}

      <SectionCard>
        <SectionHeader
          icon={FileText}
          iconBg="bg-violet-50 dark:bg-violet-500/[0.12] text-violet-600"
          title="Documents"
          subtitle={`${documents.length} file${documents.length !== 1 ? 's' : ''} attached`}
          action={
            <div className="flex items-center gap-2">
              <Select value={docType} onValueChange={(v) => setDocType(v ?? 'AA_DOCUMENT')}>
                <SelectTrigger className="h-8 w-40 text-xs border-slate-200 dark:border-white/[0.08]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>{DOC_TYPES.map(d => <SelectItem key={d} value={d}>{d.replace(/_/g, ' ')}</SelectItem>)}</SelectContent>
              </Select>
              <label className="cursor-pointer">
                <div className="flex items-center gap-1.5 h-8 px-3 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold transition-colors pointer-events-none">
                  {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  Upload
                </div>
                <input type="file" className="absolute opacity-0 -z-10 w-0" onChange={handleUpload} disabled={uploading} />
              </label>
            </div>
          }
        />
        {!documents.length ? (
          <div className="py-16 text-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center mx-auto mb-3">
              <FileText className="w-5 h-5 text-slate-400 dark:text-gray-500" />
            </div>
            <p className="text-sm font-semibold text-slate-500 dark:text-gray-400">No documents uploaded</p>
            <p className="text-xs text-slate-400 dark:text-gray-500 mt-0.5">Upload delivery notes, waybills or reports</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-50 dark:divide-white/[0.04]">
            {documents.map((doc) => {
              const ext = doc.fileName.split('.').pop()?.toLowerCase() ?? '';
              const canPreview = ['pdf', 'jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext);
              return (
                <div key={doc.id} className="flex items-center gap-4 px-5 py-3.5 hover:bg-slate-50/60 transition-colors">
                  <div className="w-9 h-9 rounded-xl bg-violet-50 dark:bg-violet-500/[0.12] border border-violet-100 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4 text-violet-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-700 dark:text-gray-200 truncate">{doc.fileName}</p>
                    <p className="text-[11px] text-slate-400 dark:text-gray-500 font-medium mt-0.5">
                      {doc.documentType.replace(/_/g, ' ')} · {formatDate(doc.createdAt)}
                      {doc.fileSize ? ` · ${(doc.fileSize / 1024).toFixed(0)} KB` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost" size="sm"
                      className="h-8 px-3 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:bg-blue-500/[0.12] gap-1"
                      onClick={() => setPreviewDoc(doc)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {canPreview ? 'View' : 'Open'}
                    </Button>
                    <Button
                      variant="ghost" size="sm"
                      className="h-8 w-8 p-0 text-slate-400 dark:text-gray-500 hover:text-brand-600 dark:text-brand-300 hover:bg-brand-50 dark:bg-brand-500/[0.12]"
                      onClick={() => deleteMutation.mutate(doc.id)}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>
    </>
  );
}

/* ─── invoice from trip dialog ───────────────────────────────── */

function InvoiceFromTripDialog({ trip, open, onClose }: { trip: Trip; open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const alert = useAlert();

  const offload = Number(trip.offloadingQty ?? 0);
  const transportRate = Number(trip.transportRatePerL ?? 0);
  const productRate = Number(trip.productRatePerL ?? 0);
  const excess = Number(trip.excessLossL ?? 0);
  const fx = Number(trip.exchangeRate ?? 0);

  const defaultTransportUSD = offload * transportRate;
  const defaultDebitUSD = excess * productRate;
  const defaultTransportRWF = fx > 0 ? defaultTransportUSD * fx : 0;
  const defaultFuelRWF = fx > 0 ? defaultDebitUSD * fx : 0;
  const today = new Date().toISOString().slice(0, 10);
  const closeDay = trip.closedAt ? new Date(trip.closedAt).toISOString().slice(0, 10) : today;

  const [form, setForm] = useState({
    periodStart: closeDay,
    periodEnd: closeDay,
    transportAmountUSD: defaultTransportUSD ? defaultTransportUSD.toFixed(4) : '',
    transportAmountRWF: defaultTransportRWF ? Math.round(defaultTransportRWF).toString() : '',
    fuelAmountRWF: defaultFuelRWF ? Math.round(defaultFuelRWF).toString() : '0',
    totalPayableRWF: '',
    notes: '',
    recipientEmail: '',
    recipientName: '',
  });

  // Auto-derive total = transport + fuel when user edits parts
  const autoTotal = (Number(form.transportAmountRWF) || 0) + (Number(form.fuelAmountRWF) || 0);
  const totalToSubmit = form.totalPayableRWF ? Number(form.totalPayableRWF) : autoTotal;

  function set<K extends keyof typeof form>(k: K, v: string) { setForm(f => ({ ...f, [k]: v })); }

  const mutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post('/invoices', {
        tripId: trip.id,
        periodStart: new Date(form.periodStart).toISOString(),
        periodEnd: new Date(form.periodEnd).toISOString(),
        transportAmountUSD: Number(form.transportAmountUSD),
        transportAmountRWF: Number(form.transportAmountRWF),
        fuelAmountRWF: Number(form.fuelAmountRWF),
        totalPayableRWF: totalToSubmit,
        notes: form.notes || undefined,
        recipientEmail: form.recipientEmail || undefined,
        recipientName: form.recipientName || undefined,
      });
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['trip', trip.id] });
      onClose();
      alert.success(
        'Invoice created',
        form.recipientEmail
          ? 'Invoice generated for this trip and emailed.'
          : 'Invoice generated for this trip.',
      );
    },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Failed to create invoice');
    },
  });

  const canSubmit = form.periodStart && form.periodEnd &&
    form.transportAmountUSD && form.transportAmountRWF &&
    form.fuelAmountRWF && totalToSubmit > 0;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Create Invoice — {trip.tripCode}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="p-3 bg-slate-50 dark:bg-white/[0.03] rounded-xl text-xs border border-slate-100 dark:border-white/[0.06] grid grid-cols-2 gap-2">
            <div><span className="text-slate-500 dark:text-gray-400">Offloaded:</span> <strong>{formatLitres(offload)}</strong></div>
            <div><span className="text-slate-500 dark:text-gray-400">Transport rate:</span> <strong>${transportRate}</strong></div>
            <div><span className="text-slate-500 dark:text-gray-400">Product rate:</span> <strong>${productRate}</strong></div>
            <div><span className="text-slate-500 dark:text-gray-400">FX:</span> <strong>{fx || '—'}</strong></div>
            <div><span className="text-slate-500 dark:text-gray-400">Excess loss:</span> <strong>{formatLitres(excess)}</strong></div>
            <div><span className="text-slate-500 dark:text-gray-400">Auto total:</span> <strong>{formatNumber(autoTotal, 0)} RWF</strong></div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2"><Label>Period Start *</Label><Input type="date" value={form.periodStart} onChange={(e) => set('periodStart', e.target.value)} /></div>
            <div className="space-y-2"><Label>Period End *</Label><Input type="date" value={form.periodEnd} onChange={(e) => set('periodEnd', e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2"><Label>Transport (USD) *</Label><Input type="number" step="0.0001" value={form.transportAmountUSD} onChange={(e) => set('transportAmountUSD', e.target.value)} /></div>
            <div className="space-y-2"><Label>Transport (RWF) *</Label><Input type="number" step="1" value={form.transportAmountRWF} onChange={(e) => set('transportAmountRWF', e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2"><Label>Fuel / Debit (RWF) *</Label><Input type="number" step="1" value={form.fuelAmountRWF} onChange={(e) => set('fuelAmountRWF', e.target.value)} /></div>
            <div className="space-y-2"><Label>Total Payable (RWF)</Label><Input type="number" step="1" value={form.totalPayableRWF} onChange={(e) => set('totalPayableRWF', e.target.value)} placeholder={`auto: ${Math.round(autoTotal)}`} /></div>
          </div>
          <div className="space-y-2"><Label>Notes</Label><Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={2} /></div>

          <div className="border-t border-slate-100 dark:border-white/[0.06] pt-4 space-y-3">
            <p className="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider">Send by Email (optional)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Recipient Name</Label><Input value={form.recipientName} onChange={(e) => set('recipientName', e.target.value)} /></div>
              <div className="space-y-2"><Label>Recipient Email</Label><Input type="email" value={form.recipientEmail} onChange={(e) => set('recipientEmail', e.target.value)} /></div>
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button className="bg-brand-500 hover:bg-brand-600" onClick={() => mutation.mutate()} disabled={!canSubmit || mutation.isPending}>
              {mutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <DollarSign className="mr-2 h-4 w-4" />}
              {form.recipientEmail ? 'Create & Send' : 'Create Invoice'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ─── main page ───────────────────────────────────────────────── */

const TABS = ['overview', 'locations', 'documents', 'financials'] as const;
type Tab = typeof TABS[number];

export default function TripDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('overview');
  const [closeOpen, setCloseOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const qc = useQueryClient();

  const { data: trip, isLoading } = useQuery<Trip>({
    queryKey: ['trip', id],
    queryFn: async () => {
      const { data } = await api.get(`/trips/${id}`);
      return data.data;
    },
  });

  if (isLoading) return (
    <div className="flex flex-col h-full bg-slate-50/50">
      <TopBar />
      <div className="p-6 space-y-4">
        <Skeleton className="h-10 w-56 rounded-xl" />
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </div>
  );

  if (!trip) return (
    <div className="flex flex-col h-full bg-slate-50/50">
      <TopBar />
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center mx-auto mb-4">
            <Package className="w-6 h-6 text-slate-400 dark:text-gray-500" />
          </div>
          <p className="text-slate-700 dark:text-gray-200 font-bold">Trip not found</p>
          <Link href="/trips" className="text-sm text-brand-600 dark:text-brand-300 font-semibold mt-1 inline-block hover:underline">Back to trips</Link>
        </div>
      </div>
    </div>
  );

  const canClose = (user?.role === 'ADMIN' || user?.role === 'PARTNER') && trip.status === 'DELIVERED';
  const canAddLocation = trip.status === 'ASSIGNED' || trip.status === 'IN_TRANSIT';
  const showFinancials = user?.role === 'ADMIN' && trip.status === 'CLOSED';
  const canInvoice = user?.role === 'ADMIN' && trip.status === 'CLOSED' && !trip.invoice;

  const visibleTabs = [
    { key: 'overview', label: 'Overview' },
    { key: 'locations', label: `Locations (${trip.locationUpdates?.length ?? 0})` },
    { key: 'documents', label: `Documents (${trip.documents?.length ?? 0})` },
    ...(showFinancials ? [{ key: 'financials', label: 'Financials' }] : []),
  ] as { key: Tab; label: string }[];

  return (
    <div className="flex flex-col h-full bg-slate-50/50">
      <TopBar title={trip.tripCode} />

      <div className="flex-1 p-4 sm:p-6 overflow-auto space-y-5">

        {/* ── Page header ─────────────────────────────────────── */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/trips">
              <button className="w-9 h-9 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-gray-800 flex items-center justify-center text-slate-500 dark:text-gray-400 hover:text-slate-800 dark:text-gray-100 hover:border-slate-300 transition-colors shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <ArrowLeft className="w-4 h-4" />
              </button>
            </Link>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-black text-slate-900 dark:text-white font-mono tracking-tight">{trip.tripCode}</h1>
                <StatusBadge status={trip.status} />
              </div>
              <p className="text-xs text-slate-400 dark:text-gray-500 font-medium mt-0.5 flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Created {formatDateTime(trip.createdAt)}
                {trip.closedAt && <> · Closed {formatDateTime(trip.closedAt)}</>}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {canAddLocation && (
              <Button
                variant="outline"
                size="sm"
                className="h-9 rounded-xl border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-gray-300 font-semibold text-xs hover:border-slate-300"
                onClick={() => setLocationOpen(true)}
              >
                <MapPin className="mr-1.5 h-3.5 w-3.5" /> Add Location
              </Button>
            )}
            {canClose && (
              <Button
                size="sm"
                className="h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 font-semibold text-xs shadow-sm shadow-emerald-200"
                onClick={() => setCloseOpen(true)}
              >
                <CheckCircle className="mr-1.5 h-3.5 w-3.5" /> Close Trip
              </Button>
            )}
            {canInvoice && (
              <Button
                size="sm"
                className="h-9 rounded-xl bg-brand-500 hover:bg-brand-600 font-semibold text-xs shadow-sm"
                onClick={() => setInvoiceOpen(true)}
              >
                <DollarSign className="mr-1.5 h-3.5 w-3.5" /> Create Invoice
              </Button>
            )}
            {trip.invoice && user?.role === 'ADMIN' && (
              <Link href={`/invoices`}>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-9 rounded-xl border-slate-200 dark:border-white/[0.08] font-semibold text-xs"
                >
                  <DollarSign className="mr-1.5 h-3.5 w-3.5" /> View Invoice
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* ── Quick chips ──────────────────────────────────────── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { icon: Truck, label: 'Truck', value: trip.truck?.plateNumber ?? '—', bg: 'bg-amber-50 dark:bg-amber-500/[0.12]', ic: 'text-amber-600' },
            { icon: UserCheck, label: 'Driver', value: trip.driver?.fullName ?? '—', bg: 'bg-blue-50 dark:bg-blue-500/[0.12]', ic: 'text-blue-600' },
            { icon: Package, label: 'Product', value: trip.productType ?? '—', bg: 'bg-emerald-50 dark:bg-emerald-500/[0.12]', ic: 'text-emerald-600' },
            { icon: Droplets, label: 'Volume (20°C)', value: formatLitres(trip.vol20cLitres), bg: 'bg-cyan-50', ic: 'text-cyan-600' },
          ].map(({ icon: Icon, label, value, bg, ic }) => (
            <div key={label} className="bg-white dark:bg-gray-800 rounded-2xl border border-slate-100 dark:border-white/[0.06] px-4 py-3.5 flex items-center gap-3 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
              <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center shrink-0', bg)}>
                <Icon className={cn('w-4 h-4', ic)} />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.07em] text-slate-400 dark:text-gray-500">{label}</p>
                <p className="text-sm font-bold text-slate-800 dark:text-gray-100 truncate">{value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* ── Tabs ─────────────────────────────────────────────── */}
        <div className="flex items-center gap-1 bg-white dark:bg-gray-800 border border-slate-100 dark:border-white/[0.06] rounded-2xl p-1 shadow-[0_1px_3px_rgba(15,23,42,0.04)] w-fit">
          {visibleTabs.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={cn(
                'px-4 py-2 rounded-xl text-xs font-bold transition-all duration-150',
                tab === key
                  ? 'bg-brand-500 text-white shadow-sm'
                  : 'text-slate-500 dark:text-gray-400 hover:text-slate-700 dark:text-gray-200 hover:bg-slate-50 dark:bg-white/[0.03]',
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {/* ── Overview ─────────────────────────────────────────── */}
        {tab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Trip details */}
            <SectionCard>
              <SectionHeader icon={Package} iconBg="bg-blue-50 dark:bg-blue-500/[0.12] text-blue-600" title="Trip Details" subtitle="Core trip information" />
              <div className="px-5 py-1">
                <DetailRow label="Trip Code" value={<span className="font-mono font-bold text-slate-900 dark:text-white">{trip.tripCode}</span>} />
                <DetailRow label="Status" value={<StatusBadge status={trip.status} />} />
                <DetailRow label="Truck" value={trip.truck?.plateNumber} />
                <DetailRow label="Trailer Plate" value={trip.trailerPlate} />
                <DetailRow label="Driver" value={trip.driver?.fullName} />
                <DetailRow label="Loading Location" value={trip.loadingLocation?.replace(/_/g, ' ')} />
                <DetailRow label="Product Type" value={trip.productType} />
                <DetailRow label="Depot" value={trip.depotName} />
                <DetailRow label="AA Number" value={trip.aaNumber} />
                <DetailRow label="Created" value={formatDateTime(trip.createdAt)} />
                {trip.closedAt && <DetailRow label="Closed" value={formatDateTime(trip.closedAt)} />}
              </div>
            </SectionCard>

            {/* Volume & loss */}
            <SectionCard>
              <SectionHeader icon={Gauge} iconBg="bg-cyan-50 text-cyan-600" title="Volume & Loss" subtitle="Loading vs offloading figures" />
              <div className="px-5 py-1">
                <DetailRow label="Observed Volume" value={formatLitres(trip.volObsLitres)} />
                <DetailRow label="Volume at 20°C" value={formatLitres(trip.vol20cLitres)} />
                {trip.offloadingQty !== undefined && trip.offloadingQty !== null && (
                  <>
                    <DetailRow label="Offloading Qty" value={formatLitres(trip.offloadingQty)} />
                    <DetailRow label="Total Loss" value={formatLitres(trip.totalLossL)} />
                    <DetailRow label="Allowable Loss %" value={`${trip.allowableLossPercent}%`} />
                    <DetailRow label="Allowable Loss (L)" value={formatLitres(trip.allowableLossL)} />
                    <DetailRow label="Excess Loss (L)" value={
                      <span className={cn('font-bold', Number(trip.excessLossL) > 0 ? 'text-brand-600 dark:text-brand-300' : 'text-emerald-600')}>
                        {formatLitres(trip.excessLossL)}
                      </span>
                    } />
                  </>
                )}
                {user?.role === 'ADMIN' && trip.status === 'CLOSED' && (
                  <>
                    <DetailRow label="Debit Amount" value={
                      <span className={Number(trip.debitAmount) > 0 ? 'text-brand-600 dark:text-brand-300' : 'text-slate-700 dark:text-gray-200'}>
                        {formatCurrency(trip.debitAmount)}
                      </span>
                    } />
                    <DetailRow label="Amount to Pay (USD)" value={<span className="text-emerald-700 font-bold">{formatCurrency(trip.amountToPayUSD)}</span>} />
                    {trip.exchangeRate && <DetailRow label="Exchange Rate" value={`${trip.exchangeRate} RWF/$`} />}
                    {trip.amountToPayRWF && <DetailRow label="Amount to Pay (RWF)" value={`${formatNumber(trip.amountToPayRWF, 0)} RWF`} />}
                  </>
                )}
              </div>
            </SectionCard>
          </div>
        )}

        {/* ── Locations ────────────────────────────────────────── */}
        {tab === 'locations' && (
          <div className="space-y-4">
            {canAddLocation && (
              <div className="flex justify-end">
                <Button
                  size="sm"
                  className="h-9 rounded-xl bg-brand-500 hover:bg-brand-600 text-xs font-semibold shadow-sm shadow-theme-sm"
                  onClick={() => setLocationOpen(true)}
                >
                  <MapPin className="mr-1.5 h-3.5 w-3.5" /> Add Location Update
                </Button>
              </div>
            )}
            <TripTracker trip={trip} />
          </div>
        )}

        {/* ── Documents ────────────────────────────────────────── */}
        {tab === 'documents' && (
          <DocumentsTab tripId={trip.id} documents={trip.documents ?? []} />
        )}

        {/* ── Financials ───────────────────────────────────────── */}
        {tab === 'financials' && showFinancials && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Financial summary */}
            <SectionCard>
              <SectionHeader icon={BarChart3} iconBg="bg-emerald-50 dark:bg-emerald-500/[0.12] text-emerald-600" title="Financial Summary" subtitle="Revenue calculation breakdown" />
              <div className="px-5 py-1">
                <DetailRow label="Transport Rate/L" value={`$${trip.transportRatePerL}`} />
                <DetailRow label="Product Rate/L" value={`$${trip.productRatePerL}`} />
                <DetailRow label="Offloading Qty" value={formatLitres(trip.offloadingQty)} />
                <DetailRow label="Gross Transport" value={formatCurrency(Number(trip.offloadingQty) * Number(trip.transportRatePerL))} />
                <DetailRow label="Debit (Excess Loss)" value={
                  <span className={Number(trip.debitAmount) > 0 ? 'text-brand-600 dark:text-brand-300 font-bold' : 'text-emerald-600'}>
                    {formatCurrency(trip.debitAmount)}
                  </span>
                } />
                {trip.exchangeRate && <DetailRow label="Exchange Rate" value={`${trip.exchangeRate} RWF/$`} />}
              </div>
            </SectionCard>

            {/* Net payable highlight */}
            <div className="space-y-4">
              <SectionCard>
                <div className="p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-500 flex items-center justify-center shadow-sm">
                      <DollarSign className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400 dark:text-gray-500">Net Amount (USD)</p>
                      <p className="text-3xl font-black text-emerald-600 tracking-tight leading-none mt-0.5">
                        {formatCurrency(trip.amountToPayUSD)}
                      </p>
                    </div>
                  </div>
                  {trip.amountToPayRWF && (
                    <p className="text-sm font-semibold text-slate-500 dark:text-gray-400">
                      ≈ <span className="text-slate-700 dark:text-gray-200">{formatNumber(trip.amountToPayRWF, 0)} RWF</span>
                    </p>
                  )}
                </div>
              </SectionCard>

              {Number(trip.excessLossL) > 0 && (
                <SectionCard>
                  <div className="p-5 flex items-center gap-4">
                    <div className="w-10 h-10 rounded-2xl bg-brand-100 flex items-center justify-center shrink-0">
                      <TrendingDown className="w-5 h-5 text-brand-600 dark:text-brand-300" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-brand-600 dark:text-brand-300 mb-0.5">Excess Loss Debit</p>
                      <p className="text-lg font-black text-brand-700 dark:text-brand-300">{formatLitres(trip.excessLossL)}</p>
                      <p className="text-xs text-slate-400 dark:text-gray-500 font-medium mt-0.5">{formatCurrency(trip.debitAmount)} deducted</p>
                    </div>
                  </div>
                </SectionCard>
              )}
            </div>
          </div>
        )}

      </div>

      <CloseDialog
        tripId={trip.id}
        open={closeOpen}
        onClose={() => setCloseOpen(false)}
        onClosed={user?.role === 'ADMIN' ? () => setInvoiceOpen(true) : undefined}
      />
      <LocationDialog tripId={trip.id} open={locationOpen} onClose={() => setLocationOpen(false)} />
      <InvoiceFromTripDialog trip={trip} open={invoiceOpen} onClose={() => setInvoiceOpen(false)} />
    </div>
  );
}
