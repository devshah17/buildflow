import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { IssuePriority, IssueType } from '@/lib/config/constants';

export type ToastSeverity = 'success' | 'info' | 'warning' | 'error';

export interface ToastMessage {
  id: string;
  message: string;
  severity: ToastSeverity;
  autoHideDurationMs?: number;
}

export interface ProjectFilterState {
  search: string;
  typeFilter: IssueType | '';
  priorityFilter: IssuePriority | '';
  assigneeFilter: string;
  epicFilter: string;
}

export const DEFAULT_PROJECT_FILTERS: ProjectFilterState = {
  search: '',
  typeFilter: '',
  priorityFilter: '',
  assigneeFilter: '',
  epicFilter: '',
};

export interface UiState {
  sidebarCollapsed: boolean;
  mobileSidebarOpen: boolean;
  commandPaletteOpen: boolean;
  activeWorkspaceSlug: string | null;
  toasts: ToastMessage[];
  projectFilters: Record<string, ProjectFilterState>;
}

const initialState: UiState = {
  sidebarCollapsed: false,
  mobileSidebarOpen: false,
  commandPaletteOpen: false,
  activeWorkspaceSlug: null,
  toasts: [],
  projectFilters: {},
};

export const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleSidebarCollapsed(state) {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setSidebarCollapsed(state, action: PayloadAction<boolean>) {
      state.sidebarCollapsed = action.payload;
    },
    setMobileSidebarOpen(state, action: PayloadAction<boolean>) {
      state.mobileSidebarOpen = action.payload;
    },
    setCommandPaletteOpen(state, action: PayloadAction<boolean>) {
      state.commandPaletteOpen = action.payload;
    },
    toggleCommandPalette(state) {
      state.commandPaletteOpen = !state.commandPaletteOpen;
    },
    setActiveWorkspaceSlug(state, action: PayloadAction<string | null>) {
      state.activeWorkspaceSlug = action.payload;
    },
    enqueueToast(state, action: PayloadAction<Omit<ToastMessage, 'id'> & { id?: string }>) {
      const id = action.payload.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      state.toasts.push({
        id,
        message: action.payload.message,
        severity: action.payload.severity,
        autoHideDurationMs: action.payload.autoHideDurationMs ?? 4500,
      });
    },
    dismissToast(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((toast) => toast.id !== action.payload);
    },
    setProjectFilters(
      state,
      action: PayloadAction<{ projectKey: string; patch: Partial<ProjectFilterState> }>,
    ) {
      const { projectKey, patch } = action.payload;
      const existing = state.projectFilters[projectKey] ?? DEFAULT_PROJECT_FILTERS;
      state.projectFilters[projectKey] = { ...existing, ...patch };
    },
    resetProjectFilters(state, action: PayloadAction<string>) {
      delete state.projectFilters[action.payload];
    },
  },
});

export const {
  toggleSidebarCollapsed,
  setSidebarCollapsed,
  setMobileSidebarOpen,
  setCommandPaletteOpen,
  toggleCommandPalette,
  setActiveWorkspaceSlug,
  enqueueToast,
  dismissToast,
  setProjectFilters,
  resetProjectFilters,
} = uiSlice.actions;

export default uiSlice.reducer;
