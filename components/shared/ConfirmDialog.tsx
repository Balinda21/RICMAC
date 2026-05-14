'use client';

import { AlertDialog, type AlertVariant } from './AlertDialog';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  variant?: AlertVariant;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title = 'Are you sure?',
  description = 'This action cannot be undone.',
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  loading = false,
  onConfirm,
  variant,
}: ConfirmDialogProps) {
  // Default: destructive = error variant, otherwise warning
  const v: AlertVariant =
    variant ?? (confirmLabel.toLowerCase().includes('delete') ? 'error' : 'warning');

  return (
    <AlertDialog
      open={open}
      onOpenChange={onOpenChange}
      variant={v}
      title={title}
      description={description}
      primaryAction={{
        label: confirmLabel,
        onClick: onConfirm,
        loading,
      }}
      secondaryAction={{
        label: cancelLabel,
      }}
    />
  );
}
