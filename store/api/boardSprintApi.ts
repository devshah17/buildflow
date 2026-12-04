import type { ApiSuccessResponse } from '@/lib/api/response';
import type { IssuePriority, IssueType, StatusCategory } from '@/lib/config/constants';
import type { BoardGroupBy, BoardType } from '@/models/Board';
import type { SprintStatus } from '@/models/Sprint';
import { buildQueryString, extractApiData } from '@/store/api/apiUtils';
import { baseApi } from '@/store/api/baseApi';

export interface BoardColumnDto {
  id: string;
  name: string;
  statusIds: string[];
  wipLimit: number | null;
  order: number;
  issueCount: number;
  wipExceeded: boolean;
}

export interface BoardIssueUserDto {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
}

export interface BoardIssueDto {
  id: string;
  key: string;
  issueNumber: number;
  type: IssueType;
  title: string;
  statusId: string;
  statusName: string;
  statusCategory: StatusCategory;
  priority: IssuePriority;
  rank: number;
  storyPoints: number | null;
  dueDate: string | null;
  sprintId: string | null;
  parentId: string | null;
  epicId: string | null;
  epicKey: string | null;
  epicTitle: string | null;
  epicColor: string | null;
  labelIds: string[];
  assignee: BoardIssueUserDto | null;
}

export interface BoardWorkspaceDto {
  board: {
    id: string;
    name: string;
    type: BoardType;
    columns: BoardColumnDto[];
    preferences: {
      groupBy: BoardGroupBy;
      showSubtasks: boolean;
      showStoryPoints: boolean;
    };
  };
  boards: Array<{ id: string; name: string; type: BoardType }>;
  workflowStatuses: Array<{
    id: string;
    name: string;
    category: StatusCategory;
    color: string;
    order: number;
  }>;
  activeSprint: {
    id: string;
    name: string;
    goal: string;
    status: SprintStatus;
    startDate: string | null;
    endDate: string | null;
    capacityPoints: number | null;
  } | null;
  selectedSprintId: string | null;
  sprints: Array<{ id: string; name: string; status: SprintStatus }>;
  epics: Array<{ id: string; key: string; title: string; epicColor: string }>;
  labels: Array<{ id: string; name: string; color: string }>;
  issues: BoardIssueDto[];
}

export interface BacklogSprintDto {
  id: string;
  name: string;
  goal: string;
  status: SprintStatus;
  startDate: string | null;
  endDate: string | null;
  capacityPoints: number | null;
  totalPoints: number;
  completedPoints: number;
  issues: Array<{
    id: string;
    key: string;
    issueNumber: number;
    type: IssueType;
    title: string;
    statusId: string;
    statusName: string;
    statusCategory: StatusCategory;
    priority: IssuePriority;
    rank: number;
    storyPoints: number | null;
    dueDate: string | null;
    sprintId: string | null;
    epicId: string | null;
    epicKey: string | null;
    epicTitle: string | null;
    epicColor: string | null;
    assignee: BoardIssueUserDto | null;
  }>;
}

export interface ProjectBacklogDto {
  sprints: BacklogSprintDto[];
  backlogIssues: BacklogSprintDto['issues'];
  epics: Array<{
    id: string;
    key: string;
    title: string;
    statusName: string;
    statusCategory: StatusCategory;
    epicColor: string;
  }>;
  completedSprintsCount: number;
  workflowStatuses: Array<{
    id: string;
    name: string;
    category: StatusCategory;
    color: string;
    order: number;
  }>;
}

export const boardSprintApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getBoardView: builder.query<
      BoardWorkspaceDto,
      { workspaceId: string; projectId: string; boardId?: string; sprintId?: string }
    >({
      query: ({ workspaceId, projectId, boardId, sprintId }) =>
        `/workspaces/${workspaceId}/projects/${projectId}/boards${buildQueryString({ boardId, sprintId })}`,
      transformResponse: extractApiData<BoardWorkspaceDto>,
      providesTags: ['Board', 'Issue', 'Sprint', 'Workflow', 'Project'],
    }),
    createBoard: builder.mutation<
      { id: string; name: string; type: BoardType },
      { workspaceId: string; projectId: string; name: string; type: BoardType }
    >({
      query: ({ workspaceId, projectId, ...body }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/boards`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiSuccessResponse<{ id: string; name: string; type: BoardType }>) =>
        res.data,
      invalidatesTags: ['Board', 'Project', 'AuditLog'],
    }),
    updateBoard: builder.mutation<
      unknown,
      {
        workspaceId: string;
        projectId: string;
        boardId: string;
        name?: string;
        type?: BoardType;
        columns?: Array<{
          id: string;
          name: string;
          statusIds: string[];
          wipLimit?: number | null;
          order: number;
        }>;
        preferences?: {
          groupBy?: BoardGroupBy;
          showSubtasks?: boolean;
          showStoryPoints?: boolean;
        };
      }
    >({
      query: ({ workspaceId, projectId, boardId, ...body }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/boards/${boardId}`,
        method: 'PATCH',
        body,
      }),
      async onQueryStarted(arg, { dispatch, getState, queryFulfilled }) {
        const patches: Array<{ undo: () => void }> = [];
        try {
          const cachedArgs = boardSprintApi.util.selectCachedArgsForQuery(
            getState(),
            'getBoardView',
          );
          for (const qArgs of cachedArgs) {
            if (qArgs.projectId !== arg.projectId) continue;
            patches.push(
              dispatch(
                boardSprintApi.util.updateQueryData('getBoardView', qArgs, (draft) => {
                  if (draft.board.id !== arg.boardId) return;
                  if (arg.name !== undefined) draft.board.name = arg.name;
                  if (arg.type !== undefined) draft.board.type = arg.type;
                  if (arg.columns) {
                    draft.board.columns = arg.columns.map((c) => {
                      const count = draft.issues.filter((i) =>
                        c.statusIds.includes(i.statusId),
                      ).length;
                      return {
                        id: c.id,
                        name: c.name,
                        statusIds: c.statusIds,
                        wipLimit: c.wipLimit ?? null,
                        order: c.order,
                        issueCount: count,
                        wipExceeded:
                          typeof c.wipLimit === 'number' && c.wipLimit > 0
                            ? count > c.wipLimit
                            : false,
                      };
                    });
                  }
                  if (arg.preferences) {
                    draft.board.preferences = {
                      ...draft.board.preferences,
                      ...arg.preferences,
                    };
                  }
                }),
              ),
            );
          }
          await queryFulfilled;
        } catch {
          for (const p of patches) p.undo();
        }
      },
      invalidatesTags: ['Board', 'Project', 'AuditLog'],
    }),
    deleteBoard: builder.mutation<
      { deleted: boolean },
      { workspaceId: string; projectId: string; boardId: string }
    >({
      query: ({ workspaceId, projectId, boardId }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/boards/${boardId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Board', 'Project', 'AuditLog'],
    }),
    moveBoardIssue: builder.mutation<
      {
        id: string;
        key: string;
        statusId: string;
        statusName: string;
        statusCategory: StatusCategory;
        sprintId: string | null;
        rank: number;
      },
      {
        workspaceId: string;
        projectId: string;
        issueId: string;
        targetStatusId?: string;
        targetSprintId?: string | null;
        beforeIssueId?: string | null;
        afterIssueId?: string | null;
        targetRank?: number;
      }
    >({
      query: ({ workspaceId, projectId, issueId, ...body }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/issues/${issueId}/move-board`,
        method: 'POST',
        body,
      }),
      transformResponse: (
        res: ApiSuccessResponse<{
          id: string;
          key: string;
          statusId: string;
          statusName: string;
          statusCategory: StatusCategory;
          sprintId: string | null;
          rank: number;
        }>,
      ) => res.data,
      async onQueryStarted(arg, { dispatch, getState, queryFulfilled }) {
        const patches: Array<{ undo: () => void }> = [];
        try {
          const cachedBoardArgs = boardSprintApi.util.selectCachedArgsForQuery(
            getState(),
            'getBoardView',
          );
          for (const qArgs of cachedBoardArgs) {
            if (qArgs.projectId !== arg.projectId) continue;
            const patch = dispatch(
              boardSprintApi.util.updateQueryData('getBoardView', qArgs, (draft) => {
                const idx = draft.issues.findIndex((i) => i.id === arg.issueId);
                if (idx === -1) return;
                const item = draft.issues[idx]!;
                if (arg.targetStatusId) {
                  const st = draft.workflowStatuses.find((s) => s.id === arg.targetStatusId);
                  item.statusId = arg.targetStatusId;
                  if (st) {
                    item.statusName = st.name;
                    item.statusCategory = st.category;
                  }
                }
                if (arg.beforeIssueId || arg.afterIssueId) {
                  const bIdx = arg.beforeIssueId
                    ? draft.issues.findIndex((i) => i.id === arg.beforeIssueId)
                    : -1;
                  const aIdx = arg.afterIssueId
                    ? draft.issues.findIndex((i) => i.id === arg.afterIssueId)
                    : -1;
                  const neighborRank =
                    bIdx !== -1 && aIdx !== -1
                      ? (draft.issues[bIdx]!.rank + draft.issues[aIdx]!.rank) / 2
                      : bIdx !== -1
                        ? draft.issues[bIdx]!.rank + 1000
                        : aIdx !== -1
                          ? draft.issues[aIdx]!.rank - 1000
                          : item.rank;
                  item.rank = neighborRank;
                  draft.issues.sort((x, y) => x.rank - y.rank || x.issueNumber - y.issueNumber);
                }
                for (const col of draft.board.columns) {
                  col.issueCount = draft.issues.filter((i) =>
                    col.statusIds.includes(i.statusId),
                  ).length;
                  col.wipExceeded =
                    typeof col.wipLimit === 'number' && col.wipLimit > 0
                      ? col.issueCount > col.wipLimit
                      : false;
                }
              }),
            );
            patches.push(patch);
          }

          const cachedBacklogArgs = boardSprintApi.util.selectCachedArgsForQuery(
            getState(),
            'getProjectBacklog',
          );
          for (const qArgs of cachedBacklogArgs) {
            if (qArgs.projectId !== arg.projectId) continue;
            patches.push(
              dispatch(
                boardSprintApi.util.updateQueryData('getProjectBacklog', qArgs, (draft) => {
                  const all = [...draft.sprints.flatMap((s) => s.issues), ...draft.backlogIssues];
                  const moved = all.find((i) => i.id === arg.issueId);
                  if (!moved) return;

                  if (arg.targetSprintId !== undefined) {
                    moved.sprintId = arg.targetSprintId;
                  }
                  if (arg.beforeIssueId || arg.afterIssueId) {
                    const bItem = arg.beforeIssueId ? all.find((i) => i.id === arg.beforeIssueId) : undefined;
                    const aItem = arg.afterIssueId ? all.find((i) => i.id === arg.afterIssueId) : undefined;
                    if (bItem && aItem) moved.rank = (bItem.rank + aItem.rank) / 2;
                    else if (bItem) moved.rank = bItem.rank + 1000;
                    else if (aItem) moved.rank = aItem.rank - 1000;
                  }

                  for (const sp of draft.sprints) {
                    sp.issues = sp.issues.filter((i) => i.id !== moved.id);
                    if (moved.sprintId === sp.id) {
                      sp.issues.push(moved);
                    }
                    sp.issues.sort((x, y) => x.rank - y.rank || x.issueNumber - y.issueNumber);
                    sp.totalPoints = sp.issues.reduce((sum, i) => sum + (i.storyPoints ?? 0), 0);
                    sp.completedPoints = sp.issues
                      .filter((i) => i.statusCategory === 'done')
                      .reduce((sum, i) => sum + (i.storyPoints ?? 0), 0);
                  }
                  draft.backlogIssues = draft.backlogIssues.filter((i) => i.id !== moved.id);
                  if (!moved.sprintId) {
                    draft.backlogIssues.push(moved);
                    draft.backlogIssues.sort((x, y) => x.rank - y.rank || x.issueNumber - y.issueNumber);
                  }
                }),
              ),
            );
          }
          await queryFulfilled;
        } catch {
          for (const p of patches) p.undo();
        }
      },
      invalidatesTags: ['Board', 'Sprint', 'Issue', 'Project'],
    }),
    getProjectBacklog: builder.query<
      ProjectBacklogDto,
      { workspaceId: string; projectId: string }
    >({
      query: ({ workspaceId, projectId }) =>
        `/workspaces/${workspaceId}/projects/${projectId}/backlog`,
      transformResponse: (res: ApiSuccessResponse<ProjectBacklogDto>) => res.data,
      providesTags: ['Sprint', 'Issue', 'Board', 'Workflow'],
    }),
    createSprint: builder.mutation<
      unknown,
      {
        workspaceId: string;
        projectId: string;
        name: string;
        goal?: string;
        startDate?: string | null;
        endDate?: string | null;
        capacityPoints?: number | null;
      }
    >({
      query: ({ workspaceId, projectId, ...body }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/sprints`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Sprint', 'Board', 'AuditLog'],
    }),
    updateSprint: builder.mutation<
      unknown,
      {
        workspaceId: string;
        projectId: string;
        sprintId: string;
        name?: string;
        goal?: string;
        startDate?: string | null;
        endDate?: string | null;
        capacityPoints?: number | null;
      }
    >({
      query: ({ workspaceId, projectId, sprintId, ...body }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/sprints/${sprintId}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Sprint', 'Board', 'AuditLog'],
    }),
    deleteSprint: builder.mutation<
      { deleted: boolean },
      { workspaceId: string; projectId: string; sprintId: string }
    >({
      query: ({ workspaceId, projectId, sprintId }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/sprints/${sprintId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Sprint', 'Board', 'Issue', 'AuditLog'],
    }),
    startSprint: builder.mutation<
      unknown,
      {
        workspaceId: string;
        projectId: string;
        sprintId: string;
        goal?: string;
        startDate: string;
        endDate: string;
        capacityPoints?: number | null;
      }
    >({
      query: ({ workspaceId, projectId, sprintId, ...body }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/sprints/${sprintId}/start`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Sprint', 'Board', 'Report', 'AuditLog'],
    }),
    completeSprint: builder.mutation<
      { completed: boolean; movedIncompleteCount: number },
      {
        workspaceId: string;
        projectId: string;
        sprintId: string;
        incompleteIssuesAction: 'backlog' | 'next_sprint';
        targetSprintId?: string | null;
      }
    >({
      query: ({ workspaceId, projectId, sprintId, ...body }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/sprints/${sprintId}/complete`,
        method: 'POST',
        body,
      }),
      transformResponse: (
        res: ApiSuccessResponse<{ completed: boolean; movedIncompleteCount: number }>,
      ) => res.data,
      invalidatesTags: ['Sprint', 'Board', 'Issue', 'Report', 'AuditLog'],
    }),
    getProjectWorkflow: builder.query<
      {
        id: string;
        name: string;
        isDefault: boolean;
        statuses: Array<{
          id: string;
          name: string;
          category: StatusCategory;
          color: string;
          order: number;
        }>;
      },
      { workspaceId: string; projectId: string }
    >({
      query: ({ workspaceId, projectId }) =>
        `/workspaces/${workspaceId}/projects/${projectId}/workflow`,
      transformResponse: (
        res: ApiSuccessResponse<{
          id: string;
          name: string;
          isDefault: boolean;
          statuses: Array<{
            id: string;
            name: string;
            category: StatusCategory;
            color: string;
            order: number;
          }>;
        }>,
      ) => res.data,
      providesTags: ['Workflow', 'Board', 'Project'],
    }),
    addWorkflowStage: builder.mutation<
      {
        id: string;
        name: string;
        stage: { id: string; name: string; category: StatusCategory; color: string; order: number };
        statuses: Array<{
          id: string;
          name: string;
          category: StatusCategory;
          color: string;
          order: number;
        }>;
      },
      {
        workspaceId: string;
        projectId: string;
        name: string;
        category: StatusCategory;
        color?: string;
        addBoardColumn?: boolean;
      }
    >({
      query: ({ workspaceId, projectId, ...body }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/workflow`,
        method: 'POST',
        body,
      }),
      transformResponse: (
        res: ApiSuccessResponse<{
          id: string;
          name: string;
          stage: { id: string; name: string; category: StatusCategory; color: string; order: number };
          statuses: Array<{
            id: string;
            name: string;
            category: StatusCategory;
            color: string;
            order: number;
          }>;
        }>,
      ) => res.data,
      invalidatesTags: ['Workflow', 'Board', 'Project', 'Issue', 'AuditLog'],
    }),
    updateProjectWorkflow: builder.mutation<
      {
        id: string;
        name: string;
        statuses: Array<{
          id: string;
          name: string;
          category: StatusCategory;
          color: string;
          order: number;
        }>;
      },
      {
        workspaceId: string;
        projectId: string;
        name?: string;
        statuses: Array<{
          id?: string;
          name: string;
          category: StatusCategory;
          color: string;
          order?: number;
        }>;
        syncBoards?: boolean;
        fallbackStatusId?: string;
      }
    >({
      query: ({ workspaceId, projectId, ...body }) => ({
        url: `/workspaces/${workspaceId}/projects/${projectId}/workflow`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (
        res: ApiSuccessResponse<{
          id: string;
          name: string;
          statuses: Array<{
            id: string;
            name: string;
            category: StatusCategory;
            color: string;
            order: number;
          }>;
        }>,
      ) => res.data,
      invalidatesTags: ['Workflow', 'Board', 'Project', 'Issue', 'Sprint', 'AuditLog'],
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetBoardViewQuery,
  useCreateBoardMutation,
  useUpdateBoardMutation,
  useDeleteBoardMutation,
  useMoveBoardIssueMutation,
  useGetProjectBacklogQuery,
  useCreateSprintMutation,
  useUpdateSprintMutation,
  useDeleteSprintMutation,
  useStartSprintMutation,
  useCompleteSprintMutation,
  useGetProjectWorkflowQuery,
  useAddWorkflowStageMutation,
  useUpdateProjectWorkflowMutation,
} = boardSprintApi;
