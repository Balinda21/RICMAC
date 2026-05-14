import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: LucideIcon;
  iconBg?: string;
  iconColor?: string;
  cardBg?: string;
  trend?: { value: number; label: string };
  className?: string;
}

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  iconBg = 'bg-slate-100 dark:bg-white/[0.06]',
  iconColor = 'text-slate-600 dark:text-gray-300',
  cardBg,
  trend,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-slate-100 dark:border-white/[0.06] bg-white dark:bg-gray-800 p-5',
        'shadow-[0_1px_2px_rgba(15,23,42,0.04),0_6px_20px_-6px_rgba(15,23,42,0.07)]',
        'hover:-translate-y-0.5 hover:shadow-[0_2px_4px_rgba(15,23,42,0.06),0_10px_28px_-6px_rgba(15,23,42,0.1)]',
        'transition-all duration-200',
        cardBg,
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-400 dark:text-gray-500 mb-2">
            {title}
          </p>
          <p className="text-2xl font-black text-slate-800 dark:text-gray-100 tracking-tight leading-none truncate">
            {value}
          </p>
          {subtitle && (
            <p className="text-xs font-medium text-slate-400 dark:text-gray-500 mt-1.5">{subtitle}</p>
          )}
          {trend && (
            <p
              className={cn(
                'text-xs font-semibold mt-2 flex items-center gap-1',
                trend.value >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-brand-500 dark:text-brand-300',
              )}
            >
              <span>{trend.value >= 0 ? '↑' : '↓'}</span>
              <span>{Math.abs(trend.value)}%</span>
              <span className="text-slate-400 dark:text-gray-500 font-medium">{trend.label}</span>
            </p>
          )}
        </div>
        {Icon && (
          <div
            className={cn(
              'w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-sm',
              iconBg,
            )}
          >
            <Icon className={cn('w-5 h-5', iconColor)} />
          </div>
        )}
      </div>
    </div>
  );
}
