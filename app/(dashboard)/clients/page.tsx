'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { Client } from '@/lib/types';
import { DataTable, Column } from '@/components/shared/DataTable';
import { StatCard } from '@/components/shared/StatCard';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PageHeader } from '@/components/shared/PageHeader';
import { TopBar } from '@/components/shared/TopBar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Plus, Pencil, Trash2, Building2, UserPlus, UserX, KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { useAlert } from '@/contexts/AlertContext';
import { formatDate } from '@/lib/format';

interface ClientUser { id: string; email: string; isActive: boolean; lastLoginAt?: string }

function generatePassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';
  return Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

function PortalDialog({ client, onClose }: { client: Client; onClose: () => void }) {
  const qc = useQueryClient();
  const [email, setEmail] = useState(client.email);

  const { data: existing, isLoading: checking } = useQuery<ClientUser | null>({
    queryKey: ['client-user', client.id],
    queryFn: async () => {
      const { data } = await api.get(`/clients/${client.id}/user`);
      return data.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post(`/clients/${client.id}/user`, { email, password: generatePassword() });
      return data.data;
    },
    onSuccess: () => { toast.success('Invite sent — client will receive login credentials by email'); qc.invalidateQueries({ queryKey: ['client-user', client.id] }); },
    onError: (err: unknown) => { toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Error'); },
  });

  const removeMutation = useMutation({
    mutationFn: async () => { await api.delete(`/clients/${client.id}/user`); },
    onSuccess: () => { toast.success('Portal access revoked'); qc.invalidateQueries({ queryKey: ['client-user', client.id] }); },
    onError: (err: unknown) => { toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Error'); },
  });

  return (
    <div className="space-y-4">
      {checking ? (
        <p className="text-sm text-slate-400 dark:text-gray-500 text-center py-4">Checking portal status…</p>
      ) : existing ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-500/[0.12] border border-emerald-100 dark:border-emerald-500/[0.2]">
            <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-bold text-emerald-800">Portal account active</p>
              <p className="text-xs text-emerald-600 font-medium">{existing.email}</p>
              {existing.lastLoginAt && <p className="text-[11px] text-emerald-500 mt-0.5">Last login: {new Date(existing.lastLoginAt).toLocaleDateString()}</p>}
            </div>
          </div>
          <div className="flex justify-between items-center">
            <p className="text-xs text-slate-400 dark:text-gray-500">Revoke to remove portal access</p>
            <Button variant="outline" size="sm" className="text-brand-600 dark:text-brand-300 border-brand-200 hover:bg-brand-50 dark:bg-brand-500/[0.12]" onClick={() => removeMutation.mutate()} disabled={removeMutation.isPending}>
              <UserX className="mr-1.5 h-3.5 w-3.5" /> {removeMutation.isPending ? 'Revoking…' : 'Revoke Access'}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-500 dark:text-gray-400">
            Send a portal invite to <strong>{client.name}</strong>. A random password will be generated and emailed — they can reset it on login.
          </p>
          <div className="space-y-2">
            <Label>Login Email</Label>
            <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="client@company.com" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button className="bg-brand-500 hover:bg-brand-600" onClick={() => createMutation.mutate()} disabled={!email || createMutation.isPending}>
              <UserPlus className="mr-1.5 h-3.5 w-3.5" /> {createMutation.isPending ? 'Sending…' : 'Send Invite'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function ClientForm({ client, onClose }: { client?: Client; onClose: () => void }) {
  const qc = useQueryClient();
  const alert = useAlert();
  const [form, setForm] = useState({
    name: client?.name ?? '',
    contactPerson: client?.contactPerson ?? '',
    phone: client?.phone ?? '',
    email: client?.email ?? '',
  });
  const [createPortal, setCreatePortal] = useState(false);

  const mutation = useMutation({
    mutationFn: async () => {
      if (client) {
        const { data } = await api.put(`/clients/${client.id}`, form);
        return data.data;
      }
      const { data } = await api.post('/clients', form);
      const newClient = data.data;
      if (createPortal && form.email) {
        await api.post(`/clients/${newClient.id}/user`, {
          email: form.email,
          password: generatePassword(),
        });
      }
      return newClient;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['clients'] });
      onClose();
      if (client) {
        toast.success('Client updated');
      } else {
        alert.success(
          'Client created',
          createPortal ? 'Client added and portal invite sent to their email.' : 'Client added successfully.',
        );
      }
    },
    onError: (err: unknown) => { toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Error'); },
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2 col-span-2"><Label>Company Name *</Label><Input value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} /></div>
        <div className="space-y-2"><Label>Contact Person *</Label><Input value={form.contactPerson} onChange={(e) => setForm(f => ({ ...f, contactPerson: e.target.value }))} /></div>
        <div className="space-y-2"><Label>Phone *</Label><Input value={form.phone} onChange={(e) => setForm(f => ({ ...f, phone: e.target.value }))} /></div>
        <div className="space-y-2 col-span-2"><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm(f => ({ ...f, email: e.target.value }))} /></div>
      </div>
      {!client && (
        <div className="pt-1 border-t border-slate-100 dark:border-white/[0.06]">
          <label className="flex items-center gap-3 cursor-pointer select-none py-1">
            <div
              onClick={() => setCreatePortal(v => !v)}
              className={`w-9 h-5 rounded-full transition-colors shrink-0 ${createPortal ? 'bg-brand-500' : 'bg-slate-200'} relative`}
            >
              <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white dark:bg-gray-800 shadow transition-transform ${createPortal ? 'translate-x-4' : 'translate-x-0.5'}`} />
            </div>
            <span className="text-sm font-medium text-slate-700 dark:text-gray-200 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-slate-400 dark:text-gray-500" />
              Send portal invite
              <span className="text-xs text-slate-400 dark:text-gray-500 font-normal">— auto-generates password, emails credentials</span>
            </span>
          </label>
        </div>
      )}
      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button className="bg-brand-500 hover:bg-brand-600" onClick={() => mutation.mutate()} disabled={mutation.isPending}>{client ? 'Update' : 'Create'}</Button>
      </div>
    </div>
  );
}

export default function ClientsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Client | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<Client | undefined>();
  const [portalClient, setPortalClient] = useState<Client | undefined>();

  const { data: clients = [], isLoading } = useQuery<Client[]>({
    queryKey: ['clients'],
    queryFn: async () => { const { data } = await api.get('/clients'); return data.data; },
  });

  const stats = useMemo(() => {
    const total = clients.length;
    return { total };
  }, [clients]);

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => { await api.delete(`/clients/${id}`); },
    onSuccess: () => { toast.success('Client deleted'); qc.invalidateQueries({ queryKey: ['clients'] }); },
    onError: (err: unknown) => { toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Delete failed'); },
  });

  const columns: Column<Client>[] = [
    { key: 'name', header: 'Company', render: (c) => <span className="font-medium">{c.name}</span> },
    { key: 'contactPerson', header: 'Contact' },
    { key: 'phone', header: 'Phone' },
    { key: 'email', header: 'Email' },
    { key: 'createdAt', header: 'Added', render: (c) => formatDate(c.createdAt) },
    { key: 'actions', header: '', render: (c) => (
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="sm" className="text-blue-600 hover:bg-blue-50 dark:bg-blue-500/[0.12]" title="Portal Access" onClick={(e) => { e.stopPropagation(); setPortalClient(c); }}><KeyRound className="h-4 w-4" /></Button>
        <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setEditing(c); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
        <Button variant="ghost" size="sm" className="text-brand-600 dark:text-brand-300" onClick={(e) => { e.stopPropagation(); setDeleteTarget(c); }}><Trash2 className="h-4 w-4" /></Button>
      </div>
    )},
  ];

  return (
    <div className="flex flex-col h-full">
      <TopBar title="Clients" />
      <div className="flex-1 p-4 sm:p-6 overflow-auto space-y-6">
        <PageHeader title="Clients" subtitle="Manage clients" actions={
          <Button className="bg-brand-500 hover:bg-brand-600" onClick={() => { setEditing(undefined); setOpen(true); }}>
            <Plus className="mr-2 h-4 w-4" /> Add Client
          </Button>
        } />

        <div className="grid grid-cols-1 sm:grid-cols-1 gap-4">
          <StatCard
            title="Total Clients"
            value={stats.total}
            subtitle="Registered accounts"
            icon={Building2}
            iconBg="bg-blue-50 dark:bg-blue-500/[0.12]"
            iconColor="text-blue-600"
          />
        </div>

        <DataTable
          data={clients as unknown as Record<string, unknown>[]}
          columns={columns}
          loading={isLoading}
          searchable
          searchKeys={['name', 'contactPerson', 'email'] as never[]}
          searchPlaceholder="Search clients..."
        />
      </div>
      <Dialog open={open} onOpenChange={(v) => { if (!v) { setOpen(false); setEditing(undefined); } }}>
        <DialogContent><DialogHeader><DialogTitle>{editing ? 'Edit Client' : 'Add Client'}</DialogTitle></DialogHeader>
          <ClientForm client={editing} onClose={() => { setOpen(false); setEditing(undefined); }} />
        </DialogContent>
      </Dialog>

      <Dialog open={!!portalClient} onOpenChange={(v) => { if (!v) setPortalClient(undefined); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Client Portal Access</DialogTitle></DialogHeader>
          {portalClient && <PortalDialog client={portalClient} onClose={() => setPortalClient(undefined)} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => { if (!v) setDeleteTarget(undefined); }}
        title="Delete client?"
        description={`${deleteTarget?.name} will be permanently removed. This cannot be undone.`}
        confirmLabel="Delete Client"
        loading={deleteMutation.isPending}
        onConfirm={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(undefined) }); }}
      />
    </div>
  );
}
