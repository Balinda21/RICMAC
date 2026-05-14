import { format, parseISO } from 'date-fns';

export function formatDate(date: string | Date | undefined | null): string {
  if (!date) return '—';
  try {
    const d = typeof date === 'string' ? parseISO(date) : date;
    return format(d, 'dd MMM yyyy');
  } catch { return '—'; }
}

export function formatDateTime(date: string | Date | undefined | null): string {
  if (!date) return '—';
  try {
    const d = typeof date === 'string' ? parseISO(date) : date;
    return format(d, 'dd MMM yyyy HH:mm');
  } catch { return '—'; }
}

export function formatNumber(n: number | string | undefined | null, decimals = 2): string {
  if (n === null || n === undefined) return '—';
  return Number(n).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function formatCurrency(n: number | string | undefined | null, currency = 'USD'): string {
  if (n === null || n === undefined) return '—';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(Number(n));
}

export function formatLitres(n: number | string | undefined | null): string {
  if (n === null || n === undefined) return '—';
  return `${formatNumber(n, 0)} L`;
}
