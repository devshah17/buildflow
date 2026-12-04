'use client';

import { useCallback, useContext, useMemo } from 'react';
import { ReactReduxContext } from 'react-redux';
import { enqueueToast, type ToastSeverity } from '@/store/slices/uiSlice';

/**
 * Safe toast dispatcher that enqueues global Snackbar notifications when
 * rendered inside Redux Provider, and gracefully no-ops in isolated tests.
 */
export function useToast() {
  const reduxCtx = useContext(ReactReduxContext);

  const notify = useCallback(
    (message: string, severity: ToastSeverity = 'info', autoHideDurationMs?: number) => {
      if (!reduxCtx?.store) return;
      reduxCtx.store.dispatch(enqueueToast({ message, severity, autoHideDurationMs }));
    },
    [reduxCtx],
  );

  return useMemo(
    () => ({
      success: (message: string) => notify(message, 'success'),
      error: (message: string) => notify(message, 'error', 6000),
      info: (message: string) => notify(message, 'info'),
      warning: (message: string) => notify(message, 'warning', 5000),
    }),
    [notify],
  );
}
