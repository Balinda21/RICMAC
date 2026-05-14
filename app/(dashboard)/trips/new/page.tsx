'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TopBar } from '@/components/shared/TopBar';
import { PageHeader } from '@/components/shared/PageHeader';
import { toast } from 'sonner';
import { useAlert } from '@/contexts/AlertContext';
import { Loader2, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { PRODUCT_TYPES, LOADING_LOCATIONS, DEPOTS_BY_LOCATION } from '@/lib/constants';
import { Truck, Driver } from '@/lib/types';
import { useAuth } from '@/contexts/AuthContext';
import { useEffect } from 'react';

const schema = z.object({
  truckId: z.string().min(1, 'Required'),
  driverId: z.string().min(1, 'Required'),
  loadingLocation: z.string().min(1, 'Required'),
  productType: z.string().min(1, 'Required'),
  volObsLitres: z.coerce.number().positive('Must be positive').optional(),
  // vol20cLitres provided at trip close (after departure)
  // Optional client-side: server auto-fills from partner config when missing
  allowableLossPercent: z.coerce.number().min(0).max(100).optional(),
  transportRatePerL: z.coerce.number().positive().optional(),
  productRatePerL: z.coerce.number().positive().optional(),
  exchangeRate: z.coerce.number().optional(),
  trailerPlate: z.string().optional(),
  depotName: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

export default function NewTripPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const alert = useAlert();
  const { user } = useAuth();
  const isPartner = user?.role === 'PARTNER';

  // Role guard: CLIENT must use /transport-requests, not /trips/new
  useEffect(() => {
    if (user && user.role !== 'ADMIN' && user.role !== 'PARTNER') {
      router.replace('/transport-requests');
    }
  }, [user, router]);

  if (user && user.role !== 'ADMIN' && user.role !== 'PARTNER') {
    return null;
  }

  const { data: trucks = [] } = useQuery<Truck[]>({
    queryKey: ['trucks-available'],
    queryFn: async () => {
      const { data } = await api.get('/trucks');
      return data.data.filter((t: Truck) => t.status === 'AVAILABLE');
    },
  });

  const { data: drivers = [] } = useQuery<Driver[]>({
    queryKey: ['drivers'],
    queryFn: async () => { const { data } = await api.get('/drivers'); return data.data; },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema) as any,
    defaultValues: { allowableLossPercent: 0.3, transportRatePerL: 0.095, productRatePerL: 0.76 },
  });

  const [truckId, driverId, loadingLocation, productType, depotName] = watch([
    'truckId', 'driverId', 'loadingLocation', 'productType', 'depotName',
  ]);

  const depotOptions = loadingLocation ? (DEPOTS_BY_LOCATION[loadingLocation] ?? []) : [];

  // Reset depot if loading location changes and current depot not valid for new country
  useEffect(() => {
    if (depotName && !depotOptions.includes(depotName)) {
      setValue('depotName', '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingLocation]);

  const selectedTruck   = trucks.find(t => t.id === truckId);
  const selectedDriver  = drivers.find(d => d.id === driverId);

  // Auto-fill VOL OBS + trailer plate from selected truck
  useEffect(() => {
    if (!selectedTruck) return;
    if (selectedTruck.volObsLitres != null) {
      setValue('volObsLitres', Number(selectedTruck.volObsLitres));
    }
    if (selectedTruck.trailerPlate) {
      setValue('trailerPlate', selectedTruck.trailerPlate);
    }
  }, [selectedTruck, setValue]);

  const truckLabel    = selectedTruck  ? `${selectedTruck.plateNumber}${selectedTruck.trailerPlate ? ` / ${selectedTruck.trailerPlate}` : ''}` : '';
  const driverLabel   = selectedDriver ? selectedDriver.fullName : '';
  const locationLabel = loadingLocation ? loadingLocation.replace(/_/g, ' ') : '';

  const mutation = useMutation({
    mutationFn: async (body: FormData) => {
      // Strip undefined/NaN/empty fields so server applies its defaults
      const payload: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(body)) {
        if (v === undefined || v === null || v === '' || (typeof v === 'number' && Number.isNaN(v))) continue;
        payload[k] = v;
      }
      const { data } = await api.post('/trips', payload);
      return data.data;
    },
    onSuccess: (trip) => {
      qc.invalidateQueries({ queryKey: ['trips'] });
      alert.success(
        'Trip created',
        `Trip ${trip.tripCode} created successfully and ready to dispatch.`,
        () => router.push(`/trips/${trip.id}`),
      );
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Failed to create trip';
      toast.error(msg);
    },
  });

  function onSubmit(data: FormData) { mutation.mutate(data); }

  return (
    <div className="flex flex-col h-full">
      <TopBar title="New Trip" />
      <div className="flex-1 p-4 sm:p-6 overflow-auto max-w-3xl mx-auto w-full">
        <PageHeader
          title="Create New Trip"
          actions={
            <Link href="/trips">
              <Button variant="outline" size="sm"><ArrowLeft className="mr-2 h-4 w-4" /> Back</Button>
            </Link>
          }
        />

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Assignment */}
          <Card>
            <CardHeader><CardTitle className="text-sm">Assignment</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Truck *</Label>
                <Select onValueChange={(v) => setValue('truckId', (v as string) ?? '')}>
                  <SelectTrigger className={errors.truckId ? 'border-red-500' : ''}>
                    <SelectValue>{truckLabel || <span className="text-muted-foreground">Select truck</span>}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {trucks.map(t => {
                      const label = `${t.plateNumber}${t.trailerPlate ? ` / ${t.trailerPlate}` : ''}`;
                      return <SelectItem key={t.id} value={t.id}>{label}</SelectItem>;
                    })}
                  </SelectContent>
                </Select>
                {errors.truckId && <p className="text-xs text-brand-500">{errors.truckId.message}</p>}
              </div>

              <div className="space-y-2">
                <Label>Driver *</Label>
                <Select onValueChange={(v) => setValue('driverId', (v as string) ?? '')}>
                  <SelectTrigger className={errors.driverId ? 'border-red-500' : ''}>
                    <SelectValue>{driverLabel || <span className="text-muted-foreground">Select driver</span>}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {drivers.map(d => <SelectItem key={d.id} value={d.id}>{d.fullName}</SelectItem>)}
                  </SelectContent>
                </Select>
                {errors.driverId && <p className="text-xs text-brand-500">{errors.driverId.message}</p>}
              </div>

            </CardContent>
          </Card>

          {/* Cargo */}
          <Card>
            <CardHeader><CardTitle className="text-sm">Cargo Details</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Loading Location *</Label>
                <Select onValueChange={(v) => setValue('loadingLocation', (v as string) ?? '')}>
                  <SelectTrigger>
                    <SelectValue>{locationLabel || <span className="text-muted-foreground">Select location</span>}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {LOADING_LOCATIONS.map(l => <SelectItem key={l} value={l}>{l.replace(/_/g, ' ')}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Product Type *</Label>
                <Select onValueChange={(v) => setValue('productType', (v as string) ?? '')}>
                  <SelectTrigger>
                    <SelectValue>{productType || <span className="text-muted-foreground">Select product</span>}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {PRODUCT_TYPES.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Observed Volume (L) *</Label>
                <Input type="number" step="0.01" placeholder="45000" {...register('volObsLitres')} />
                {errors.volObsLitres && <p className="text-xs text-brand-500">{errors.volObsLitres.message}</p>}
                <p className="text-xs text-slate-400 dark:text-gray-500">Volume at 20°C is captured at trip close.</p>
              </div>

              <div className="space-y-2">
                <Label>Depot</Label>
                <Select
                  value={depotName || ''}
                  onValueChange={(v) => setValue('depotName', (v as string) ?? '')}
                  disabled={!loadingLocation}
                >
                  <SelectTrigger>
                    <SelectValue>
                      {depotName || (
                        <span className="text-muted-foreground">
                          {loadingLocation ? 'Select depot' : 'Choose loading location first'}
                        </span>
                      )}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {depotOptions.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Trailer Plate</Label>
                <Input placeholder="e.g. KAA 123B" {...register('trailerPlate')} />
              </div>
            </CardContent>
          </Card>

          {/* Financials — admin only. Partner rates auto-fill server-side from partner config. */}
          {isPartner ? (
            <div className="rounded-lg border border-blue-200 bg-blue-50 dark:bg-blue-500/[0.12] p-4 text-sm text-blue-800">
              <strong>Financials auto-applied.</strong> Transport rate, product rate, and allowable-loss
              tolerance are configured by admin on your partner profile and applied automatically when this trip
              closes. Contact admin if these need adjustment.
            </div>
          ) : (
            <Card>
              <CardHeader><CardTitle className="text-sm">Financial Parameters</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Allowable Loss % *</Label>
                  <Input type="number" step="0.01" {...register('allowableLossPercent')} />
                </div>
                <div className="space-y-2">
                  <Label>Transport Rate ($/L) *</Label>
                  <Input type="number" step="0.0001" {...register('transportRatePerL')} />
                </div>
                <div className="space-y-2">
                  <Label>Product Rate ($/L) *</Label>
                  <Input type="number" step="0.0001" {...register('productRatePerL')} />
                </div>
                <div className="space-y-2">
                  <Label>Exchange Rate (RWF/$)</Label>
                  <Input type="number" step="1" placeholder="1300" {...register('exchangeRate')} />
                </div>
              </CardContent>
            </Card>
          )}

          <div className="flex justify-end gap-3">
            <Link href="/trips"><Button variant="outline" type="button">Cancel</Button></Link>
            <Button type="submit" className="bg-brand-500 hover:bg-brand-600" disabled={mutation.isPending}>
              {mutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating…</> : 'Create Trip'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
