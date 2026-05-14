'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { Truck } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Fuel } from 'lucide-react';
import { toast } from 'sonner';
import { useAlert } from '@/contexts/AlertContext';

interface FuelRequestDialogProps {
  open: boolean;
  onClose: () => void;
  /** Optional pre-fetched trucks; if omitted, the dialog fetches partner trucks itself */
  partnerTrucks?: Truck[];
}

export function FuelRequestDialog({ open, onClose, partnerTrucks }: FuelRequestDialogProps) {
  const qc = useQueryClient();
  const alert = useAlert();

  // If parent didn't pass trucks, fetch them (filtered to approved + active)
  const { data: fetchedTrucks = [] } = useQuery<Truck[]>({
    queryKey: ['trucks', 'mine-approved'],
    queryFn: async () => {
      const { data } = await api.get('/trucks');
      return (data.data as Truck[]).filter(
        (t) => t.approvalStatus === 'APPROVED' && t.isActive !== false,
      );
    },
    enabled: open && !partnerTrucks,
  });
  const trucks = partnerTrucks ?? fetchedTrucks;

  const [mode, setMode] = useState<'existing' | 'manual'>('existing');
  const [truckId, setTruckId] = useState<string>('');
  const [manualPlate, setManualPlate] = useState('');
  const [manualTrailer, setManualTrailer] = useState('');
  const [productType, setProductType] = useState<'PETROL' | 'DIESEL'>('DIESEL');
  const [quantity, setQuantity] = useState('');
  const [station, setStation] = useState<'MUHANGA' | 'NGOMA' | 'MUYUMBO' | ''>('');
  const [notes, setNotes] = useState('');

  const reset = () => {
    setMode('existing'); setTruckId(''); setManualPlate(''); setManualTrailer('');
    setProductType('DIESEL'); setQuantity(''); setStation(''); setNotes('');
  };

  const mutation = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = {
        productType,
        quantityLitres: Number(quantity),
        station: station || undefined,
        notes: notes || undefined,
      };
      if (mode === 'existing') {
        payload.truckId = truckId;
      } else {
        payload.manualPlateNumber = manualPlate.trim();
        if (manualTrailer.trim()) payload.manualTrailerPlate = manualTrailer.trim();
      }
      const { data } = await api.post('/fuel-requests', payload);
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fuel-requests'] });
      reset();
      onClose();
      alert.success(
        'Fuel request submitted',
        'Request sent to admin for approval. You will be notified when reviewed.',
      );
    },
    onError: (err: unknown) => {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Submit failed');
    },
  });

  const canSubmit =
    Number(quantity) > 0 &&
    !!station &&
    ((mode === 'existing' && !!truckId) || (mode === 'manual' && manualPlate.trim() !== ''));

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { reset(); onClose(); } }}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Request Fuel</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {/* Mode toggle */}
          <div className="flex gap-2 p-1 bg-slate-100 dark:bg-white/[0.06] rounded-lg">
            <button
              type="button"
              onClick={() => setMode('existing')}
              className={`flex-1 px-3 py-2 text-sm font-semibold rounded-md transition ${mode === 'existing' ? 'bg-white dark:bg-gray-800 shadow text-slate-900 dark:text-white' : 'text-slate-600 dark:text-gray-300'}`}
            >
              Existing Truck
            </button>
            <button
              type="button"
              onClick={() => setMode('manual')}
              className={`flex-1 px-3 py-2 text-sm font-semibold rounded-md transition ${mode === 'manual' ? 'bg-white dark:bg-gray-800 shadow text-slate-900 dark:text-white' : 'text-slate-600 dark:text-gray-300'}`}
            >
              New Truck (Manual)
            </button>
          </div>

          {mode === 'existing' ? (
            <div className="space-y-2">
              <Label>Select Truck *</Label>
              <Select value={truckId} onValueChange={(v) => setTruckId(v ?? '')}>
                <SelectTrigger>
                  <SelectValue>{truckId ? (trucks.find(t => t.id === truckId)?.plateNumber ?? 'Select truck') : <span className="text-muted-foreground">Select truck</span>}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {trucks.length === 0 ? (
                    <div className="px-2 py-1.5 text-sm text-slate-500 dark:text-gray-400">No approved trucks — use Manual Entry</div>
                  ) : (
                    trucks.map(t => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.plateNumber}{t.trailerPlate ? ` — ${t.trailerPlate}` : ''}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Plate Number *</Label>
                <Input value={manualPlate} onChange={(e) => setManualPlate(e.target.value)} placeholder="RAA 001 A" />
              </div>
              <div className="space-y-2">
                <Label>Trailer Plate</Label>
                <Input value={manualTrailer} onChange={(e) => setManualTrailer(e.target.value)} placeholder="KAA 123B" />
              </div>
              <p className="col-span-2 text-xs text-slate-500 dark:text-gray-400">
                Use manual entry for trucks not yet registered.
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Product Type *</Label>
              <Select value={productType} onValueChange={(v) => setProductType((v ?? 'DIESEL') as 'PETROL' | 'DIESEL')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="DIESEL">Diesel (AGO)</SelectItem>
                  <SelectItem value="PETROL">Petrol (PMS)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Volume (Litres) *</Label>
              <Input type="number" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="e.g. 5000" />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Fuel Station *</Label>
            <Select value={station} onValueChange={(v) => setStation((v ?? '') as 'MUHANGA' | 'NGOMA' | 'MUYUMBO' | '')}>
              <SelectTrigger>
                <SelectValue>
                  {station ? station.charAt(0) + station.slice(1).toLowerCase() : <span className="text-muted-foreground">Select station</span>}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="MUHANGA">Muhanga</SelectItem>
                <SelectItem value="NGOMA">Ngoma</SelectItem>
                <SelectItem value="MUYUMBO">Muyumbo</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Notes</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Additional context (optional)" />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button variant="outline" onClick={() => { reset(); onClose(); }}>Cancel</Button>
            <Button
              className="bg-orange-600 hover:bg-orange-700"
              disabled={!canSubmit || mutation.isPending}
              onClick={() => mutation.mutate()}
            >
              <Fuel className="mr-2 h-4 w-4" /> Submit Request
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
