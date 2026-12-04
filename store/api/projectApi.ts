import type { ApiSuccessResponse, PaginationMeta } from '@/lib/api/response';
import type {
  DashboardDateRange,
  DashboardWidgetId,
  IssuePriority,
  IssueType,
  StatusCategory,
} from '@/lib/config/constants';
import type { Permission } from '@/lib/config/permissions';
import type { ProjectStatus, ProjectVisibility } from '@/models/Project';
import { baseApi } from '@/store/api/baseApi';

export interface ProjectProgressDto {
  totalIssues: number;
  todoIssues: number;
  inProgressIssues: number;
  doneIssues: number;
  overdueIssues: number;
  completionPercentage: number;
}

export interface ProjectSummaryDto {
  id: string;
  name: string;
  key: string;
  description?: string;
  status: ProjectStatus;
  category: string;
  avatar: { color: string; icon?: string; url?: string };
  visibility: ProjectVisibility;
  startDate: string | null;
  endDate: string | null;
  settings: {
    defaultIssueType: IssueType;
    defaultBoardType: 'kanban' | 'scrum';
    allowTimeTracking: boolean;
  };
  issueCounter: number;
  memberCount: number;
  progress: ProjectProgressDto;
  lead: { id: string; name: string; email: string; avatarUrl?: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectDetailDto extends ProjectSummaryDto {
  permissions: Permission[];
  roleKey: string;
  workflow: {
    id: string;
    name: string;
    statuses: Array<{
      id: string;
      name: string;
      category: StatusCategory;
      color: string;
      order: number;
    }>;
  } | null;
  boards: Array<{
    id: string;
    name: string;
    type: 'kanban' | 'scrum';
    columns: Array<{ id: string; name: string; statusIds: string[]; order: number }>;
  }>;
}

export interface ProjectMemberDto {
  id: string;
  userId: string;
  roleKey: string;
  roleName: string;
  customRoleId: string | null;
  permissionOverrides: {
    allow: Permission[];
    deny: Permission[];
  };
  joinedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    avatarUrl?: string;
    jobTitle?: string;
    availability: string;
  } | null;
}

export interface DashboardDto {
  summary: {
    totalProjects: number;
    activeProjects: number;
    completedProjects: number;
    totalIssues: number;
    openIssues: number;
    inProgressIssues: number;
    overdueIssues: number;
    assignedToMe: number;
    createdByMe: number;
  };
  charts: {
    issuesByStatus: Array<{ name: string; category: string; count: number }>;
    issuesByPriority: Array<{ priority: IssuePriority; count: number }>;
    issuesByType: Array<{ type: IssueType; count: number }>;
    projectProgress: Array<{
      id: string;
      key: string;
      name: string;
      total: number;
      done: number;
      completionPercentage: number;
    }>;
    weeklyCreatedVsCompleted: Array<{ week: string; created: number; completed: number }>;
    teamPerformance: Array<{
      userId: string;
      name: string;
      assigned: number;
      inProgress: number;
      completed: number;
      storyPoints: number;
    }>;
    sprintProgress: Array<{
      id: string;
      name: string;
      projectKey: string;
      status: string;
      totalIssues: number;
      doneIssues: number;
      totalPoints: number;
      donePoints: number;
      completionPercentage: number;
    }>;
  };
  recentlyUpdatedIssues: Array<{
    id: string;
    key: string;
    title: string;
    priority: IssuePriority;
    statusName: string;
    statusCategory: StatusCategory;
    updatedAt: string;
  }>;
  upcomingDeadlines: Array<{
    id: string;
    key: string;
    title: string;
    priority: IssuePriority;
    dueDate: string;
    isOverdue: boolean;
  }>;
  teamWorkload: Array<{
    userId: string;
    name: string;
    assigned: number;
    inProgress: number;
    completed: number;
    storyPoints: number;
  }>;
  activityFeed: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    createdAt: string;
    actor: { id: string; name: string } | null;
  }>;
  preferences: {
    widgets: DashboardWidgetId[];
    defaultDateRange: DashboardDateRange;
  };
}

export const projectApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getProjects: builder.query<
      { items: ProjectSummaryDto[]; meta?: PaginationMeta },
      {
        workspaceId: string;
        page?: number;
        limit?: number;
        search?: string;
        status?: ProjectStatus;
        includeArchived?: boolean;
      }
    >({
      query: ({ workspaceId, page = 1, limit = 25, search, status, includeArchived }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/projects`,
        params: {
          page,
          limit,
          ...(search ? { search } : {}),
          ...(status ? { status } : {}),
          ...(includeArchived ? { includeArchived: 'true' } : {}),
        },
      }),
      transformResponse: (res: ApiSuccessResponse<ProjectSummaryDto[]>) => ({
        items: res.data,
        meta: res.meta,
      }),
      providesTags: ['Project'],
    }),
    createProject: builder.mutation<
      { id: string; name: string; key: string },
      {
        workspaceId: string;
        name: string;
        key: string;
        description?: string;
        leadId?: string;
        startDate?: string | null;
        endDate?: string | null;
        status?: 'planned' | 'active' | 'on_hold' | 'completed';
        category?: string;
        avatarColor?: string;
        visibility?: ProjectVisibility;
        defaultBoardType?: 'kanban' | 'scrum';
        defaultIssueType?: IssueType;
      }
    >({
      query: ({ workspaceId, ...body }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/projects`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<{ id: string; name: string; key: string }>) =>
        res.data,
      invalidatesTags: ['Project', 'Report', 'AuditLog'],
    }),
    getProjectDetails: builder.query<
      ProjectDetailDto,
      { workspaceId: string; projectId: string }
    >({
      query: ({ workspaceId, projectId }) =>
        `/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}`,
      transformResponse: (res: ApiSuccessResponse<ProjectDetailDto>) => res.data,
      providesTags: ['Project'],
    }),
    updateProject: builder.mutation<
      ProjectDetailDto,
      {
        workspaceId: string;
        projectId: string;
        body: Record<string, unknown>;
      }
    >({
      query: ({ workspaceId, projectId, body }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<ProjectDetailDto>) => res.data,
      invalidatesTags: ['Project', 'Report', 'AuditLog'],
    }),
    archiveProject: builder.mutation<
      { archived: boolean },
      { workspaceId: string; projectId: string }
    >({
      query: ({ workspaceId, projectId }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}/archive`,
        method: 'POST',
      }),
      invalidatesTags: ['Project', 'Report', 'AuditLog'],
    }),
    deleteProject: builder.mutation<
      { deleted: boolean },
      { workspaceId: string; projectId: string }
    >({
      query: ({ workspaceId, projectId }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Project', 'Report', 'AuditLog'],
    }),
    cloneProject: builder.mutation<
      { id: string; name: string; key: string },
      {
        workspaceId: string;
        projectId: string;
        name: string;
        key: string;
        includeMembers: boolean;
      }
    >({
      query: ({ workspaceId, projectId, ...body }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}/clone`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<{ id: string; name: string; key: string }>) =>
        res.data,
      invalidatesTags: ['Project', 'AuditLog'],
    }),
    getProjectMembers: builder.query<
      ProjectMemberDto[],
      { workspaceId: string; projectId: string }
    >({
      query: ({ workspaceId, projectId }) =>
        `/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}/members`,
      transformResponse: (res: ApiSuccessResponse<ProjectMemberDto[]>) => res.data,
      providesTags: ['Project', 'User'],
    }),
    addProjectMember: builder.mutation<
      unknown,
      { workspaceId: string; projectId: string; userId: string; roleKey: string }
    >({
      query: ({ workspaceId, projectId, ...body }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}/members`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Project', 'AuditLog'],
    }),
    updateProjectMember: builder.mutation<
      unknown,
      {
        workspaceId: string;
        projectId: string;
        memberId: string;
        body: {
          roleKey?: string;
          customRoleId?: string | null;
          permissionOverrides?: { allow: Permission[]; deny: Permission[] };
        };
      }
    >({
      query: ({ workspaceId, projectId, memberId, body }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}/members/${memberId}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Project', 'AuditLog'],
    }),
    removeProjectMember: builder.mutation<
      unknown,
      { workspaceId: string; projectId: string; memberId: string }
    >({
      query: ({ workspaceId, projectId, memberId }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}/members/${memberId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Project', 'AuditLog'],
    }),
    getProjectActivity: builder.query<
      {
        items: Array<{
          id: string;
          action: string;
          entityType: string;
          entityId: string;
          createdAt: string;
          actor: { id: string; name: string; email: string } | null;
        }>;
        meta?: PaginationMeta;
      },
      { workspaceId: string; projectId: string; page?: number }
    >({
      query: ({ workspaceId, projectId, page = 1 }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}/activity`,
        params: { page, limit: 20 },
      }),
      transformResponse: (
        res: ApiSuccessResponse<
          Array<{
            id: string;
            action: string;
            entityType: string;
            entityId: string;
            createdAt: string;
            actor: { id: string; name: string; email: string } | null;
          }>
        >,
      ) => ({ items: res.data, meta: res.meta }),
      providesTags: ['AuditLog'],
    }),
    getDashboard: builder.query<
      DashboardDto,
      {
        workspaceId: string;
        range: '7d' | '14d' | '30d' | '90d' | 'custom';
        from?: string;
        to?: string;
        projectId?: string;
      }
    >({
      query: ({ workspaceId, range, from, to, projectId }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/dashboard`,
        params: {
          range,
          ...(from ? { from } : {}),
          ...(to ? { to } : {}),
          ...(projectId ? { projectId } : {}),
        },
      }),
      transformResponse: (res: ApiSuccessResponse<DashboardDto>) => res.data,
      providesTags: ['Project', 'Issue', 'Sprint', 'Report', 'AuditLog'],
    }),
    updateDashboardPreferences: builder.mutation<
      { widgets: DashboardWidgetId[]; defaultDateRange: DashboardDateRange },
      { workspaceId: string; widgets: DashboardWidgetId[]; defaultDateRange: DashboardDateRange }
    >({
      query: ({ workspaceId, ...body }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/dashboard/preferences`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (
        res: ApiSuccessResponse<{
          widgets: DashboardWidgetId[];
          defaultDateRange: DashboardDateRange;
        }>,
      ) => res.data,
      async onQueryStarted(arg, { dispatch, getState, queryFulfilled }) {
        const patches: Array<{ undo: () => void }> = [];
        try {
          const cachedArgs = projectApi.util.selectCachedArgsForQuery(getState(), 'getDashboard');
          for (const qArgs of cachedArgs) {
            if (qArgs.workspaceId !== arg.workspaceId) continue;
            patches.push(
              dispatch(
                projectApi.util.updateQueryData('getDashboard', qArgs, (draft) => {
                  draft.preferences.widgets = arg.widgets;
                  draft.preferences.defaultDateRange = arg.defaultDateRange;
                }),
              ),
            );
          }
          await queryFulfilled;
        } catch {
          for (const p of patches) p.undo();
        }
      },
      invalidatesTags: ['Report'],
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetProjectsQuery,
  useCreateProjectMutation,
  useGetProjectDetailsQuery,
  useUpdateProjectMutation,
  useArchiveProjectMutation,
  useDeleteProjectMutation,
  useCloneProjectMutation,
  useGetProjectMembersQuery,
  useAddProjectMemberMutation,
  useUpdateProjectMemberMutation,
  useRemoveProjectMemberMutation,
  useGetProjectActivityQuery,
  useGetDashboardQuery,
  useUpdateDashboardPreferencesMutation,
} = projectApi;
