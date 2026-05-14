'use client';

import { createContext, useContext, useState, ReactNode, useCallback } from 'react';
import { AlertDialog, type AlertVariant } from '@/components/shared/AlertDialog';

interface AlertOptions {
  title: string;
  description?: string;
  variant?: AlertVariant;
  primaryLabel?: string;
  onConfirm?: () => void;
}

interface AlertContextType {
  show: (opts: AlertOptions) => void;
  success: (title: string, description?: string, onConfirm?: () => void) => void;
  info: (title: string, description?: string, onConfirm?: () => void) => void;
  warning: (title: string, description?: string, onConfirm?: () => void) => void;
  error: (title: string, description?: string, onConfirm?: () => void) => void;
}

const AlertContext = createContext<AlertContextType | null>(null);

export function AlertProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [opts, setOpts] = useState<AlertOptions>({ title: '' });

  const show = useCallback((o: AlertOptions) => {
    setOpts(o);
    setOpen(true);
  }, []);

  const mk = (variant: AlertVariant) =>
    (title: string, description?: string, onConfirm?: () => void) =>
      show({ title, description, variant, onConfirm });

  const value: AlertContextType = {
    show,
    success: mk('success'),
    info: mk('info'),
    warning: mk('warning'),
    error: mk('error'),
  };

  return (
    <AlertContext.Provider value={value}>
      {children}
      <AlertDialog
        open={open}
        onOpenChange={setOpen}
        variant={opts.variant ?? 'success'}
        title={opts.title}
        description={opts.description}
        primaryAction={{
          label: opts.primaryLabel ?? 'Okay, Got It',
          onClick: () => {
            opts.onConfirm?.();
            setOpen(false);
          },
        }}
      />
    </AlertContext.Provider>
  );
}

export function useAlert() {
  const ctx = useContext(AlertContext);
  if (!ctx) throw new Error('useAlert must be used within AlertProvider');
  return ctx;
}
