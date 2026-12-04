import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { HealthStatusPayload } from '@/app/api/health/route';
import type { ApiSuccessResponse } from '@/lib/api/response';

export const API_TAG_TYPES = [
  'Health',
  'User',
  'Organization',
  'Workspace',
  'Team',
  'Project',
  'Issue',
  'Comment',
  'Sprint',
  'Board',
  'Workflow',
  'CustomField',
  'Notification',
  'Worklog',
  'Filter',
  'Automation',
  'Report',
  'AuditLog',
] as const;

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({
    baseUrl: '/api',
    credentials: 'include',
  }),
  tagTypes: API_TAG_TYPES,
  endpoints: (builder) => ({
    getHealth: builder.query<HealthStatusPayload, void>({
      query: () => '/health',
      transformResponse: (response: ApiSuccessResponse<HealthStatusPayload>) => response.data,
      providesTags: ['Health'],
    }),
  }),
});

export const { useGetHealthQuery } = baseApi;
