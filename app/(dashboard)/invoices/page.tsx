'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { Invoice } from '@/lib/types';
import { DataTable, Column } from '@/components/shared/DataTable';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { StatCard } from '@/components/shared/StatCard';
import { PageHeader } from '@/components/shared/PageHeader';
import { TopBar } from '@/components/shared/TopBar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Plus, DollarSign, AlertCircle, CheckCircle2, Clock, TrendingUp, Send, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAlert } from '@/contexts/AlertContext';
import { formatDate, formatCurrency, formatNumber } from '@/lib/format';
import { useAuth } from '@/contexts/AuthContext';

/* ─── helpers ─────────────────────────────────────────────────── */

function paidRWF(invoice: Invoice): number {
  return (invoice.payments ?? []).reduce((s, p) => s + Number(p.amountRWF ?? 0), 0);
}

function fmtRWF(n: number | string) {
  return `${formatNumber(Number(n), 0)} RWF`;
}

/* ─── new invoice form ────────────────────────────────────────── */

function NewInvoiceForm({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const alert = useAlert();
  const [form, setForm] = useState({
    periodStart: '', periodEnd: '',
    transportAmountUSD: '', transportAmountRWF: '',
    fuelAmountRWF: '', totalPayableRWF: '',
    notes: '',
    recipientEmail: '', recipientName: '',
  });

  function set(k: keyof typeof form, v: string) { setForm(f => ({ ...f, [k]: v })); }

  const mutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post('/invoices', {
        periodStart: new Date(form.periodStart).toISOString(),
        periodEnd: new Date(form.periodEnd).toISOString(),
        transportAmountUSD: Number(form.transportAmountUSD),
        transportAmountRWF: Number(form.transportAmountRWF),
        fuelAmountRWF: Number(form.fuelAmountRWF),
        totalPayableRWF: Number(form.totalPayableRWF),
        notes: form.notes || undefined,
        recipientEmail: form.recipientEmail || undefined,
        recipientName: form.recipientName || undefined,
      });
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] });
      onClose();
      alert.success(
        'Invoice created',
        form.recipientEmail
          ? 'Invoice generated and emailed to the recipient.'
          : 'Invoice generated and ready to send.',
      );
    },
    onError: (err: unknown) => { toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Error'); },
  });

  const canSubmit = form.periodStart && form.periodEnd &&
    form.transportAmountUSD && form.transportAmountRWF &&
    form.fuelAmountRWF && form.totalPayableRWF;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2"><Label>Period Start *</Label><Input type="date" value={form.periodStart} onChange={(e) => set('periodStart', e.target.value)} /></div>
        <div className="space-y-2"><Label>Period End *</Label><Input type="date" value={form.periodEnd} onChange={(e) => set('periodEnd', e.target.value)} /></div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2"><Label>Transport (USD) *</Label><Input type="number" step="0.0001" value={form.transportAmountUSD} onChange={(e) => set('transportAmountUSD', e.target.value)} placeholder="1250.00" /></div>
        <div className="space-y-2"><Label>Transport (RWF) *</Label><Input type="number" step="1" value={form.transportAmountRWF} onChange={(e) => set('transportAmountRWF', e.target.value)} placeholder="1500000" /></div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2"><Label>Fuel (RWF) *</Label><Input type="number" step="1" value={form.fuelAmountRWF} onChange={(e) => set('fuelAmountRWF', e.target.value)} placeholder="800000" /></div>
        <div className="space-y-2"><Label>Total Payable (RWF) *</Label><Input type="number" step="1" value={form.totalPayableRWF} onChange={(e) => set('totalPayableRWF', e.target.value)} placeholder="2300000" /></div>
      </div>
      <div className="space-y-2"><Label>Notes</Label><Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={2} /></div>

      {/* email section */}
      <div className="border-t border-slate-100 dark:border-white/[0.06] pt-4 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <Send className="w-3.5 h-3.5 text-slate-400 dark:text-gray-500" />
          <p className="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider">Send Invoice by Email</p>
          <span className="text-xs text-slate-400 dark:text-gray-500 font-normal">(optional)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2"><Label>Recipient Name</Label><Input value={form.recipientName} onChange={(e) => set('recipientName', e.target.value)} placeholder="e.g. John Doe" /></div>
          <div className="space-y-2"><Label>Recipient Email</Label><Input type="email" value={form.recipientEmail} onChange={(e) => set('recipientEmail', e.target.value)} placeholder="client@company.com" /></div>
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button className="bg-brand-500 hover:bg-brand-600 gap-1.5" onClick={() => mutation.mutate()} disabled={!canSubmit || mutation.isPending}>
          {mutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
          {form.recipientEmail ? 'Create & Send' : 'Create Invoice'}
        </Button>
      </div>
    </div>
  );
}

/* ─── resend dialog ───────────────────────────────────────────── */

function ResendDialog({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const mutation = useMutation({
    mutationFn: async () => {
      await api.post(`/invoices/${invoice.id}/send`, { recipientEmail: email, recipientName: name || email });
    },
    onSuccess: () => { toast.success('Invoice sent'); onClose(); },
    onError: (err: unknown) => { toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Send failed'); },
  });
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2"><Label>Recipient Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. John Doe" /></div>
        <div className="space-y-2"><Label>Email *</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="client@company.com" /></div>
      </div>
      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button className="bg-brand-500 hover:bg-brand-600 gap-1.5" onClick={() => mutation.mutate()} disabled={!email || mutation.isPending}>
          {mutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          Send Invoice
        </Button>
      </div>
    </div>
  );
}

/* ─── payment dialog ──────────────────────────────────────────── */

function PaymentDialog({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    paymentDate: new Date().toISOString().slice(0, 10),
    amountRWF: '',
    amountUSD: '',
    exchangeRate: '',
    bankName: '',
    chequeNumber: '',
    notes: '',
  });

  function set(k: keyof typeof form, v: string) {
    setForm(f => ({ ...f, [k]: v }));
  }

  const totalRWF = Number(invoice.totalPayableRWF);
  const paid = paidRWF(invoice);
  const remaining = totalRWF - paid;

  const mutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post(`/invoices/${invoice.id}/payments`, {
        paymentDate: new Date(form.paymentDate).toISOString(),
        amountRWF: form.amountRWF ? Number(form.amountRWF) : undefined,
        amountUSD: form.amountUSD ? Number(form.amountUSD) : undefined,
        exchangeRate: form.exchangeRate ? Number(form.exchangeRate) : undefined,
        bankName: form.bankName || undefined,
        chequeNumber: form.chequeNumber || undefined,
        notes: form.notes || undefined,
      });
      return data.data;
    },
    onSuccess: () => { toast.success('Payment recorded'); qc.invalidateQueries({ queryKey: ['invoices'] }); onClose(); },
    onError: (err: unknown) => { toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Error'); },
  });

  return (
    <div className="space-y-4">
      <div className="p-3 bg-slate-50 dark:bg-white/[0.03] rounded-xl text-sm border border-slate-100 dark:border-white/[0.06] space-y-1">
        <div className="flex gap-4">
          <span className="text-slate-500 dark:text-gray-400">Total: <strong className="text-slate-800 dark:text-gray-100">{fmtRWF(totalRWF)}</strong></span>
          <span className="text-slate-500 dark:text-gray-400">Paid: <strong className="text-emerald-600">{fmtRWF(paid)}</strong></span>
          <span className="text-slate-500 dark:text-gray-400">Due: <strong className="text-brand-600 dark:text-brand-300">{fmtRWF(remaining)}</strong></span>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Payment Date *</Label>
          <Input type="date" value={form.paymentDate} onChange={(e) => set('paymentDate', e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Amount (RWF)</Label>
          <Input type="number" step="1" value={form.amountRWF} onChange={(e) => set('amountRWF', e.target.value)} placeholder={remaining.toFixed(0)} />
        </div>
        <div className="space-y-2">
          <Label>Amount (USD)</Label>
          <Input type="number" step="0.0001" value={form.amountUSD} onChange={(e) => set('amountUSD', e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Exchange Rate</Label>
          <Input type="number" step="0.01" value={form.exchangeRate} onChange={(e) => set('exchangeRate', e.target.value)} placeholder="RWF per $" />
        </div>
        <div className="space-y-2">
          <Label>Bank Name</Label>
          <Input value={form.bankName} onChange={(e) => set('bankName', e.target.value)} placeholder="e.g. BK Rwanda" />
        </div>
        <div className="space-y-2">
          <Label>Cheque Number</Label>
          <Input value={form.chequeNumber} onChange={(e) => set('chequeNumber', e.target.value)} />
        </div>
        <div className="space-y-2 col-span-2">
          <Label>Notes</Label>
          <Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={2} />
        </div>
      </div>
      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
          {mutation.isPending ? 'Recording…' : 'Record Payment'}
        </Button>
      </div>
    </div>
  );
}

/* ─── page ────────────────────────────────────────────────────── */

export default function InvoicesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [newOpen, setNewOpen] = useState(false);
  const [payOpen, setPayOpen] = useState<Invoice | null>(null);
  const [sendOpen, setSendOpen] = useState<Invoice | null>(null);

  const { data: invoices = [], isLoading } = useQuery<Invoice[]>({
    queryKey: ['invoices'],
    queryFn: async () => { const { data } = await api.get('/invoices'); return data.data; },
  });

  const stats = useMemo(() => {
    const total          = invoices.length;
    const totalRWF       = invoices.reduce((s, i) => s + Number(i.totalPayableRWF), 0);
    const totalPaidRWF   = invoices.reduce((s, i) => s + paidRWF(i), 0);
    const outstanding    = totalRWF - totalPaidRWF;
    const pending        = invoices.filter(i => i.status === 'PENDING').length;
    const partial        = invoices.filter(i => i.status === 'PARTIAL').length;
    const paid           = invoices.filter(i => i.status === 'PAID').length;
    const collectionRate = total > 0 ? Math.round((paid / total) * 100) : 0;
    return { total, outstanding, pending, partial, paid, totalPaidRWF, collectionRate };
  }, [invoices]);

  const columns: Column<Invoice>[] = [
    { key: 'tripCode', header: 'Trip', render: (i) => (
      i.trip ? <span className="font-mono font-medium">{i.trip.tripCode}</span> : <span className="text-muted-foreground">—</span>
    )},
    ...(isAdmin ? [{ key: 'partner', header: 'Partner', render: (i: Invoice) => i.partner?.name ?? <span className="text-muted-foreground">—</span> } as Column<Invoice>] : []),
    { key: 'truck', header: 'Truck', render: (i) => i.trip?.truck?.plateNumber ?? <span className="text-muted-foreground">—</span> },
    { key: 'periodStart', header: 'Period', render: (i) => (
      <span className="text-xs font-medium">{formatDate(i.periodStart)} → {formatDate(i.periodEnd)}</span>
    )},
    { key: 'transportAmountUSD', header: 'Transport (USD)', render: (i) => formatCurrency(i.transportAmountUSD) },
    { key: 'fuelAmountRWF', header: 'Fuel (RWF)', render: (i) => fmtRWF(i.fuelAmountRWF) },
    { key: 'totalPayableRWF', header: 'Total (RWF)', render: (i) => (
      <span className="font-semibold">{fmtRWF(i.totalPayableRWF)}</span>
    )},
    { key: 'paid', header: 'Paid (RWF)', render: (i) => (
      <span className="text-emerald-700 font-medium">{fmtRWF(paidRWF(i))}</span>
    )},
    { key: 'balance', header: 'Balance (RWF)', render: (i) => {
      const bal = Number(i.totalPayableRWF) - paidRWF(i);
      return <span className={`font-semibold ${bal > 0 ? 'text-brand-600 dark:text-brand-300' : 'text-emerald-600'}`}>{fmtRWF(bal)}</span>;
    }},
    { key: 'status', header: 'Status', render: (i) => <StatusBadge status={i.status} /> },
    { key: 'createdAt', header: 'Created', render: (i) => formatDate(i.createdAt) },
    ...(isAdmin ? [{ key: 'actions', header: '', render: (i: Invoice) => (
      <div className="flex gap-1">
        <Button variant="ghost" size="sm" className="text-slate-400 dark:text-gray-500 hover:text-blue-600 hover:bg-blue-50 dark:bg-blue-500/[0.12]" title="Send Invoice by Email" onClick={(e) => { e.stopPropagation(); setSendOpen(i); }}>
          <Send className="h-4 w-4" />
        </Button>
        {i.status !== 'PAID' && (
          <Button variant="ghost" size="sm" className="text-emerald-600 hover:text-emerald-700" onClick={(e) => { e.stopPropagation(); setPayOpen(i); }}>
            <DollarSign className="h-4 w-4" />
          </Button>
        )}
      </div>
    )} as Column<Invoice>] : []),
  ];

  return (
    <div className="flex flex-col h-full">
      <TopBar title="Invoices" />
      <div className="flex-1 p-4 sm:p-6 overflow-auto space-y-6">
        <PageHeader
          title="Invoices"
          subtitle={isAdmin ? 'Track payments by period' : 'Invoices auto-issued when your trips close'}
          actions={isAdmin ? (
            <Button className="bg-brand-500 hover:bg-brand-600" onClick={() => setNewOpen(true)}>
              <Plus className="mr-2 h-4 w-4" /> New Invoice
            </Button>
          ) : undefined}
        />

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <StatCard title="Total" value={stats.total} subtitle="All invoices" icon={DollarSign} iconBg="bg-slate-100 dark:bg-white/[0.06]" iconColor="text-slate-600 dark:text-gray-300" />
          <StatCard title="Outstanding" value={fmtRWF(stats.outstanding)} subtitle="Unpaid balance" icon={AlertCircle} iconBg="bg-brand-50 dark:bg-brand-500/[0.12]" iconColor="text-brand-600 dark:text-brand-300" />
          <StatCard title="Pending" value={stats.pending} subtitle="No payment yet" icon={Clock} iconBg="bg-amber-50 dark:bg-amber-500/[0.12]" iconColor="text-amber-600" />
          <StatCard title="Partial" value={stats.partial} subtitle="Partly paid" icon={TrendingUp} iconBg="bg-blue-50 dark:bg-blue-500/[0.12]" iconColor="text-blue-600" />
          <StatCard title="Fully Paid" value={stats.paid} subtitle={fmtRWF(stats.totalPaidRWF) + ' collected'} icon={CheckCircle2} iconBg="bg-emerald-50 dark:bg-emerald-500/[0.12]" iconColor="text-emerald-600" />
          <StatCard title="Collection Rate" value={`${stats.collectionRate}%`} subtitle="Paid / total" icon={TrendingUp} iconBg="bg-violet-50 dark:bg-violet-500/[0.12]" iconColor="text-violet-600" />
        </div>

        <DataTable
          data={invoices as unknown as Record<string, unknown>[]}
          columns={columns}
          loading={isLoading}
          searchable={false}
        />
      </div>

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>New Invoice</DialogTitle></DialogHeader>
          <NewInvoiceForm onClose={() => setNewOpen(false)} />
        </DialogContent>
      </Dialog>

      {payOpen && (
        <Dialog open onOpenChange={() => setPayOpen(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Record Payment</DialogTitle></DialogHeader>
            <PaymentDialog invoice={payOpen} onClose={() => setPayOpen(null)} />
          </DialogContent>
        </Dialog>
      )}
      {sendOpen && (
        <Dialog open onOpenChange={() => setSendOpen(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Send Invoice by Email</DialogTitle></DialogHeader>
            <ResendDialog invoice={sendOpen} onClose={() => setSendOpen(null)} />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
