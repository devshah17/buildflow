import type { ApiSuccessResponse, PaginationMeta } from '@/lib/api/response';
import type {
  IssueLinkType,
  IssuePriority,
  IssueType,
  StatusCategory,
} from '@/lib/config/constants';
import { buildQueryString, extractApiData } from '@/store/api/apiUtils';
import { baseApi } from '@/store/api/baseApi';

export interface IssueUserDto {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
}

export interface IssueLabelDto {
  id: string;
  name: string;
  color: string;
  description: string;
  isGlobal?: boolean;
}

export interface IssueComponentDto {
  id: string;
  name: string;
  description: string;
  lead?: IssueUserDto | null;
}

export interface IssueSummaryDto {
  id: string;
  projectId: string;
  issueNumber: number;
  key: string;
  type: IssueType;
  title: string;
  statusId: string;
  statusName: string;
  statusCategory: StatusCategory;
  priority: IssuePriority;
  assignee: IssueUserDto | null;
  reporter: IssueUserDto | null;
  epicId: string | null;
  parentId: string | null;
  sprintId: string | null;
  labelIds: string[];
  componentIds: string[];
  watcherCount: number;
  isWatching: boolean;
  storyPoints: number | null;
  startDate: string | null;
  dueDate: string | null;
  estimatedMinutes: number | null;
  loggedMinutes: number;
  resolvedAt: string | null;
  epicColor: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IssueSubtaskDto {
  id: string;
  key: string;
  type: IssueType;
  title: string;
  statusId: string;
  statusName: string;
  statusCategory: StatusCategory;
  priority: IssuePriority;
  assignee: IssueUserDto | null;
}

export interface IssueDetailDto extends IssueSummaryDto {
  description: string;
  acceptanceCriteria: string;
  resolution: string | null;
  watchers: IssueUserDto[];
  labels: IssueLabelDto[];
  components: IssueComponentDto[];
  parentIssue: {
    id: string;
    key: string;
    title: string;
    type: IssueType;
    statusName: string;
    statusCategory: StatusCategory;
  } | null;
  epicIssue: {
    id: string;
    key: string;
    title: string;
    epicColor: string;
    statusName: string;
  } | null;
  subtasks: IssueSubtaskDto[];
  workflowStatuses: Array<{
    id: string;
    name: string;
    category: StatusCategory;
    color: string;
    order: number;
  }>;
}

export interface IssueCommentDto {
  id: string;
  issueId: string;
  parentCommentId: string | null;
  body: string;
  author: IssueUserDto | null;
  mentions: IssueUserDto[];
  reactions: Array<{
    emoji: string;
    count: number;
    reactedByMe: boolean;
  }>;
  editedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IssueLinkDto {
  id: string;
  linkType: IssueLinkType;
  direction: 'outbound' | 'inbound';
  relationLabel: string;
  relatedIssue: {
    id: string;
    key: string;
    title: string;
    type: IssueType;
    statusName: string;
    statusCategory: StatusCategory;
    priority: IssuePriority;
  } | null;
  createdAt: string;
}

export interface IssueActivityDto {
  id: string;
  action: string;
  field: string | null;
  fromValue: unknown;
  toValue: unknown;
  actor: IssueUserDto | null;
  createdAt: string;
}

export interface ListIssuesParams {
  workspaceId: string;
  projectId: string;
  page?: number;
  limit?: number;
  search?: string;
  type?: IssueType | '';
  statusId?: string;
  statusCategory?: StatusCategory | '';
  priority?: IssuePriority | '';
  assigneeId?: string;
  epicId?: string;
  labelId?: string;
  componentId?: string;
}

export interface CreateIssuePayload {
  workspaceId: string;
  projectId: string;
  type?: IssueType;
  title: string;
  description?: string;
  acceptanceCriteria?: string;
  statusId?: string;
  priority?: IssuePriority;
  assigneeId?: string | null;
  sprintId?: string | null;
  epicId?: string | null;
  parentId?: string | null;
  labelIds?: string[];
  componentIds?: string[];
  storyPoints?: number | null;
  startDate?: string | null;
  dueDate?: string | null;
  estimatedMinutes?: number | null;
  epicColor?: string;
}

export interface UpdateIssuePayload {
  workspaceId: string;
  projectId: string;
  issueId: string;
  type?: IssueType;
  title?: string;
  description?: string;
  acceptanceCriteria?: string;
  statusId?: string;
  priority?: IssuePriority;
  assigneeId?: string | null;
  sprintId?: string | null;
  epicId?: string | null;
  parentId?: string | null;
  labelIds?: string[];
  componentIds?: string[];
  watcherIds?: string[];
  storyPoints?: number | null;
  startDate?: string | null;
  dueDate?: string | null;
  estimatedMinutes?: number | null;
  resolution?: string | null;
}

export const issueApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listIssues: builder.query<{ items: IssueSummaryDto[]; meta?: PaginationMeta }, ListIssuesParams>({
      query: ({ workspaceId, projectId, ...params }) =>
        `/workspaces/${workspaceId}/projects/${projectId}/issues${buildQueryString(params)}`,
      transformResponse: (res: ApiSuccessResponse<IssueSummaryDto[]>) => ({
        items: res.data,
        meta: res.meta,
      }),
      providesTags: (result) => [
        { type: 'Issue', id: 'LIST' },
        ...(result?.items ?? []).map((item) => ({ type: 'Issue' as const, id: item.id })),
      ],
    }),
    getIssueDetails: builder.query<
      IssueDetailDto,
      { workspaceId: string; projectId: string; issueId: string }
    >({
      query: ({ workspaceId, projectId, issueId }) =>
        `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}`,
      transformResponse: extractApiData<IssueDetailDto>,
      providesTags: (result, _err, arg) => [
        { type: 'Issue', id: arg.issueId },
        ...(result ? [{ type: 'Issue' as const, id: result.id }] : []),
      ],
    }),
    createIssue: builder.mutation<IssueSummaryDto, CreateIssuePayload>({
      query: ({ workspaceId, projectId, ...body }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/issues`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<IssueSummaryDto>) => res.data,
      invalidatesTags: [{ type: 'Issue', id: 'LIST' }, 'Project'],
    }),
    updateIssue: builder.mutation<IssueDetailDto, UpdateIssuePayload>({
      query: ({ workspaceId, projectId, issueId, ...body }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<IssueDetailDto>) => res.data,
      async onQueryStarted(arg, { dispatch, getState, queryFulfilled }) {
        const patches: Array<{ undo: () => void }> = [];
        try {
          const detailArgs = issueApi.util.selectCachedArgsForQuery(getState(), 'getIssueDetails');
          for (const qArgs of detailArgs) {
            if (qArgs.projectId !== arg.projectId) continue;
            patches.push(
              dispatch(
                issueApi.util.updateQueryData('getIssueDetails', qArgs, (draft) => {
                  if (draft.id !== arg.issueId && draft.key !== arg.issueId) return;
                  if (arg.title !== undefined) draft.title = arg.title;
                  if (arg.description !== undefined) draft.description = arg.description;
                  if (arg.acceptanceCriteria !== undefined) {
                    draft.acceptanceCriteria = arg.acceptanceCriteria;
                  }
                  if (arg.priority !== undefined) draft.priority = arg.priority;
                  if (arg.type !== undefined) draft.type = arg.type;
                  if (arg.storyPoints !== undefined) draft.storyPoints = arg.storyPoints;
                  if (arg.dueDate !== undefined) draft.dueDate = arg.dueDate;
                  if (arg.labelIds !== undefined) draft.labelIds = arg.labelIds;
                  if (arg.componentIds !== undefined) draft.componentIds = arg.componentIds;
                  if (arg.statusId !== undefined) {
                    const st = draft.workflowStatuses.find((s) => s.id === arg.statusId);
                    draft.statusId = arg.statusId;
                    if (st) {
                      draft.statusName = st.name;
                      draft.statusCategory = st.category;
                    }
                  }
                }),
              ),
            );
          }

          const listArgs = issueApi.util.selectCachedArgsForQuery(getState(), 'listIssues');
          for (const qArgs of listArgs) {
            if (qArgs.projectId !== arg.projectId) continue;
            patches.push(
              dispatch(
                issueApi.util.updateQueryData('listIssues', qArgs, (draft) => {
                  const found = draft.items.find(
                    (i) => i.id === arg.issueId || i.key === arg.issueId,
                  );
                  if (!found) return;
                  if (arg.title !== undefined) found.title = arg.title;
                  if (arg.priority !== undefined) found.priority = arg.priority;
                  if (arg.type !== undefined) found.type = arg.type;
                  if (arg.storyPoints !== undefined) found.storyPoints = arg.storyPoints;
                  if (arg.dueDate !== undefined) found.dueDate = arg.dueDate;
                }),
              ),
            );
          }
          await queryFulfilled;
        } catch {
          for (const p of patches) p.undo();
        }
      },
      invalidatesTags: (_res, _err, arg) => [
        { type: 'Issue', id: 'LIST' },
        { type: 'Issue', id: arg.issueId },
        'Project',
        'AuditLog',
      ],
    }),
    deleteIssue: builder.mutation<
      { deleted: boolean; key: string },
      { workspaceId: string; projectId: string; issueId: string }
    >({
      query: ({ workspaceId, projectId, issueId }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}`,
        method: 'DELETE',
      }),
      transformResponse: (res: ApiSuccessResponse<{ deleted: boolean; key: string }>) => res.data,
      invalidatesTags: [{ type: 'Issue', id: 'LIST' }, 'Project'],
    }),
    cloneIssue: builder.mutation<
      IssueDetailDto,
      {
        workspaceId: string;
        projectId: string;
        issueId: string;
        title?: string;
        includeSubtasks?: boolean;
        includeLinks?: boolean;
      }
    >({
      query: ({ workspaceId, projectId, issueId, ...body }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/clone`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<IssueDetailDto>) => res.data,
      invalidatesTags: [{ type: 'Issue', id: 'LIST' }, 'Project'],
    }),
    moveIssue: builder.mutation<
      { id: string; previousKey: string; key: string; targetProjectKey: string; targetProjectId: string },
      {
        workspaceId: string;
        projectId: string;
        issueId: string;
        targetProjectId: string;
        targetStatusId?: string;
      }
    >({
      query: ({ workspaceId, projectId, issueId, ...body }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/move`,
        method: 'POST',
        body,
      }),
      transformResponse: (
        res: ApiSuccessResponse<{
          id: string;
          previousKey: string;
          key: string;
          targetProjectKey: string;
          targetProjectId: string;
        }>,
      ) => res.data,
      invalidatesTags: [{ type: 'Issue', id: 'LIST' }, 'Project'],
    }),
    toggleWatchIssue: builder.mutation<
      { isWatching: boolean; watcherCount: number; watchers: IssueUserDto[] },
      { workspaceId: string; projectId: string; issueId: string }
    >({
      query: ({ workspaceId, projectId, issueId }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/watch`,
        method: 'POST',
      }),
      transformResponse: (
        res: ApiSuccessResponse<{ isWatching: boolean; watcherCount: number; watchers: IssueUserDto[] }>,
      ) => res.data,
      async onQueryStarted(arg, { dispatch, getState, queryFulfilled }) {
        const patches: Array<{ undo: () => void }> = [];
        try {
          const detailArgs = issueApi.util.selectCachedArgsForQuery(getState(), 'getIssueDetails');
          for (const qArgs of detailArgs) {
            if (qArgs.projectId !== arg.projectId) continue;
            patches.push(
              dispatch(
                issueApi.util.updateQueryData('getIssueDetails', qArgs, (draft) => {
                  if (draft.id !== arg.issueId && draft.key !== arg.issueId) return;
                  draft.isWatching = !draft.isWatching;
                  draft.watcherCount = Math.max(0, draft.watcherCount + (draft.isWatching ? 1 : -1));
                }),
              ),
            );
          }
          await queryFulfilled;
        } catch {
          for (const p of patches) p.undo();
        }
      },
      invalidatesTags: (_res, _err, arg) => [
        { type: 'Issue', id: arg.issueId },
        { type: 'Issue', id: 'LIST' },
      ],
    }),
    listIssueActivity: builder.query<
      { items: IssueActivityDto[]; meta?: PaginationMeta },
      { workspaceId: string; projectId: string; issueId: string; page?: number; limit?: number }
    >({
      query: ({ workspaceId, projectId, issueId, page = 1, limit = 40 }) =>
        `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/activity?page=${page}&limit=${limit}`,
      transformResponse: (res: ApiSuccessResponse<IssueActivityDto[]>) => ({
        items: res.data,
        meta: res.meta,
      }),
      providesTags: (_res, _err, arg) => [{ type: 'Issue', id: arg.issueId }],
    }),
    listIssueComments: builder.query<
      IssueCommentDto[],
      { workspaceId: string; projectId: string; issueId: string }
    >({
      query: ({ workspaceId, projectId, issueId }) =>
        `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/comments`,
      transformResponse: (res: ApiSuccessResponse<IssueCommentDto[]>) => res.data,
      providesTags: (_res, _err, arg) => [{ type: 'Comment', id: arg.issueId }],
    }),
    createIssueComment: builder.mutation<
      IssueCommentDto,
      {
        workspaceId: string;
        projectId: string;
        issueId: string;
        body: string;
        parentCommentId?: string | null;
        mentionIds?: string[];
      }
    >({
      query: ({ workspaceId, projectId, issueId, ...body }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/comments`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<IssueCommentDto>) => res.data,
      invalidatesTags: (_res, _err, arg) => [
        { type: 'Comment', id: arg.issueId },
        { type: 'Issue', id: arg.issueId },
      ],
    }),
    updateIssueComment: builder.mutation<
      IssueCommentDto,
      {
        workspaceId: string;
        projectId: string;
        issueId: string;
        commentId: string;
        body: string;
        mentionIds?: string[];
      }
    >({
      query: ({ workspaceId, projectId, issueId, commentId, ...body }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/comments/${commentId}`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<IssueCommentDto>) => res.data,
      invalidatesTags: (_res, _err, arg) => [{ type: 'Comment', id: arg.issueId }],
    }),
    deleteIssueComment: builder.mutation<
      { deleted: boolean },
      { workspaceId: string; projectId: string; issueId: string; commentId: string }
    >({
      query: ({ workspaceId, projectId, issueId, commentId }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/comments/${commentId}`,
        method: 'DELETE',
      }),
      transformResponse: (res: ApiSuccessResponse<{ deleted: boolean }>) => res.data,
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          issueApi.util.updateQueryData(
            'listIssueComments',
            { workspaceId: arg.workspaceId, projectId: arg.projectId, issueId: arg.issueId },
            (draft) => draft.filter((c) => c.id !== arg.commentId && c.parentCommentId !== arg.commentId),
          ),
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: (_res, _err, arg) => [
        { type: 'Comment', id: arg.issueId },
        { type: 'Issue', id: arg.issueId },
      ],
    }),
    toggleCommentReaction: builder.mutation<
      IssueCommentDto,
      { workspaceId: string; projectId: string; issueId: string; commentId: string; emoji: string }
    >({
      query: ({ workspaceId, projectId, issueId, commentId, emoji }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/comments/${commentId}/reactions`,
        method: 'POST',
        body: { emoji },
      }),
      transformResponse: (res: ApiSuccessResponse<IssueCommentDto>) => res.data,
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          issueApi.util.updateQueryData(
            'listIssueComments',
            { workspaceId: arg.workspaceId, projectId: arg.projectId, issueId: arg.issueId },
            (draft) => {
              const comment = draft.find((c) => c.id === arg.commentId);
              if (!comment) return;
              const existing = comment.reactions.find((r) => r.emoji === arg.emoji);
              if (!existing) {
                comment.reactions.push({ emoji: arg.emoji, count: 1, reactedByMe: true });
              } else if (existing.reactedByMe) {
                existing.reactedByMe = false;
                existing.count = Math.max(0, existing.count - 1);
                if (existing.count === 0) {
                  comment.reactions = comment.reactions.filter((r) => r.emoji !== arg.emoji);
                }
              } else {
                existing.reactedByMe = true;
                existing.count += 1;
              }
            },
          ),
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: (_res, _err, arg) => [{ type: 'Comment', id: arg.issueId }],
    }),
    listIssueLinks: builder.query<
      IssueLinkDto[],
      { workspaceId: string; projectId: string; issueId: string }
    >({
      query: ({ workspaceId, projectId, issueId }) =>
        `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/links`,
      transformResponse: (res: ApiSuccessResponse<IssueLinkDto[]>) => res.data,
      providesTags: (_res, _err, arg) => [{ type: 'Issue', id: arg.issueId }],
    }),
    createIssueLink: builder.mutation<
      IssueLinkDto,
      {
        workspaceId: string;
        projectId: string;
        issueId: string;
        targetIssueIdOrKey: string;
        linkType: IssueLinkType;
      }
    >({
      query: ({ workspaceId, projectId, issueId, ...body }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/links`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<IssueLinkDto>) => res.data,
      invalidatesTags: (_res, _err, arg) => [{ type: 'Issue', id: arg.issueId }],
    }),
    deleteIssueLink: builder.mutation<
      { deleted: boolean },
      { workspaceId: string; projectId: string; issueId: string; linkId: string }
    >({
      query: ({ workspaceId, projectId, issueId, linkId }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/links/${linkId}`,
        method: 'DELETE',
      }),
      transformResponse: (res: ApiSuccessResponse<{ deleted: boolean }>) => res.data,
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          issueApi.util.updateQueryData(
            'listIssueLinks',
            { workspaceId: arg.workspaceId, projectId: arg.projectId, issueId: arg.issueId },
            (draft) => draft.filter((l) => l.id !== arg.linkId),
          ),
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: (_res, _err, arg) => [{ type: 'Issue', id: arg.issueId }],
    }),
    listProjectLabels: builder.query<IssueLabelDto[], { workspaceId: string; projectId: string }>({
      query: ({ workspaceId, projectId }) =>
        `/workspaces/${workspaceId}/projects/${projectId}/labels`,
      transformResponse: (res: ApiSuccessResponse<IssueLabelDto[]>) => res.data,
      providesTags: ['Project'],
    }),
    createProjectLabel: builder.mutation<
      IssueLabelDto,
      { workspaceId: string; projectId: string; name: string; color?: string; description?: string }
    >({
      query: ({ workspaceId, projectId, ...body }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/labels`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<IssueLabelDto>) => res.data,
      invalidatesTags: ['Project', { type: 'Issue', id: 'LIST' }],
    }),
    deleteProjectLabel: builder.mutation<
      { deleted: boolean; id: string },
      { workspaceId: string; projectId: string; labelId: string }
    >({
      query: ({ workspaceId, projectId, labelId }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/labels/${labelId}`,
        method: 'DELETE',
      }),
      transformResponse: (res: ApiSuccessResponse<{ deleted: boolean; id: string }>) => res.data,
      invalidatesTags: ['Project', { type: 'Issue', id: 'LIST' }],
    }),
    listProjectComponents: builder.query<
      IssueComponentDto[],
      { workspaceId: string; projectId: string }
    >({
      query: ({ workspaceId, projectId }) =>
        `/workspaces/${workspaceId}/projects/${projectId}/components`,
      transformResponse: (res: ApiSuccessResponse<IssueComponentDto[]>) => res.data,
      providesTags: ['Project'],
    }),
    createProjectComponent: builder.mutation<
      IssueComponentDto,
      { workspaceId: string; projectId: string; name: string; description?: string; leadId?: string | null }
    >({
      query: ({ workspaceId, projectId, ...body }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/components`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<IssueComponentDto>) => res.data,
      invalidatesTags: ['Project', { type: 'Issue', id: 'LIST' }],
    }),
    deleteProjectComponent: builder.mutation<
      { deleted: boolean; id: string },
      { workspaceId: string; projectId: string; componentId: string }
    >({
      query: ({ workspaceId, projectId, componentId }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/components/${componentId}`,
        method: 'DELETE',
      }),
      transformResponse: (res: ApiSuccessResponse<{ deleted: boolean; id: string }>) => res.data,
      invalidatesTags: ['Project', { type: 'Issue', id: 'LIST' }],
    }),
  }),
  overrideExisting: true,
});

export const {
  useListIssuesQuery,
  useGetIssueDetailsQuery,
  useCreateIssueMutation,
  useUpdateIssueMutation,
  useDeleteIssueMutation,
  useCloneIssueMutation,
  useMoveIssueMutation,
  useToggleWatchIssueMutation,
  useListIssueActivityQuery,
  useListIssueCommentsQuery,
  useCreateIssueCommentMutation,
  useUpdateIssueCommentMutation,
  useDeleteIssueCommentMutation,
  useToggleCommentReactionMutation,
  useListIssueLinksQuery,
  useCreateIssueLinkMutation,
  useDeleteIssueLinkMutation,
  useListProjectLabelsQuery,
  useCreateProjectLabelMutation,
  useDeleteProjectLabelMutation,
  useListProjectComponentsQuery,
  useCreateProjectComponentMutation,
  useDeleteProjectComponentMutation,
} = issueApi;
