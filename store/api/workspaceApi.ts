import type { ApiSuccessResponse, PaginationMeta } from '@/lib/api/response';
import type { Permission } from '@/lib/config/permissions';
import type { UserAvailability } from '@/models/User';
import { baseApi } from '@/store/api/baseApi';

export interface OrganizationMemberDto {
  id: string;
  userId: string;
  roleKey: string;
  isOwner: boolean;
  joinedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    avatarUrl?: string;
    status: string;
  } | null;
}

export interface OrganizationSummaryDto {
  id: string;
  name: string;
  slug: string;
  description?: string;
  plan: 'free' | 'pro' | 'enterprise';
  settings: {
    allowGoogleAuth: boolean;
    requireEmailVerification: boolean;
    defaultWorkspaceRole: string;
  };
  roleKey: string;
  createdAt: string;
}

export interface WorkspaceSummaryDto {
  id: string;
  name: string;
  slug: string;
  description?: string;
  settings: {
    defaultRoleKey: string;
    timezone: string;
    visibility: 'private' | 'organization';
  };
  roleKey: string;
  organization: {
    id: string;
    name: string;
    slug: string;
  };
  createdAt: string;
}

export interface WorkspaceContextDto {
  workspace: {
    id: string;
    name: string;
    slug: string;
    description?: string;
    settings: {
      defaultRoleKey: string;
      timezone: string;
      visibility: 'private' | 'organization';
    };
  };
  organization: {
    id: string;
    name: string;
    slug: string;
  };
  roleKey: string;
  rank: number;
  permissions: Permission[];
}

export interface WorkspaceMemberDto {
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
    availability: UserAvailability;
    status: string;
    lastActiveAt: string | null;
  } | null;
}

export interface RoleDto {
  id: string;
  key: string;
  name: string;
  description?: string;
  permissions: Permission[];
  rank: number;
  isSystem: boolean;
}

export interface TeamDto {
  id: string;
  name: string;
  slug: string;
  description?: string;
  lead: { id?: string; _id?: string; name: string; email: string; avatarUrl?: string } | null;
  memberIds: string[];
  members: Array<{ id: string; name: string; email: string; avatarUrl?: string }>;
  createdAt: string;
}

export interface InvitationDto {
  id: string;
  email: string;
  roleKey: string;
  status: 'pending' | 'accepted' | 'rejected' | 'revoked' | 'expired';
  expiresAt: string;
  createdAt: string;
  invitedBy: { name: string; email: string } | null;
}

export interface AuditLogDto {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  previousValue?: unknown;
  newValue?: unknown;
  createdAt: string;
  actor: { id: string; name: string; email: string; avatarUrl?: string } | null;
}

export interface PublicInvitationDto {
  id: string;
  email: string;
  roleKey: string;
  status: string;
  expiresAt: string;
  organization: { id: string; name: string; slug: string } | null;
  workspace: { id: string; name: string; slug: string } | null;
  invitedBy: { name: string; email: string } | null;
}

export const workspaceApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getOrganizations: builder.query<OrganizationSummaryDto[], void>({
      query: () => '/organizations',
      transformResponse: (res: ApiSuccessResponse<OrganizationSummaryDto[]>) => res.data,
      providesTags: ['Organization'],
    }),
    createOrganization: builder.mutation<
      {
        organization: { id: string; name: string; slug: string };
        defaultWorkspace: { id: string; name: string; slug: string };
      },
      { name: string; slug?: string; description?: string }
    >({
      query: (body) => ({
        url: '/organizations',
        method: 'POST',
        body,
      }),
      transformResponse: (
        res: ApiSuccessResponse<{
          organization: { id: string; name: string; slug: string };
          defaultWorkspace: { id: string; name: string; slug: string };
        }>,
      ) => res.data,
      invalidatesTags: ['Organization', 'Workspace'],
    }),
    updateOrganization: builder.mutation<
      OrganizationSummaryDto,
      { orgId: string; body: { name?: string; description?: string; settings?: Record<string, unknown> } }
    >({
      query: ({ orgId, body }) => ({
        url: `/organizations/${orgId}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<OrganizationSummaryDto>) => res.data,
      invalidatesTags: ['Organization', 'Workspace', 'AuditLog'],
    }),
    getOrganizationMembers: builder.query<OrganizationMemberDto[], string>({
      query: (orgId) => `/organizations/${orgId}/members`,
      transformResponse: (res: ApiSuccessResponse<OrganizationMemberDto[]>) => res.data,
      providesTags: ['Organization', 'User'],
    }),
    updateOrganizationMemberRole: builder.mutation<
      { id: string; roleKey: string },
      { orgId: string; memberId: string; roleKey: string }
    >({
      query: ({ orgId, memberId, roleKey }) => ({
        url: `/organizations/${orgId}/members/${memberId}`,
        method: 'PATCH',
        body: { roleKey },
      }),
      invalidatesTags: ['Organization', 'Workspace', 'User', 'AuditLog'],
    }),
    getWorkspaces: builder.query<WorkspaceSummaryDto[], void>({
      query: () => '/workspaces',
      transformResponse: (res: ApiSuccessResponse<WorkspaceSummaryDto[]>) => res.data,
      providesTags: ['Workspace'],
    }),
    createWorkspace: builder.mutation<
      { id: string; name: string; slug: string },
      { organizationId: string; name: string; slug?: string; description?: string }
    >({
      query: (body) => ({
        url: '/workspaces',
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<{ id: string; name: string; slug: string }>) =>
        res.data,
      invalidatesTags: ['Workspace', 'AuditLog'],
    }),
    getWorkspaceContext: builder.query<WorkspaceContextDto, string>({
      query: (workspaceId) => `/workspaces/${encodeURIComponent(workspaceId)}`,
      transformResponse: (res: ApiSuccessResponse<WorkspaceContextDto>) => res.data,
      providesTags: ['Workspace'],
    }),
    updateWorkspace: builder.mutation<
      WorkspaceContextDto,
      {
        workspaceId: string;
        body: { name?: string; description?: string; settings?: Record<string, unknown> };
      }
    >({
      query: ({ workspaceId, body }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<WorkspaceContextDto>) => res.data,
      invalidatesTags: ['Workspace', 'AuditLog'],
    }),
    switchWorkspace: builder.mutation<WorkspaceContextDto, string>({
      query: (workspaceId) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/switch`,
        method: 'POST',
      }),
      transformResponse: (res: ApiSuccessResponse<WorkspaceContextDto>) => res.data,
      invalidatesTags: ['User', 'Workspace'],
    }),
    getWorkspaceMembers: builder.query<
      { items: WorkspaceMemberDto[]; meta?: PaginationMeta },
      { workspaceId: string; page?: number; limit?: number; search?: string }
    >({
      query: ({ workspaceId, page = 1, limit = 25, search }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/members`,
        params: { page, limit, ...(search ? { search } : {}) },
      }),
      transformResponse: (res: ApiSuccessResponse<WorkspaceMemberDto[]>) => ({
        items: res.data,
        meta: res.meta,
      }),
      providesTags: ['User', 'Workspace'],
    }),
    updateWorkspaceMember: builder.mutation<
      unknown,
      {
        workspaceId: string;
        memberId: string;
        body: {
          roleKey?: string;
          customRoleId?: string | null;
          permissionOverrides?: { allow: Permission[]; deny: Permission[] };
        };
      }
    >({
      query: ({ workspaceId, memberId, body }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/members/${memberId}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['User', 'Workspace', 'AuditLog'],
    }),
    removeWorkspaceMember: builder.mutation<
      { removed: boolean },
      { workspaceId: string; memberId: string }
    >({
      query: ({ workspaceId, memberId }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/members/${memberId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['User', 'Workspace', 'Team', 'AuditLog'],
    }),
    getWorkspaceInvitations: builder.query<InvitationDto[], string>({
      query: (workspaceId) => `/workspaces/${encodeURIComponent(workspaceId)}/invitations`,
      transformResponse: (res: ApiSuccessResponse<InvitationDto[]>) => res.data,
      providesTags: ['Workspace'],
    }),
    inviteWorkspaceMember: builder.mutation<
      { invitation: InvitationDto; invitePath: string },
      { workspaceId: string; email: string; roleKey: string; customRoleId?: string | null }
    >({
      query: ({ workspaceId, ...body }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/invitations`,
        method: 'POST',
        body,
      }),
      transformResponse: (
        res: ApiSuccessResponse<{ invitation: InvitationDto; invitePath: string }>,
      ) => res.data,
      invalidatesTags: ['Workspace', 'AuditLog'],
    }),
    revokeWorkspaceInvitation: builder.mutation<
      { revoked: boolean },
      { workspaceId: string; invitationId: string }
    >({
      query: ({ workspaceId, invitationId }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/invitations/${invitationId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Workspace', 'AuditLog'],
    }),
    getInvitationDetails: builder.query<PublicInvitationDto, string>({
      query: (token) => `/invitations/${encodeURIComponent(token)}`,
      transformResponse: (res: ApiSuccessResponse<PublicInvitationDto>) => res.data,
    }),
    acceptInvitation: builder.mutation<{ accepted: boolean; workspaceSlug: string }, string>({
      query: (token) => ({
        url: `/invitations/${encodeURIComponent(token)}/accept`,
        method: 'POST',
      }),
      transformResponse: (
        res: ApiSuccessResponse<{ accepted: boolean; workspaceSlug: string }>,
      ) => res.data,
      invalidatesTags: ['Workspace', 'Organization', 'User'],
    }),
    rejectInvitation: builder.mutation<{ rejected: boolean }, string>({
      query: (token) => ({
        url: `/invitations/${encodeURIComponent(token)}/reject`,
        method: 'POST',
      }),
      transformResponse: (res: ApiSuccessResponse<{ rejected: boolean }>) => res.data,
    }),
    getWorkspaceRoles: builder.query<RoleDto[], string>({
      query: (workspaceId) => `/workspaces/${encodeURIComponent(workspaceId)}/roles`,
      transformResponse: (res: ApiSuccessResponse<RoleDto[]>) => res.data,
      providesTags: ['Workspace'],
    }),
    createWorkspaceRole: builder.mutation<
      RoleDto,
      {
        workspaceId: string;
        name: string;
        description?: string;
        permissions: Permission[];
        rank: number;
      }
    >({
      query: ({ workspaceId, ...body }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/roles`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<RoleDto>) => res.data,
      invalidatesTags: ['Workspace', 'AuditLog'],
    }),
    updateWorkspaceRole: builder.mutation<
      RoleDto,
      {
        workspaceId: string;
        roleId: string;
        body: { name?: string; description?: string; permissions?: Permission[]; rank?: number };
      }
    >({
      query: ({ workspaceId, roleId, body }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/roles/${roleId}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<RoleDto>) => res.data,
      invalidatesTags: ['Workspace', 'AuditLog'],
    }),
    deleteWorkspaceRole: builder.mutation<
      { deleted: boolean },
      { workspaceId: string; roleId: string }
    >({
      query: ({ workspaceId, roleId }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/roles/${roleId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Workspace', 'AuditLog'],
    }),
    getWorkspaceTeams: builder.query<TeamDto[], string>({
      query: (workspaceId) => `/workspaces/${encodeURIComponent(workspaceId)}/teams`,
      transformResponse: (res: ApiSuccessResponse<TeamDto[]>) => res.data,
      providesTags: ['Team'],
    }),
    createTeam: builder.mutation<
      TeamDto,
      {
        workspaceId: string;
        name: string;
        description?: string;
        leadId?: string | null;
        memberIds: string[];
      }
    >({
      query: ({ workspaceId, ...body }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/teams`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<TeamDto>) => res.data,
      invalidatesTags: ['Team', 'AuditLog'],
    }),
    updateTeam: builder.mutation<
      TeamDto,
      {
        workspaceId: string;
        teamId: string;
        body: { name?: string; description?: string; leadId?: string | null; memberIds?: string[] };
      }
    >({
      query: ({ workspaceId, teamId, body }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/teams/${teamId}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<TeamDto>) => res.data,
      invalidatesTags: ['Team', 'AuditLog'],
    }),
    deleteTeam: builder.mutation<{ deleted: boolean }, { workspaceId: string; teamId: string }>({
      query: ({ workspaceId, teamId }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/teams/${teamId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Team', 'AuditLog'],
    }),
    getWorkspaceActivity: builder.query<
      { items: AuditLogDto[]; meta?: PaginationMeta },
      { workspaceId: string; page?: number; limit?: number; search?: string }
    >({
      query: ({ workspaceId, page = 1, limit = 25, search }) => ({
        url: `/workspaces/${encodeURIComponent(workspaceId)}/activity`,
        params: { page, limit, ...(search ? { search } : {}) },
      }),
      transformResponse: (res: ApiSuccessResponse<AuditLogDto[]>) => ({
        items: res.data,
        meta: res.meta,
      }),
      providesTags: ['AuditLog'],
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetOrganizationsQuery,
  useCreateOrganizationMutation,
  useUpdateOrganizationMutation,
  useGetOrganizationMembersQuery,
  useUpdateOrganizationMemberRoleMutation,
  useGetWorkspacesQuery,
  useCreateWorkspaceMutation,
  useGetWorkspaceContextQuery,
  useUpdateWorkspaceMutation,
  useSwitchWorkspaceMutation,
  useGetWorkspaceMembersQuery,
  useUpdateWorkspaceMemberMutation,
  useRemoveWorkspaceMemberMutation,
  useGetWorkspaceInvitationsQuery,
  useInviteWorkspaceMemberMutation,
  useRevokeWorkspaceInvitationMutation,
  useGetInvitationDetailsQuery,
  useAcceptInvitationMutation,
  useRejectInvitationMutation,
  useGetWorkspaceRolesQuery,
  useCreateWorkspaceRoleMutation,
  useUpdateWorkspaceRoleMutation,
  useDeleteWorkspaceRoleMutation,
  useGetWorkspaceTeamsQuery,
  useCreateTeamMutation,
  useUpdateTeamMutation,
  useDeleteTeamMutation,
  useGetWorkspaceActivityQuery,
} = workspaceApi;
