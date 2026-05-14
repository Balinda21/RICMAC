'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { LocationUpdate, Trip } from '@/lib/types';
import { useAuth } from '@/contexts/AuthContext';
import { DataTable, Column } from '@/components/shared/DataTable';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { PageHeader } from '@/components/shared/PageHeader';
import { TopBar } from '@/components/shared/TopBar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { formatDateTime } from '@/lib/format';
import { useRouter } from 'next/navigation';
import { Plus, MapPin } from 'lucide-react';
import { toast } from 'sonner';

interface LocationWithTrip extends LocationUpdate {
  trip?: Trip;
}

type LocStatus = 'ON_ROUTE' | 'ARRIVED' | 'DELAYED' | 'BREAKDOWN' | 'OFFLOADED';
type LocUpdateType = 'MORNING' | 'EVENING' | 'SPECIAL';

function PostUpdateDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();

  // Active trips the user can update (backend filters by partner/driver scope)
  const { data: trips = [] } = useQuery<Trip[]>({
    queryKey: ['trips', 'active-for-update'],
    queryFn: async () => {
      const { data } = await api.get('/trips');
      return (data.data as Trip[]).filter(t => t.status !== 'CLOSED');
    },
    enabled: open,
  });

  const [tripId, setTripId] = useState('');
  const [location, setLocation] = useState('');
  const [updateType, setUpdateType] = useState<LocUpdateType>('SPECIAL');
  const [status, setStatus] = useState<LocStatus>('ON_ROUTE');
  const [notes, setNotes] = useState('');

  const reset = () => {
    setTripId(''); setLocation(''); setUpdateType('SPECIAL'); setStatus('ON_ROUTE'); setNotes('');
  };

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        tripId,
        location: location.trim(),
        updateType,
        status,
        notes: notes.trim() || undefined,
      };
      const { data } = await api.post('/locations', payload);
      return data.data;
    },
    onSuccess: () => {
      toast.success('Location update posted');
      qc.invalidateQueries({ queryKey: ['locations'] });
      qc.invalidateQueries({ queryKey: ['trips'] });
      qc.invalidateQueries({ queryKey: ['trucks'] });
      reset();
      onClose();
    },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Submit failed');
    },
  });

  const canSubmit = !!tripId && location.trim().length > 0;

  const selectedTrip = trips.find(t => t.id === tripId);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { reset(); onClose(); } }}>
      <DialogContent className="max-w-xl">
        <DialogHeader><DialogTitle>Post Location Update</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Trip *</Label>
            <Select value={tripId} onValueChange={(v) => setTripId(v ?? '')}>
              <SelectTrigger>
                <SelectValue>
                  {selectedTrip ? `${selectedTrip.tripCode} — ${selectedTrip.truck?.plateNumber ?? ''}` : <span className="text-muted-foreground">Select active trip</span>}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {trips.length === 0 ? (
                  <div className="px-2 py-1.5 text-sm text-slate-500 dark:text-gray-400">No active trips</div>
                ) : (
                  trips.map(t => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.tripCode} — {t.truck?.plateNumber ?? '—'} ({t.status})
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Current Location *</Label>
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Rusumo border, Kibungo, Kigali depot"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Update Type *</Label>
              <Select value={updateType} onValueChange={(v) => setUpdateType((v ?? 'SPECIAL') as LocUpdateType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="MORNING">Morning</SelectItem>
                  <SelectItem value="EVENING">Evening</SelectItem>
                  <SelectItem value="SPECIAL">Special</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Status *</Label>
              <Select value={status} onValueChange={(v) => setStatus((v ?? 'ON_ROUTE') as LocStatus)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ON_ROUTE">On Route</SelectItem>
                  <SelectItem value="DELAYED">Delayed</SelectItem>
                  <SelectItem value="ARRIVED">Arrived (at depot/destination)</SelectItem>
                  <SelectItem value="OFFLOADED">Offloaded (truck free)</SelectItem>
                  <SelectItem value="BREAKDOWN">Breakdown</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {status === 'OFFLOADED' && (
            <div className="rounded-lg border border-violet-200 bg-violet-50 dark:bg-violet-500/[0.12] p-3 text-xs text-violet-800">
              Marking as <strong>Offloaded</strong> will release this truck back to <strong>Available</strong> so it can take a new trip.
            </div>
          )}
          {status === 'BREAKDOWN' && (
            <div className="rounded-lg border border-brand-200 bg-brand-50 dark:bg-brand-500/[0.12] p-3 text-xs text-brand-800 dark:text-brand-200">
              Breakdown will alert admin. Add details in notes.
            </div>
          )}

          <div className="space-y-2">
            <Label>Notes</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional context for client/admin (e.g. ETA, delay reason)"
              rows={3}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button variant="outline" onClick={() => { reset(); onClose(); }}>Cancel</Button>
            <Button
              className="bg-brand-500 hover:bg-brand-600"
              disabled={!canSubmit || mutation.isPending}
              onClick={() => mutation.mutate()}
            >
              <MapPin className="mr-2 h-4 w-4" /> Post Update
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function LocationsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [postOpen, setPostOpen] = useState(false);

  const canPost = user?.role === 'ADMIN' || user?.role === 'PARTNER' || user?.role === 'DRIVER';

  const { data: locations = [], isLoading } = useQuery<LocationWithTrip[]>({
    queryKey: ['locations'],
    queryFn: async () => {
      const { data } = await api.get('/locations');
      return data.data;
    },
  });

  const columns: Column<LocationWithTrip>[] = [
    { key: 'trip', header: 'Trip', render: (l) => <span className="font-mono font-medium">{l.trip?.tripCode ?? '—'}</span> },
    { key: 'location', header: 'Location', render: (l) => <span className="font-medium">{l.location}</span> },
    { key: 'updateType', header: 'Type', render: (l) => <Badge variant="outline">{l.updateType}</Badge> },
    { key: 'status', header: 'Status', render: (l) => <StatusBadge status={l.status} /> },
    { key: 'notes', header: 'Notes', render: (l) => <span className="text-muted-foreground text-sm">{l.notes ?? '—'}</span> },
    { key: 'createdAt', header: 'Time', render: (l) => formatDateTime(l.createdAt) },
  ];

  return (
    <div className="flex flex-col h-full">
      <TopBar title="Location Updates" />
      <div className="flex-1 p-4 sm:p-6 overflow-auto">
        <PageHeader
          title="Location Updates"
          subtitle="All trip location updates"
          actions={
            canPost ? (
              <Button className="bg-brand-500 hover:bg-brand-600" onClick={() => setPostOpen(true)}>
                <Plus className="mr-2 h-4 w-4" /> Post Update
              </Button>
            ) : undefined
          }
        />
        <DataTable
          data={locations as unknown as Record<string, unknown>[]}
          columns={columns}
          loading={isLoading}
          searchable
          searchKeys={['location'] as never[]}
          searchPlaceholder="Search locations..."
          onRowClick={(row) => {
            const loc = row as unknown as LocationWithTrip;
            if (loc.tripId) router.push(`/trips/${loc.tripId}`);
          }}
        />
      </div>
      <PostUpdateDialog open={postOpen} onClose={() => setPostOpen(false)} />
    </div>
  );
}
