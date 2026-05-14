import { cn } from '@/lib/utils';

const STATUS_CONFIG: Record<string, { bg: string; text: string; border: string; dot: string }> = {
  // Trip
  ASSIGNED:    { bg: 'bg-amber-500',    text: 'text-white', border: 'border-amber-500',    dot: 'bg-white' },
  IN_TRANSIT:  { bg: 'bg-blue-600',     text: 'text-white', border: 'border-blue-600',     dot: 'bg-white' },
  DELIVERED:   { bg: 'bg-emerald-600',  text: 'text-white', border: 'border-emerald-600',  dot: 'bg-white' },
  CLOSED:      { bg: 'bg-slate-600',    text: 'text-white', border: 'border-slate-600',    dot: 'bg-white' },
  // Truck
  AVAILABLE:   { bg: 'bg-emerald-600',  text: 'text-white', border: 'border-emerald-600',  dot: 'bg-white' },
  MAINTENANCE: { bg: 'bg-brand-500',    text: 'text-white', border: 'border-brand-500',    dot: 'bg-white' },
  // Invoice
  PENDING:     { bg: 'bg-amber-500',    text: 'text-white', border: 'border-amber-500',    dot: 'bg-white' },
  PARTIAL:     { bg: 'bg-blue-600',     text: 'text-white', border: 'border-blue-600',     dot: 'bg-white' },
  PAID:        { bg: 'bg-emerald-600',  text: 'text-white', border: 'border-emerald-600',  dot: 'bg-white' },
  // Fuel Request
  APPROVED:    { bg: 'bg-emerald-600',  text: 'text-white', border: 'border-emerald-600',  dot: 'bg-white' },
  REJECTED:    { bg: 'bg-brand-500',    text: 'text-white', border: 'border-brand-500',    dot: 'bg-white' },
  FULFILLED:   { bg: 'bg-violet-600',   text: 'text-white', border: 'border-violet-600',   dot: 'bg-white' },
  CANCELLED:   { bg: 'bg-gray-500',     text: 'text-white', border: 'border-gray-500',     dot: 'bg-white' },
  // Location
  ON_ROUTE:    { bg: 'bg-blue-600',     text: 'text-white', border: 'border-blue-600',     dot: 'bg-white' },
  ARRIVED:     { bg: 'bg-emerald-600',  text: 'text-white', border: 'border-emerald-600',  dot: 'bg-white' },
  DELAYED:     { bg: 'bg-amber-500',    text: 'text-white', border: 'border-amber-500',    dot: 'bg-white' },
  BREAKDOWN:   { bg: 'bg-brand-500',    text: 'text-white', border: 'border-brand-500',    dot: 'bg-white' },
  OFFLOADED:   { bg: 'bg-violet-600',   text: 'text-white', border: 'border-violet-600',   dot: 'bg-white' },
};

const LABELS: Record<string, string> = {
  IN_TRANSIT: 'In Transit',
  ON_ROUTE:   'On Route',
};

function toLabel(status: string) {
  if (LABELS[status]) return LABELS[status];
  return status
    .split('_')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const cfg = STATUS_CONFIG[status] ?? {
    bg: 'bg-slate-600',
    text: 'text-white',
    border: 'border-slate-600',
    dot: 'bg-white',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center px-2.5 py-1 rounded-full text-[11px] font-semibold border text-center leading-none',
        cfg.bg,
        cfg.text,
        cfg.border,
        className,
      )}
    >
      {toLabel(status)}
    </span>
  );
}
