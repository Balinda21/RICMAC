'use client';

import { useState, useEffect } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { DataTable, Column } from '@/components/shared/DataTable';
import { formatDate, formatNumber, formatCurrency } from '@/lib/format';
import { toast } from 'sonner';
import { useAlert } from '@/contexts/AlertContext';
import { Eye, Send, Trash2, RefreshCw, Check, X, Download } from 'lucide-react';
import { downloadTransportPdf } from '@/lib/transportReportPdf';

type ReportType = 'REVENUE' | 'LOSS' | 'FUEL' | 'TRANSPORT';
type TransportScope = 'MONTHLY' | 'SINGLE_TRIP';

interface TripOption {
  id: string;
  tripCode: string;
  closedAt: string | null;
  truck?: { plateNumber: string };
}

interface TransportRow {
  sn: number;
  tripId: string;
  tripCode: string;
  loadingDate: string;
  truck: string;
  trailer: string;
  driverName: string;
  product: string;
  volObs: number;
  vol20c: number;
  offloadingDate: string | null;
  depot: string;
  aaNumber: string;
  offloadingQty: number;
  transportRate: number;
  amount: number;
  totalLoss: number;
  allowableLoss: number;
  debitLoss: number;
  productRate: number;
  debitAmount: number;
  amountToPay: number;
}

interface TransportSnapshot {
  type: 'TRANSPORT';
  scope: TransportScope;
  rows: TransportRow[];
  totals: Record<string, number>;
  exchangeRate: number;
  totalAmountRWF: number;
}
type ReportStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';

interface Snapshot {
  type: ReportType;
  summary?: Record<string, number>;
  trips?: Array<Record<string, unknown>>;
  events?: Array<Record<string, unknown>>;
  rows?: TransportRow[];
  totals?: Record<string, number>;
  exchangeRate?: number;
  totalAmountRWF?: number;
  scope?: TransportScope;
}

interface ReportSubmission {
  id: string;
  type: ReportType;
  periodMonth: number;
  periodYear: number;
  notes?: string | null;
  status: ReportStatus;
  rejectionReason?: string | null;
  snapshotData: Snapshot;
  submittedAt?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  partner: { id: string; name: string };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const STATUS_BADGE: Record<ReportStatus, string> = {
  DRAFT: 'bg-gray-100 text-gray-700',
  SUBMITTED: 'bg-blue-100 text-blue-700',
  APPROVED: 'bg-green-100 text-green-700',
  REJECTED: 'bg-error-50 text-error-700',
};

export function SubmissionsView({ role }: { role: 'ADMIN' | 'PARTNER' }) {
  const qc = useQueryClient();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const targetReportId = searchParams.get('reportId');
  const [statusFilter, setStatusFilter] = useState<ReportStatus | 'ALL'>('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [viewing, setViewing] = useState<ReportSubmission | null>(null);

  const { data: reports = [], isLoading } = useQuery<ReportSubmission[]>({
    queryKey: ['report-submissions', statusFilter],
    queryFn: async () => {
      const params = statusFilter !== 'ALL' ? `?status=${statusFilter}` : '';
      const { data } = await api.get(`/report-submissions${params}`);
      return data.data;
    },
  });

  // Auto-open ViewDialog when ?reportId= present in URL
  useEffect(() => {
    if (!targetReportId || viewing) return;
    const match = reports.find((r) => r.id === targetReportId);
    if (match) setViewing(match);
  }, [targetReportId, reports, viewing]);

  function closeViewing() {
    setViewing(null);
    if (targetReportId) router.replace(pathname);
  }

  const submitMut = useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.post(`/report-submissions/${id}/submit`);
      return data.data;
    },
    onSuccess: () => { toast.success('Report submitted'); qc.invalidateQueries({ queryKey: ['report-submissions'] }); closeViewing(); },
    onError: (e: { response?: { data?: { message?: string } } }) => toast.error(e.response?.data?.message ?? 'Submit failed'),
  });

  const refreshMut = useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.post(`/report-submissions/${id}/refresh`);
      return data.data;
    },
    onSuccess: (data) => { toast.success('Snapshot refreshed'); qc.invalidateQueries({ queryKey: ['report-submissions'] }); setViewing(data); },
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => api.delete(`/report-submissions/${id}`),
    onSuccess: () => { toast.success('Draft deleted'); qc.invalidateQueries({ queryKey: ['report-submissions'] }); closeViewing(); },
  });

  const approveMut = useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.post(`/report-submissions/${id}/approve`);
      return data.data;
    },
    onSuccess: () => { toast.success('Report approved'); qc.invalidateQueries({ queryKey: ['report-submissions'] }); closeViewing(); },
    onError: (e: { response?: { data?: { message?: string } } }) => toast.error(e.response?.data?.message ?? 'Approve failed'),
  });

  const rejectMut = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const { data } = await api.post(`/report-submissions/${id}/reject`, { reason });
      return data.data;
    },
    onSuccess: () => { toast.success('Report rejected'); qc.invalidateQueries({ queryKey: ['report-submissions'] }); closeViewing(); },
    onError: (e: { response?: { data?: { message?: string } } }) => toast.error(e.response?.data?.message ?? 'Reject failed'),
  });

  const columns: Column<Record<string, unknown>>[] = [
    { key: 'partner', header: 'Partner', render: (r) => (r as unknown as ReportSubmission).partner?.name ?? '—' },
    { key: 'type', header: 'Type', render: (r) => <span className="font-medium">{(r as unknown as ReportSubmission).type}</span> },
    { key: 'period', header: 'Period', render: (r) => `${MONTHS[(r as unknown as ReportSubmission).periodMonth - 1]} ${(r as unknown as ReportSubmission).periodYear}` },
    { key: 'status', header: 'Status', render: (r) => {
      const s = (r as unknown as ReportSubmission).status;
      return <Badge className={STATUS_BADGE[s]}>{s}</Badge>;
    }},
    { key: 'submittedAt', header: 'Submitted', render: (r) => {
      const s = (r as unknown as ReportSubmission).submittedAt;
      return s ? formatDate(s) : '—';
    }},
    { key: 'actions', header: '', render: (r) => (
      <Button size="sm" variant="ghost" onClick={() => setViewing(r as unknown as ReportSubmission)}>
        <Eye className="w-4 h-4" />
      </Button>
    )},
  ];

  const filtered = role === 'ADMIN' && statusFilter === 'ALL'
    ? reports.filter((r) => r.status !== 'DRAFT')
    : reports;

  return (
    <div className="space-y-6">
      <div className="flex items-end gap-4 flex-wrap">
        <div className="flex flex-col">
          <Label>Status</Label>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All</SelectItem>
              <SelectItem value="DRAFT">Draft</SelectItem>
              <SelectItem value="SUBMITTED">Submitted</SelectItem>
              <SelectItem value="APPROVED">Approved</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {role === 'PARTNER' && (
          <Button className="h-11 px-5" onClick={() => setCreateOpen(true)}>+ New Report</Button>
        )}
      </div>

      <DataTable
        data={filtered as unknown as Record<string, unknown>[]}
        columns={columns}
        loading={isLoading}
        searchable={false}
        emptyMessage="No reports"
      />

      {createOpen && <CreateDialog onClose={() => setCreateOpen(false)} />}

      {viewing && (
        <ViewDialog
          report={viewing}
          role={role}
          onClose={closeViewing}
          onSubmit={() => submitMut.mutate(viewing.id)}
          onRefresh={() => refreshMut.mutate(viewing.id)}
          onDelete={() => deleteMut.mutate(viewing.id)}
          onApprove={() => approveMut.mutate(viewing.id)}
          onReject={(reason) => rejectMut.mutate({ id: viewing.id, reason })}
          busy={submitMut.isPending || refreshMut.isPending || deleteMut.isPending || approveMut.isPending || rejectMut.isPending}
        />
      )}
    </div>
  );
}

function CreateDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const alert = useAlert();
  const now = new Date();
  const [type, setType] = useState<ReportType>('TRANSPORT');
  const [scope, setScope] = useState<TransportScope>('MONTHLY');
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [tripId, setTripId] = useState<string>('');
  const [exchangeRate, setExchangeRate] = useState<string>('');
  const [notes, setNotes] = useState('');

  const { data: trips = [] } = useQuery<TripOption[]>({
    queryKey: ['my-closed-trips'],
    queryFn: async () => {
      const { data } = await api.get('/trips?status=CLOSED');
      return data.data;
    },
    enabled: type === 'TRANSPORT' && scope === 'SINGLE_TRIP',
  });

  const createMut = useMutation({
    mutationFn: async () => {
      const body: Record<string, unknown> = { type, notes: notes || undefined };
      if (type === 'TRANSPORT' && scope === 'SINGLE_TRIP') {
        if (!tripId) throw new Error('Pick a trip');
        body.tripId = tripId;
      } else {
        body.periodMonth = month;
        body.periodYear = year;
      }
      if (type === 'TRANSPORT' && exchangeRate) {
        body.exchangeRate = Number(exchangeRate);
      }
      const { data } = await api.post('/report-submissions', body);
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['report-submissions'] });
      onClose();
      alert.success('Draft created', 'Report draft generated. Open it to review and submit.');
    },
    onError: (e: { message?: string; response?: { data?: { message?: string } } }) =>
      toast.error(e.response?.data?.message ?? e.message ?? 'Failed'),
  });

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>New Report</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1">
            <Label>Report Type</Label>
            <Select value={type} onValueChange={(v) => setType(v as ReportType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="TRANSPORT">Transport (detailed)</SelectItem>
                <SelectItem value="REVENUE">Revenue summary</SelectItem>
                <SelectItem value="LOSS">Loss Analysis</SelectItem>
                <SelectItem value="FUEL">Fuel Consumption</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {type === 'TRANSPORT' && (
            <div className="space-y-1">
              <Label>Scope</Label>
              <Select value={scope} onValueChange={(v) => setScope(v as TransportScope)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="MONTHLY">Monthly (all closed trips)</SelectItem>
                  <SelectItem value="SINGLE_TRIP">Single Trip</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {type === 'TRANSPORT' && scope === 'SINGLE_TRIP' ? (
            <div className="space-y-1">
              <Label>Trip</Label>
              <Select value={tripId} onValueChange={(v) => setTripId(v ?? '')}>
                <SelectTrigger><SelectValue placeholder="Pick a closed trip..." /></SelectTrigger>
                <SelectContent>
                  {trips.length === 0 && <div className="px-2 py-3 text-xs text-muted-foreground">No closed trips</div>}
                  {trips.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.tripCode} — {t.truck?.plateNumber ?? '—'} {t.closedAt ? `(${new Date(t.closedAt).toLocaleDateString()})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Month</Label>
              <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MONTHS.map((m, i) => <SelectItem key={i+1} value={String(i+1)}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Year</Label>
              <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[2023, 2024, 2025, 2026].map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          )}

          {type === 'TRANSPORT' && (
            <div className="space-y-1">
              <Label>Exchange Rate (optional)</Label>
              <input
                type="number"
                step="0.01"
                value={exchangeRate}
                onChange={(e) => setExchangeRate(e.target.value)}
                placeholder="e.g. 1464.50"
                className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <p className="text-xs text-muted-foreground">RWF per USD. Leave blank to use latest trip rate.</p>
            </div>
          )}

          <div className="space-y-1">
            <Label>Notes (optional)</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Any context for the admin..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => createMut.mutate()} disabled={createMut.isPending}>
            {createMut.isPending ? 'Creating...' : 'Create Draft'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ViewDialog({
  report, role, onClose, onSubmit, onRefresh, onDelete, onApprove, onReject, busy,
}: {
  report: ReportSubmission;
  role: 'ADMIN' | 'PARTNER';
  onClose: () => void;
  onSubmit: () => void;
  onRefresh: () => void;
  onDelete: () => void;
  onApprove: () => void;
  onReject: (reason: string) => void;
  busy: boolean;
}) {
  const [rejectMode, setRejectMode] = useState(false);
  const [reason, setReason] = useState('');
  const snap = report.snapshotData;
  const isDraft = report.status === 'DRAFT';
  const isSubmitted = report.status === 'SUBMITTED';

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-[95vw] sm:max-w-[95vw] xl:max-w-[1400px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            {report.type} Report — {MONTHS[report.periodMonth - 1]} {report.periodYear}
            <Badge className={STATUS_BADGE[report.status]}>{report.status}</Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="text-sm text-muted-foreground">
            <span className="font-medium">Partner:</span> {report.partner.name}
            {report.submittedAt && <span className="ml-4"><span className="font-medium">Submitted:</span> {formatDate(report.submittedAt)}</span>}
            {report.reviewedAt && <span className="ml-4"><span className="font-medium">Reviewed:</span> {formatDate(report.reviewedAt)}</span>}
          </div>

          {report.rejectionReason && (
            <Card className="border-error-200 bg-error-50">
              <CardContent className="p-3">
                <p className="text-xs font-medium text-error-700">Rejection Reason</p>
                <p className="text-sm">{report.rejectionReason}</p>
              </CardContent>
            </Card>
          )}

          {report.notes && (
            <Card>
              <CardContent className="p-3">
                <p className="text-xs font-medium text-muted-foreground">Notes</p>
                <p className="text-sm whitespace-pre-wrap">{report.notes}</p>
              </CardContent>
            </Card>
          )}

          {snap.type === 'TRANSPORT' && snap.rows ? (
            <TransportTable
              snapshot={snap as TransportSnapshot}
              role={role}
              reportId={report.id}
              editable={isDraft && role === 'PARTNER'}
            />
          ) : (
            <div>
              <p className="text-sm font-medium mb-2">Summary</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {Object.entries(snap.summary ?? {}).map(([k, v]) => (
                  <Card key={k}><CardContent className="p-3">
                    <p className="text-xs text-muted-foreground">{humanize(k)}</p>
                    <p className="text-lg font-bold">{formatSummaryValue(k, v)}</p>
                  </CardContent></Card>
                ))}
              </div>
            </div>
          )}

          {snap.type !== 'TRANSPORT' && snap.trips && snap.trips.length > 0 && (
            <div>
              <p className="text-sm font-medium mb-2">Trips ({snap.trips.length})</p>
              <div className="border rounded max-h-64 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-white/[0.03] sticky top-0">
                    <tr>
                      {Object.keys(snap.trips[0]).filter(k => k !== 'id').map((k) => (
                        <th key={k} className="text-left p-2">{humanize(k)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {snap.trips.map((t, i) => (
                      <tr key={i} className="border-t">
                        {Object.entries(t).filter(([k]) => k !== 'id').map(([k, v]) => (
                          <td key={k} className="p-2">{formatCellValue(k, v)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {snap.events && snap.events.length > 0 && (
            <div>
              <p className="text-sm font-medium mb-2">Fueling Events ({snap.events.length})</p>
              <div className="border rounded max-h-64 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-white/[0.03] sticky top-0">
                    <tr>
                      {Object.keys(snap.events[0]).filter(k => k !== 'id').map((k) => (
                        <th key={k} className="text-left p-2">{humanize(k)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {snap.events.map((e, i) => (
                      <tr key={i} className="border-t">
                        {Object.entries(e).filter(([k]) => k !== 'id').map(([k, v]) => (
                          <td key={k} className="p-2">{formatCellValue(k, v)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {rejectMode && (
            <div className="space-y-2">
              <Label>Rejection Reason</Label>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="Why is this being rejected?" />
            </div>
          )}
        </div>

        <DialogFooter className="flex-wrap gap-2">
          {role === 'PARTNER' && isDraft && (
            <>
              <Button variant="outline" onClick={onDelete} disabled={busy}><Trash2 className="w-4 h-4 mr-1" />Delete</Button>
              <Button variant="outline" onClick={onRefresh} disabled={busy}><RefreshCw className="w-4 h-4 mr-1" />Refresh Data</Button>
              <Button onClick={onSubmit} disabled={busy}><Send className="w-4 h-4 mr-1" />Submit for Review</Button>
            </>
          )}
          {role === 'ADMIN' && isSubmitted && !rejectMode && (
            <>
              <Button variant="outline" className="text-error-600 hover:text-error-700" onClick={() => setRejectMode(true)} disabled={busy}><X className="w-4 h-4 mr-1" />Reject</Button>
              <Button onClick={onApprove} disabled={busy}><Check className="w-4 h-4 mr-1" />Approve</Button>
            </>
          )}
          {role === 'ADMIN' && isSubmitted && rejectMode && (
            <>
              <Button variant="outline" onClick={() => setRejectMode(false)}>Cancel</Button>
              <Button className="bg-error-600 hover:bg-error-700" onClick={() => onReject(reason)} disabled={busy || !reason.trim()}>Confirm Rejection</Button>
            </>
          )}
          {snap.type === 'TRANSPORT' && snap.rows && (
            <Button
              variant="outline"
              onClick={() =>
                downloadTransportPdf(snap as TransportSnapshot, {
                  partnerName: report.partner.name,
                  periodMonth: report.periodMonth,
                  periodYear: report.periodYear,
                  status: report.status,
                  submittedAt: report.submittedAt,
                  reviewedAt: report.reviewedAt,
                  notes: report.notes,
                })
              }
            >
              <Download className="w-4 h-4 mr-1" />Download PDF
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function humanize(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (c) => c.toUpperCase())
    .replace(/_/g, ' ');
}

function formatSummaryValue(key: string, v: unknown): string {
  const n = Number(v);
  if (Number.isNaN(n)) return String(v ?? '—');
  if (/USD|Cost|Amount|Debit|NetDue/i.test(key)) return formatCurrency(n);
  if (/Litres|Loss/i.test(key)) return formatNumber(n, 0);
  return formatNumber(n, 0);
}

function formatCellValue(key: string, v: unknown): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'number') {
    if (/USD|Cost|Amount|Debit|netDue|pricePerLitre/i.test(key)) return formatCurrency(v);
    return formatNumber(v, 2);
  }
  if (typeof v === 'string' && /At$|date/i.test(key)) {
    try { return formatDate(v); } catch { return v; }
  }
  return String(v);
}

// ─── Editable row renderer ─────────────────────────────────────────────────

function RowRenderer({
  row, reportId, editable, fmt, fmtDate,
}: {
  row: TransportRow;
  reportId: string;
  editable: boolean;
  fmt: (n: number, dp?: number) => string;
  fmtDate: (s: string | null) => string;
}) {
  const qc = useQueryClient();
  const [offloadingQty, setOffloadingQty] = useState(String(row.offloadingQty ?? ''));
  const [aaNumber, setAaNumber] = useState(row.aaNumber ?? '');
  const [depot, setDepot] = useState(row.depot ?? '');

  // Reset local edits if snapshot row changes (e.g. after refresh)
  useEffect(() => {
    setOffloadingQty(String(row.offloadingQty ?? ''));
    setAaNumber(row.aaNumber ?? '');
    setDepot(row.depot ?? '');
  }, [row.offloadingQty, row.aaNumber, row.depot]);

  const patchMut = useMutation({
    mutationFn: async (patch: { offloadingQty?: number; aaNumber?: string; depot?: string }) => {
      const { data } = await api.patch(`/report-submissions/${reportId}/rows/${row.tripId}`, patch);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['report-submissions'] }),
    onError: (e: { response?: { data?: { message?: string } } }) =>
      toast.error(e.response?.data?.message ?? 'Row update failed'),
  });

  function saveQty() {
    const n = Number(offloadingQty);
    if (!Number.isFinite(n) || n < 0) return;
    if (n === Number(row.offloadingQty)) return;
    patchMut.mutate({ offloadingQty: n });
  }
  function saveAa() {
    if (aaNumber === (row.aaNumber ?? '')) return;
    patchMut.mutate({ aaNumber });
  }
  function saveDepot() {
    if (depot === (row.depot ?? '')) return;
    patchMut.mutate({ depot });
  }

  return (
    <tr className="border-b">
      <td className="p-1.5">{row.sn}</td>
      <td className="p-1.5">{fmtDate(row.loadingDate)}</td>
      <td className="p-1.5">{row.truck}</td>
      <td className="p-1.5">{row.trailer || '—'}</td>
      <td className="p-1.5">{row.driverName}</td>
      <td className="p-1.5">{row.product}</td>
      <td className="p-1.5 text-right">{fmt(row.volObs, 0)}</td>
      <td className="p-1.5 text-right">{fmt(row.vol20c)}</td>
      <td className="p-1.5">{fmtDate(row.offloadingDate)}</td>
      <td className="p-1.5">
        {editable ? (
          <input
            type="text"
            value={depot}
            onChange={(e) => setDepot(e.target.value)}
            onBlur={saveDepot}
            placeholder="—"
            className="w-20 h-6 rounded border px-1 text-[10px]"
          />
        ) : (row.depot || '—')}
      </td>
      <td className="p-1.5">
        {editable ? (
          <input
            type="text"
            value={aaNumber}
            onChange={(e) => setAaNumber(e.target.value)}
            onBlur={saveAa}
            placeholder="—"
            className="w-28 h-6 rounded border px-1 text-[10px]"
          />
        ) : (row.aaNumber || '—')}
      </td>
      <td className="p-1.5 text-right">
        {editable ? (
          <input
            type="number"
            step="0.01"
            value={offloadingQty}
            onChange={(e) => setOffloadingQty(e.target.value)}
            onBlur={saveQty}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
            className="w-20 h-6 rounded border px-1 text-[10px] text-right"
          />
        ) : fmt(row.offloadingQty)}
      </td>
      <td className="p-1.5 text-right">{fmt(row.transportRate, 3)}</td>
      <td className="p-1.5 text-right">{fmt(row.amount)}</td>
      <td className="p-1.5 text-right">{fmt(row.totalLoss, 0)}</td>
      <td className="p-1.5 text-right">{fmt(row.allowableLoss)}</td>
      <td className="p-1.5 text-right">{fmt(row.debitLoss, 0)}</td>
      <td className="p-1.5 text-right">{fmt(row.productRate, 3)}</td>
      <td className="p-1.5 text-right">{fmt(row.debitAmount, 0)}</td>
      <td className="p-1.5 text-right font-medium">{fmt(row.amountToPay)}</td>
    </tr>
  );
}

// ─── TRANSPORT report renderer ─────────────────────────────────────────────

function TransportTable({
  snapshot, role, reportId, editable,
}: {
  snapshot: TransportSnapshot;
  role: 'ADMIN' | 'PARTNER';
  reportId: string;
  editable: boolean;
}) {
  const qc = useQueryClient();
  const [rateInput, setRateInput] = useState(String(snapshot.exchangeRate ?? ''));
  const rateMut = useMutation({
    mutationFn: async () => {
      const { data } = await api.patch(`/report-submissions/${reportId}/exchange-rate`, {
        exchangeRate: Number(rateInput),
      });
      return data.data;
    },
    onSuccess: () => {
      toast.success('Exchange rate updated');
      qc.invalidateQueries({ queryKey: ['report-submissions'] });
    },
    onError: (e: { response?: { data?: { message?: string } } }) =>
      toast.error(e.response?.data?.message ?? 'Failed'),
  });

  const fmt = (n: number, dp = 2) =>
    n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const fmtDate = (s: string | null) => (s ? new Date(s).toLocaleDateString('en-GB') : '—');
  const totals = snapshot.totals;
  // Suppress unused warning: 'role' currently same view both
  void role;

  return (
    <div className="space-y-4">
      <p className="text-sm font-medium">Transport Report — {snapshot.scope === 'SINGLE_TRIP' ? 'Single Trip' : 'Monthly'}</p>
      <div className="border rounded overflow-x-auto">
        <table className="min-w-full text-[10px] whitespace-nowrap">
          <thead className="bg-slate-100 dark:bg-white/[0.06] sticky top-0">
            <tr className="border-b">
              <th className="p-1.5 text-left">S/N</th>
              <th className="p-1.5 text-left">LOADING DATE</th>
              <th className="p-1.5 text-left">TRUCK</th>
              <th className="p-1.5 text-left">TRAILER</th>
              <th className="p-1.5 text-left">DRIVER NAME</th>
              <th className="p-1.5 text-left">PRODUCT</th>
              <th className="p-1.5 text-right">VOL OBS</th>
              <th className="p-1.5 text-right">VOL 20C</th>
              <th className="p-1.5 text-left">Offloading date</th>
              <th className="p-1.5 text-left">DEPOT</th>
              <th className="p-1.5 text-left">AA Number</th>
              <th className="p-1.5 text-right">Offloading Qty</th>
              <th className="p-1.5 text-right">Transport rate</th>
              <th className="p-1.5 text-right">Amount</th>
              <th className="p-1.5 text-right">Total Loss</th>
              <th className="p-1.5 text-right">Allowable loss</th>
              <th className="p-1.5 text-right">Debit loss</th>
              <th className="p-1.5 text-right">Product rate</th>
              <th className="p-1.5 text-right">Debit amount</th>
              <th className="p-1.5 text-right">Amount to pay</th>
            </tr>
          </thead>
          <tbody>
            {snapshot.rows.map((r) => (
              <RowRenderer key={r.tripId} row={r} reportId={reportId} editable={editable} fmt={fmt} fmtDate={fmtDate} />
            ))}
            {snapshot.rows.length === 0 && (
              <tr><td colSpan={20} className="p-4 text-center text-muted-foreground">No closed trips in this period</td></tr>
            )}
            {snapshot.rows.length > 0 && (
              <tr className="bg-slate-50 dark:bg-white/[0.03] font-bold border-t-2">
                <td className="p-1.5" colSpan={6}>Total</td>
                <td className="p-1.5 text-right">{fmt(totals.volObs, 0)}</td>
                <td className="p-1.5 text-right">{fmt(totals.vol20c)}</td>
                <td colSpan={3}></td>
                <td className="p-1.5 text-right">{fmt(totals.offloadingQty)}</td>
                <td></td>
                <td className="p-1.5 text-right">{fmt(totals.amount)}</td>
                <td className="p-1.5 text-right">{fmt(totals.totalLoss, 0)}</td>
                <td className="p-1.5 text-right">{fmt(totals.allowableLoss)}</td>
                <td className="p-1.5 text-right">{fmt(totals.debitLoss, 0)}</td>
                <td></td>
                <td className="p-1.5 text-right">{fmt(totals.debitAmount, 0)}</td>
                <td className="p-1.5 text-right">{fmt(totals.amountToPay)}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Transport summary footer */}
      <div className="flex justify-end">
        <table className="text-sm border">
          <tbody>
            <tr className="bg-emerald-100 border-b">
              <td className="p-2 font-bold" colSpan={2}>TRANSPORT SUMMARY</td>
            </tr>
            <tr className="border-b">
              <td className="p-2 font-medium">TOTAL AMOUNT</td>
              <td className="p-2 text-right font-bold">{fmt(totals.amountToPay)}</td>
            </tr>
            <tr className="border-b">
              <td className="p-2 font-medium">Exchange Rate</td>
              <td className="p-2 text-right">
                {editable ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="0.01"
                      value={rateInput}
                      onChange={(e) => setRateInput(e.target.value)}
                      className="w-28 h-8 rounded border px-2 text-right"
                    />
                    <button
                      onClick={() => rateMut.mutate()}
                      disabled={rateMut.isPending || !rateInput}
                      className="text-xs bg-blue-600 text-white px-2 py-1 rounded disabled:opacity-50"
                    >
                      Save
                    </button>
                  </div>
                ) : fmt(snapshot.exchangeRate)}
              </td>
            </tr>
            <tr className="bg-yellow-100">
              <td className="p-2 font-bold">TOTAL AMOUNT Frw</td>
              <td className="p-2 text-right font-bold">
                {editable && Number(rateInput) > 0
                  ? fmt(Number(totals.amountToPay) * Number(rateInput))
                  : fmt(snapshot.totalAmountRWF)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
