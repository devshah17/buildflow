'use client';

import * as React from 'react';
import Alert from '@mui/material/Alert';
import Slide, { type SlideProps } from '@mui/material/Slide';
import Snackbar from '@mui/material/Snackbar';
import { dismissToast } from '@/store/slices/uiSlice';
import { useAppDispatch, useAppSelector } from '@/store';

function SlideUpTransition(props: SlideProps) {
  return <Slide {...props} direction="up" />;
}

/**
 * Renders queued application toast notifications from the Redux UI store with smooth slide transitions.
 */
export function ToastContainer() {
  const dispatch = useAppDispatch();
  const toasts = useAppSelector((state) => state.ui.toasts);
  const currentToast = toasts[0];

  if (!currentToast) {
    return null;
  }

  return (
    <Snackbar
      key={currentToast.id}
      open
      autoHideDuration={currentToast.autoHideDurationMs ?? 4500}
      slots={{ transition: SlideUpTransition }}
      onClose={(_event, reason) => {
        if (reason !== 'clickaway') {
          dispatch(dismissToast(currentToast.id));
        }
      }}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
    >
      <Alert
        severity={currentToast.severity}
        variant="filled"
        elevation={0}
        onClose={() => dispatch(dismissToast(currentToast.id))}
        sx={{
          width: '100%',
          borderRadius: '16px',
          fontWeight: 500,
          backdropFilter: 'blur(16px)',
          boxShadow: '0 16px 40px -8px rgba(0, 0, 0, 0.24)',
        }}
      >
        {currentToast.message}
      </Alert>
    </Snackbar>
  );
}
