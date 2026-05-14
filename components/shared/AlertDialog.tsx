'use client';

import { Dialog, DialogContent } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { CheckCircle2, Info, AlertTriangle, XCircle } from 'lucide-react';

export type AlertVariant = 'success' | 'info' | 'warning' | 'error';

interface ActionButton {
  label: string;
  onClick?: () => void;
  loading?: boolean;
  variant?: 'primary' | 'outline';
}

interface AlertDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  variant?: AlertVariant;
  title: string;
  description?: string;
  primaryAction?: ActionButton;
  secondaryAction?: ActionButton;
  showCloseButton?: boolean;
}

const VARIANTS: Record<
  AlertVariant,
  {
    blob: string;
    icon: React.ElementType;
    iconColor: string;
    button: string;
  }
> = {
  success: {
    blob: 'fill-success-50 dark:fill-success-500/15',
    icon: CheckCircle2,
    iconColor: 'text-success-600 dark:text-success-500',
    button: 'bg-success-500 hover:bg-success-600',
  },
  info: {
    blob: 'fill-blue-light-50 dark:fill-blue-light-500/15',
    icon: Info,
    iconColor: 'text-blue-light-500',
    button: 'bg-blue-light-500 hover:bg-blue-light-600',
  },
  warning: {
    blob: 'fill-warning-50 dark:fill-warning-500/15',
    icon: AlertTriangle,
    iconColor: 'text-warning-600 dark:text-warning-400',
    button: 'bg-warning-500 hover:bg-warning-600',
  },
  error: {
    blob: 'fill-error-50 dark:fill-error-500/15',
    icon: XCircle,
    iconColor: 'text-error-600 dark:text-error-500',
    button: 'bg-error-500 hover:bg-error-600',
  },
};

const BLOB_PATH =
  'M34.364 6.85053C38.6205 -2.28351 51.3795 -2.28351 55.636 6.85053C58.0129 11.951 63.5594 14.6722 68.9556 13.3853C78.6192 11.0807 86.5743 21.2433 82.2185 30.3287C79.7862 35.402 81.1561 41.5165 85.5082 45.0122C93.3019 51.2725 90.4628 63.9451 80.7747 66.1403C75.3648 67.3661 71.5265 72.2695 71.5572 77.9156C71.6123 88.0265 60.1169 93.6664 52.3918 87.3184C48.0781 83.7737 41.9219 83.7737 37.6082 87.3184C29.8831 93.6664 18.3877 88.0266 18.4428 77.9156C18.4735 72.2695 14.6352 67.3661 9.22531 66.1403C-0.462787 63.9451 -3.30193 51.2725 4.49185 45.0122C8.84391 41.5165 10.2138 35.402 7.78151 30.3287C3.42572 21.2433 11.3808 11.0807 21.0444 13.3853C26.4406 14.6722 31.9871 11.951 34.364 6.85053Z';

export function AlertDialog({
  open,
  onOpenChange,
  variant = 'success',
  title,
  description,
  primaryAction,
  secondaryAction,
  showCloseButton = false,
}: AlertDialogProps) {
  const v = VARIANTS[variant];
  const Icon = v.icon;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-[480px] p-6 lg:p-8 text-center"
        showCloseButton={showCloseButton}
      >
        <div className="relative flex items-center justify-center mb-6">
          <svg
            className={v.blob}
            width="90"
            height="90"
            viewBox="0 0 90 90"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d={BLOB_PATH} />
          </svg>
          <span className="absolute -translate-x-1/2 -translate-y-1/2 left-1/2 top-1/2">
            <Icon className={cn('w-9 h-9', v.iconColor)} strokeWidth={2.2} />
          </span>
        </div>

        <h4 className="mb-2 text-2xl font-semibold text-gray-800 dark:text-white/90">
          {title}
        </h4>
        {description && (
          <p className="text-sm leading-6 text-gray-500 dark:text-gray-400">
            {description}
          </p>
        )}

        <div className="flex flex-col-reverse sm:flex-row items-center justify-center w-full gap-3 mt-7">
          {secondaryAction && (
            <button
              type="button"
              onClick={() => {
                secondaryAction.onClick?.();
                onOpenChange(false);
              }}
              disabled={secondaryAction.loading}
              className="flex justify-center w-full sm:w-auto px-5 py-3 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg shadow-theme-xs hover:bg-gray-50 dark:hover:bg-white/[0.05] disabled:opacity-50"
            >
              {secondaryAction.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              primaryAction?.onClick?.();
              if (!primaryAction?.onClick) onOpenChange(false);
            }}
            disabled={primaryAction?.loading}
            className={cn(
              'flex justify-center w-full sm:w-auto px-5 py-3 text-sm font-medium text-white rounded-lg shadow-theme-xs disabled:opacity-50',
              v.button,
            )}
          >
            {primaryAction?.loading ? 'Working…' : primaryAction?.label ?? 'Okay, Got It'}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
