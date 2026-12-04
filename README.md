# BuildFlow

Multi-tenant project & issue management platform inspired by Jira and Linear, built with Next.js App Router, TypeScript (strict mode), Material UI (MUI), Redux Toolkit + RTK Query, Auth.js (NextAuth v5), Mongoose (MongoDB Atlas), React Hook Form, and Zod.

## Implemented Capabilities

### Phase 1 — Foundation
- **App Router + MUI 9 + Tailwind v4**: Root layout (`app/layout.tsx`), CSS-variable light/dark theming (`theme/`), responsive `AppShell`, `CommandPalette` (`Cmd/Ctrl+K`), `BreadcrumbsNav`, `ThemeToggle`, and shared MUI UI primitives (`components/ui/`).
- **Database & API Envelope**: Cached Mongoose connection & transaction helper (`lib/db/mongoose.ts`), pagination utilities (`lib/db/pagination.ts`), structured error hierarchy (`lib/api/errors.ts`), `apiHandler` envelope (`lib/api/response.ts`), and `/api/health`.

### Phase 2 — Authentication, Organizations, Workspaces & RBAC
- **Authentication & User Lifecycle**:
  - Registration (`/register`, `POST /api/auth/register`) provisioning default organization & workspace atomically with immediate sign-in.
  - Auth.js v5 Credentials + optional Google OAuth (`/login`, `/api/auth/[...nextauth]`), bcrypt password hashing, and `sessionVersion` session invalidation.
  - Profile & account management (`/settings/profile`, `/api/users/me`, `/api/users/me/change-password`, `/api/users/me/deactivate`) including availability status (`online`, `busy`, `away`, `offline`).
- **Organizations, Workspaces, Teams & Invitations**:
  - Multi-organization and multi-workspace management (`/api/organizations/*`, `/api/workspaces/*`), workspace switcher (`WorkspaceSwitcher`), and immutable workspace audit logs (`/[workspaceSlug]/activity`).
  - Shareable workspace invitation links (`/api/workspaces/[workspaceId]/invitations`, `/invitations/[token]`) with accept/reject/revoke workflows.
  - Workspace teams CRUD (`/[workspaceSlug]/teams`).
- **Role-Based Access Control (RBAC)**:
  - 7 default roles (`super_admin`, `organization_admin`, `workspace_admin`, `project_manager`, `developer`, `tester`, `viewer`), custom workspace roles (`/[workspaceSlug]/roles`), member permission overrides, organization-to-workspace inheritance, anti-escalation rank checks, and `PermissionGate` / `usePermissions`.

### Phase 3 — Analytics Dashboard & Project Management
- **Project Management (`/[workspaceSlug]/projects`, `/[workspaceSlug]/projects/[projectKey]`)**:
  - Full project CRUD, archiving, deleting, and project cloning (`/api/workspaces/[workspaceId]/projects/*`).
  - Atomic per-project `issueCounter` allocation (`allocateNextIssueKey`) for unique `KEY-N` issue keys.
  - Automatic creation of database-backed default `Workflow` statuses and Kanban/Scrum `Board` columns per project.
  - Project-specific member roles & permission inheritance (`ProjectMember` + `requireProjectAccess`), overview progress metrics, and project activity feeds.
- **Analytics Dashboard (`/[workspaceSlug]`)**:
  - Live MongoDB aggregations for project/issue KPIs, overdue counts, assigned/created-by-me counts, team workload, upcoming deadlines, and activity feed (`/api/workspaces/[workspaceId]/dashboard`).
  - Recharts visualizations (issues by status, priority, type; weekly created vs completed; team performance; project & sprint progress).
  - User-customizable widget visibility, ordering, and date-range filters (`7d`, `14d`, `30d`, `90d`, `custom`) persisted via `PATCH /api/workspaces/[workspaceId]/dashboard/preferences`.

### Phase 4 — Issue Management, Comments & Activity History
- **Issues Lifecycle (`/[workspaceSlug]/projects/[projectKey]/issues`, `/[workspaceSlug]/projects/[projectKey]/issues/[issueKey]`)**:
  - Full CRUD for `epic`, `story`, `task`, `bug`, `subtask`, `improvement`, and `feature_request` issues with atomic `KEY-N` generation and project workflow validation.
  - Filterable issue list + slide-over Issue Detail Drawer + dedicated Issue Detail page.
  - Subtasks (`parentId`), parent Epics, project Labels & Components CRUD, Watchers toggle, Clone issue (with optional subtasks/links), Move issue across workspace projects, and copyable share links.
- **Rich Text & Collaboration**:
  - Sanitized TipTap rich-text descriptions, acceptance criteria, and threaded comments (`@mentions`, edit/delete, emoji reactions).
  - Typed issue links (`blocks`, `is_blocked_by`, `relates_to`, `duplicates`, `is_duplicated_by`, `depends_on`) and immutable field-level `IssueActivity` timeline.

### Phase 5 — Kanban & Scrum Boards, Backlog & Sprints
- **Boards (`/[workspaceSlug]/projects/[projectKey]/board`)**:
  - Multiple Kanban and Scrum boards per project (`/api/workspaces/[workspaceId]/projects/[projectId]/boards/*`), configurable columns mapped to workflow statuses, WIP limit tracking, swimlanes (`none`, `assignee`, `priority`, `epic`), quick filters, and drag-and-drop transitions with fractional rank ordering via `@dnd-kit`.
- **Backlog & Sprint Lifecycle (`/[workspaceSlug]/projects/[projectKey]/backlog`)**:
  - Sprint CRUD, active sprint enforcement (`start` / `complete` with backlog or next-sprint rollover for unfinished issues), sprint goal & capacity tracking, epic filtering, and drag-and-drop backlog ranking.

## Prerequisites

- Node.js 20+ (tested with Node 24)
- MongoDB Atlas cluster or local MongoDB instance

## Environment Setup

1. Copy `.env.example` to `.env`:

   ```bash
   cp .env.example .env
   ```

2. Configure required variables in `.env`:
   - `MONGODB_URI`: MongoDB connection string
   - `AUTH_SECRET`: Secret key for Auth.js JWT signing (`openssl rand -base64 32`)
   - `NEXT_PUBLIC_APP_NAME` & `NEXT_PUBLIC_APP_URL`
   - Optional: `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` (enables Google OAuth), `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` (enables Nodemailer delivery).

## Development & Verification Commands

```bash
npm run dev        # Start Next.js development server (Turbopack)
npm run typecheck  # Run TypeScript strict type-checking
npm run lint       # Run ESLint
npm run build      # Create production build and verify prerendering
```
