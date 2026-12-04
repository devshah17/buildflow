'use client';

import * as React from 'react';
import { SessionProvider } from 'next-auth/react';
import { Provider } from 'react-redux';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { makeStore, type AppStore } from '@/store';
import { appTheme } from '@/theme';
import { ToastContainer } from '@/components/ui/ToastContainer';

export interface AppProvidersProps {
  children: React.ReactNode;
}

/**
 * Root client providers wrapping NextAuth session, Redux store, MUI theme, CSS baseline, and toast host.
 */
export function AppProviders({ children }: AppProvidersProps) {
  const [store] = React.useState<AppStore>(() => makeStore());

  return (
    <SessionProvider>
      <Provider store={store}>
        <ThemeProvider theme={appTheme} defaultMode="light">
          <CssBaseline />
          {children}
          <ToastContainer />
        </ThemeProvider>
      </Provider>
    </SessionProvider>
  );
}
