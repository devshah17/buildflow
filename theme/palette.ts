import type { PaletteOptions } from '@mui/material/styles';

export const APPLE_SAMSUNG_TOKENS = {
  blue: '#0071E3',
  blueHover: '#0077ED',
  blueActive: '#006EDB',
  darkBlue: '#2997FF',
  inkLight: '#1D1D1F',
  inkDark: '#F5F5F7',
  mutedLight: '#6E6E73',
  mutedDark: '#A1A1A6',
  canvasLight: '#F5F5F7',
  canvasDark: '#000000',
  surfaceLight: '#FFFFFF',
  surfaceDark: '#161617',
  elevatedDark: '#1D1D1F',
  hairlineLight: 'rgba(0, 0, 0, 0.08)',
  hairlineDark: 'rgba(255, 255, 255, 0.12)',
} as const;

export const STATUS_COLORS = {
  todo: {
    main: '#6E6E73',
    light: '#F5F5F7',
    dark: '#3A3A3C',
  },
  in_progress: {
    main: '#0071E3',
    light: '#EBF5FF',
    dark: '#0A4A8F',
  },
  done: {
    main: '#1D9A52',
    light: '#EBF9F0',
    dark: '#14532D',
  },
} as const;

export const PRIORITY_COLORS = {
  lowest: '#8E8E93',
  low: '#0071E3',
  medium: '#FF9F0A',
  high: '#FF6B00',
  critical: '#FF3B30',
} as const;

export const lightPalette: PaletteOptions = {
  mode: 'light',
  primary: {
    main: '#0071E3',
    light: '#2997FF',
    dark: '#005BB5',
    contrastText: '#FFFFFF',
  },
  secondary: {
    main: '#1D1D1F',
    light: '#424245',
    dark: '#000000',
    contrastText: '#FFFFFF',
  },
  success: {
    main: '#1D9A52',
    light: '#34C759',
    dark: '#157A3F',
  },
  warning: {
    main: '#E68A00',
    light: '#FF9F0A',
    dark: '#B26A00',
  },
  error: {
    main: '#D92D20',
    light: '#FF453A',
    dark: '#B42318',
  },
  info: {
    main: '#0071E3',
    light: '#2997FF',
    dark: '#005BB5',
  },
  background: {
    default: '#F5F5F7',
    paper: '#FFFFFF',
  },
  text: {
    primary: '#1D1D1F',
    secondary: '#6E6E73',
    disabled: '#AEAEB2',
  },
  divider: 'rgba(0, 0, 0, 0.08)',
};

export const darkPalette: PaletteOptions = {
  mode: 'dark',
  primary: {
    main: '#2997FF',
    light: '#5AC8FA',
    dark: '#0071E3',
    contrastText: '#FFFFFF',
  },
  secondary: {
    main: '#F5F5F7',
    light: '#FFFFFF',
    dark: '#D2D2D7',
    contrastText: '#1D1D1F',
  },
  success: {
    main: '#30D158',
    light: '#63E682',
    dark: '#1D9A52',
  },
  warning: {
    main: '#FF9F0A',
    light: '#FFB340',
    dark: '#C97A00',
  },
  error: {
    main: '#FF453A',
    light: '#FF6961',
    dark: '#D92D20',
  },
  info: {
    main: '#2997FF',
    light: '#64D2FF',
    dark: '#0071E3',
  },
  background: {
    default: '#000000',
    paper: '#161617',
  },
  text: {
    primary: '#F5F5F7',
    secondary: '#A1A1A6',
    disabled: '#636366',
  },
  divider: 'rgba(255, 255, 255, 0.12)',
};
