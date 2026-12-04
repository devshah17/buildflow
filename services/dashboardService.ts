import { eachWeekOfInterval, format, startOfWeek } from 'date-fns';
import { Types, type QueryFilter } from 'mongoose';
import type { WorkspaceAccessContext } from '@/lib/auth/rbac';
import { ISSUE_PRIORITIES, ISSUE_TYPES } from '@/lib/config/constants';
import { resolveDashboardDateBounds } from '@/lib/utils/dateRange';
import { AuditLogModel } from '@/models/AuditLog';
import { IssueModel } from '@/models/Issue';
import { ProjectModel, type IProject } from '@/models/Project';
import { SprintModel } from '@/models/Sprint';
import { UserModel } from '@/models/User';
import {
  DEFAULT_DASHBOARD_WIDGETS,
  WorkspaceMemberModel,
  type DashboardDateRange,
  type DashboardWidgetId,
} from '@/models/WorkspaceMember';
import { getAccessibleProjectIdsFilter } from '@/services/projectService';

export async function getWorkspaceDashboard(
  wsCtx: WorkspaceAccessContext,
  query: {
    range: '7d' | '14d' | '30d' | '90d' | 'custom';
    from?: Date;
    to?: Date;
    projectId?: string;
  },
) {
  const { start, end } = resolveDashboardDateBounds(query);
  const accessFilter = await getAccessibleProjectIdsFilter(wsCtx);
  const projectFilter: QueryFilter<IProject> = {
    organizationId: wsCtx.organization._id,
    workspaceId: wsCtx.workspace._id,
    ...accessFilter,
    ...(query.projectId ? { _id: new Types.ObjectId(query.projectId) } : {}),
  };
  const projectDocs = await ProjectModel.find(projectFilter)
    .select('name key status avatar')
    .lean();

  const accessibleProjectIds = projectDocs.map((p) => p._id);
  const projectMap = new Map(projectDocs.map((p) => [p._id.toString(), p]));
  const now = new Date();

  const issueBaseMatch = {
    organizationId: wsCtx.organization._id,
    workspaceId: wsCtx.workspace._id,
    projectId: { $in: accessibleProjectIds },
  };

  const [
    issueList,
    sprints,
    recentLogs,
  ] = await Promise.all([
    accessibleProjectIds.length > 0
      ? IssueModel.find(issueBaseMatch)
          .select(
            'projectId key title type priority statusName statusCategory assigneeId reporterId sprintId storyPoints dueDate resolvedAt createdAt updatedAt',
          )
          .lean()
      : Promise.resolve([]),
    accessibleProjectIds.length > 0
      ? SprintModel.find({
          projectId: { $in: accessibleProjectIds },
          status: { $in: ['active', 'completed'] },
        })
          .sort({ startDate: -1 })
          .limit(6)
          .lean()
      : Promise.resolve([]),
    AuditLogModel.find({
      organizationId: wsCtx.organization._id,
      workspaceId: wsCtx.workspace._id,
    })
      .sort({ createdAt: -1 })
      .limit(12)
      .lean(),
  ]);

  const userIds = Array.from(
    new Set([
      ...issueList.map((i) => i.assigneeId).filter((id): id is Types.ObjectId => Boolean(id)),
      ...recentLogs.map((l) => l.actorId),
    ]),
  );
  const users =
    userIds.length > 0
      ? await UserModel.find({ _id: { $in: userIds } })
          .select('name email avatarUrl')
          .lean()
      : [];
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  const nonArchivedProjects = projectDocs.filter((p) => p.status !== 'archived');
  const activeProjects = projectDocs.filter((p) => p.status === 'active').length;
  const completedProjects = projectDocs.filter((p) => p.status === 'completed').length;

  let openIssues = 0;
  let inProgressIssues = 0;
  let overdueIssues = 0;
  let assignedToMe = 0;
  let createdByMe = 0;

  const statusCounts = new Map<string, { name: string; category: string; count: number }>();
  const priorityCounts = new Map<string, number>(ISSUE_PRIORITIES.map((p) => [p, 0]));
  const typeCounts = new Map<string, number>(ISSUE_TYPES.map((t) => [t, 0]));
  const projectCounts = new Map<string, { total: number; done: number }>();
  const workloadMap = new Map<
    string,
    { userId: string; name: string; assigned: number; inProgress: number; completed: number; storyPoints: number }
  >();

  for (const issue of issueList) {
    if (issue.statusCategory !== 'done') openIssues += 1;
    if (issue.statusCategory === 'in_progress') inProgressIssues += 1;
    if (issue.statusCategory !== 'done' && issue.dueDate && issue.dueDate < now) {
      overdueIssues += 1;
    }
    if (issue.assigneeId?.equals(wsCtx.userId)) assignedToMe += 1;
    if (issue.reporterId.equals(wsCtx.userId)) createdByMe += 1;

    const statusEntry = statusCounts.get(issue.statusName) ?? {
      name: issue.statusName,
      category: issue.statusCategory,
      count: 0,
    };
    statusEntry.count += 1;
    statusCounts.set(issue.statusName, statusEntry);

    priorityCounts.set(issue.priority, (priorityCounts.get(issue.priority) ?? 0) + 1);
    typeCounts.set(issue.type, (typeCounts.get(issue.type) ?? 0) + 1);

    const projId = issue.projectId.toString();
    const projCount = projectCounts.get(projId) ?? { total: 0, done: 0 };
    projCount.total += 1;
    if (issue.statusCategory === 'done') projCount.done += 1;
    projectCounts.set(projId, projCount);

    if (issue.assigneeId) {
      const uid = issue.assigneeId.toString();
      const user = userMap.get(uid);
      const entry = workloadMap.get(uid) ?? {
        userId: uid,
        name: user?.name ?? 'Member',
        assigned: 0,
        inProgress: 0,
        completed: 0,
        storyPoints: 0,
      };
      entry.assigned += 1;
      if (issue.statusCategory === 'in_progress') entry.inProgress += 1;
      if (issue.statusCategory === 'done') entry.completed += 1;
      entry.storyPoints += issue.storyPoints ?? 0;
      workloadMap.set(uid, entry);
    }
  }

  const weekStarts = eachWeekOfInterval({ start, end }, { weekStartsOn: 1 });
  const weeklyMap = new Map<string, { week: string; created: number; completed: number }>(
    weekStarts.map((wk) => {
      const key = format(wk, 'yyyy-MM-dd');
      return [key, { week: format(wk, 'MMM d'), created: 0, completed: 0 }];
    }),
  );

  for (const issue of issueList) {
    if (issue.createdAt >= start && issue.createdAt <= end) {
      const key = format(startOfWeek(issue.createdAt, { weekStartsOn: 1 }), 'yyyy-MM-dd');
      const bucket = weeklyMap.get(key);
      if (bucket) bucket.created += 1;
    }
    if (issue.resolvedAt && issue.resolvedAt >= start && issue.resolvedAt <= end) {
      const key = format(startOfWeek(issue.resolvedAt, { weekStartsOn: 1 }), 'yyyy-MM-dd');
      const bucket = weeklyMap.get(key);
      if (bucket) bucket.completed += 1;
    }
  }

  const sprintProgress = sprints.map((sprint) => {
    const sprintIssues = issueList.filter((i) => i.sprintId?.equals(sprint._id));
    const totalIssues = sprintIssues.length;
    const doneIssues = sprintIssues.filter((i) => i.statusCategory === 'done').length;
    const totalPoints = sprintIssues.reduce((acc, i) => acc + (i.storyPoints ?? 0), 0);
    const donePoints = sprintIssues
      .filter((i) => i.statusCategory === 'done')
      .reduce((acc, i) => acc + (i.storyPoints ?? 0), 0);
    const proj = projectMap.get(sprint.projectId.toString());

    return {
      id: sprint._id.toString(),
      name: sprint.name,
      projectKey: proj?.key ?? '',
      status: sprint.status,
      totalIssues,
      doneIssues,
      totalPoints,
      donePoints,
      completionPercentage: totalIssues > 0 ? Math.round((doneIssues / totalIssues) * 100) : 0,
    };
  });

  const projectProgress = nonArchivedProjects.map((project) => {
    const counts = projectCounts.get(project._id.toString()) ?? { total: 0, done: 0 };
    return {
      id: project._id.toString(),
      key: project.key,
      name: project.name,
      total: counts.total,
      done: counts.done,
      completionPercentage: counts.total > 0 ? Math.round((counts.done / counts.total) * 100) : 0,
    };
  });

  const recentlyUpdatedIssues = [...issueList]
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
    .slice(0, 8)
    .map((i) => ({
      id: i._id.toString(),
      key: i.key,
      title: i.title,
      priority: i.priority,
      statusName: i.statusName,
      statusCategory: i.statusCategory,
      updatedAt: i.updatedAt.toISOString(),
    }));

  const upcomingDeadlines = issueList
    .filter((i) => i.statusCategory !== 'done' && i.dueDate)
    .sort((a, b) => (a.dueDate?.getTime() ?? 0) - (b.dueDate?.getTime() ?? 0))
    .slice(0, 8)
    .map((i) => ({
      id: i._id.toString(),
      key: i.key,
      title: i.title,
      priority: i.priority,
      dueDate: i.dueDate!.toISOString(),
      isOverdue: (i.dueDate?.getTime() ?? 0) < now.getTime(),
    }));

  const savedPreferences = wsCtx.workspaceMember?.dashboardPreferences ?? {
    widgets: [...DEFAULT_DASHBOARD_WIDGETS],
    defaultDateRange: '30d' as DashboardDateRange,
  };

  return {
    summary: {
      totalProjects: nonArchivedProjects.length,
      activeProjects,
      completedProjects,
      totalIssues: issueList.length,
      openIssues,
      inProgressIssues,
      overdueIssues,
      assignedToMe,
      createdByMe,
    },
    charts: {
      issuesByStatus: Array.from(statusCounts.values()),
      issuesByPriority: Array.from(priorityCounts.entries()).map(([priority, count]) => ({
        priority,
        count,
      })),
      issuesByType: Array.from(typeCounts.entries()).map(([type, count]) => ({
        type,
        count,
      })),
      projectProgress,
      weeklyCreatedVsCompleted: Array.from(weeklyMap.values()),
      teamPerformance: Array.from(workloadMap.values()),
      sprintProgress,
    },
    recentlyUpdatedIssues,
    upcomingDeadlines,
    teamWorkload: Array.from(workloadMap.values()),
    activityFeed: recentLogs.map((log) => {
      const actor = userMap.get(log.actorId.toString());
      return {
        id: log._id.toString(),
        action: log.action,
        entityType: log.entityType,
        entityId: log.entityId,
        createdAt: log.createdAt.toISOString(),
        actor: actor ? { id: actor._id.toString(), name: actor.name } : null,
      };
    }),
    preferences: {
      widgets:
        savedPreferences.widgets.length > 0
          ? savedPreferences.widgets
          : [...DEFAULT_DASHBOARD_WIDGETS],
      defaultDateRange: savedPreferences.defaultDateRange,
    },
  };
}

export async function updateDashboardPreferences(
  wsCtx: WorkspaceAccessContext,
  input: { widgets: DashboardWidgetId[]; defaultDateRange: DashboardDateRange },
) {
  await WorkspaceMemberModel.updateOne(
    {
      organizationId: wsCtx.organization._id,
      workspaceId: wsCtx.workspace._id,
      userId: wsCtx.userId,
    },
    {
      $set: {
        dashboardPreferences: {
          widgets: input.widgets,
          defaultDateRange: input.defaultDateRange,
        },
      },
      $setOnInsert: {
        organizationId: wsCtx.organization._id,
        workspaceId: wsCtx.workspace._id,
        userId: wsCtx.userId,
        roleKey: wsCtx.roleKey,
        joinedAt: new Date(),
      },
    },
    { upsert: true },
  );

  return {
    widgets: input.widgets,
    defaultDateRange: input.defaultDateRange,
  };
}
