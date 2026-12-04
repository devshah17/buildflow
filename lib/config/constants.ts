export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || 'BuildFlow';

export const DEFAULT_PAGE_SIZE = 25;
export const MAX_PAGE_SIZE = 100;

export const ISSUE_TYPES = [
  'epic',
  'story',
  'task',
  'bug',
  'subtask',
  'improvement',
  'feature_request',
] as const;

export type IssueType = (typeof ISSUE_TYPES)[number];

export const ISSUE_PRIORITIES = ['lowest', 'low', 'medium', 'high', 'critical'] as const;

export type IssuePriority = (typeof ISSUE_PRIORITIES)[number];

export const STATUS_CATEGORIES = ['todo', 'in_progress', 'done'] as const;

export type StatusCategory = (typeof STATUS_CATEGORIES)[number];

export const ISSUE_LINK_TYPES = [
  'blocks',
  'is_blocked_by',
  'relates_to',
  'duplicates',
  'is_duplicated_by',
  'depends_on',
] as const;

export type IssueLinkType = (typeof ISSUE_LINK_TYPES)[number];

export const DEFAULT_ROLE_KEYS = [
  'super_admin',
  'organization_admin',
  'workspace_admin',
  'project_manager',
  'developer',
  'tester',
  'viewer',
] as const;

export type DefaultRoleKey = (typeof DEFAULT_ROLE_KEYS)[number];

export const DEFAULT_DASHBOARD_WIDGETS = [
  'summary_metrics',
  'issues_by_status',
  'issues_by_priority',
  'issues_by_type',
  'project_progress',
  'weekly_velocity',
  'team_workload',
  'sprint_progress',
  'my_issues',
  'upcoming_deadlines',
  'activity_feed',
] as const;

export type DashboardWidgetId = (typeof DEFAULT_DASHBOARD_WIDGETS)[number];
export type DashboardDateRange = '7d' | '14d' | '30d' | '90d';

export interface DashboardPreferences {
  widgets: DashboardWidgetId[];
  defaultDateRange: DashboardDateRange;
}
