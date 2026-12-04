'use client';

import AddOutlined from '@mui/icons-material/AddOutlined';
import PlaylistAddCheckOutlined from '@mui/icons-material/PlaylistAddCheckOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import FormControl from '@mui/material/FormControl';
import InputAdornment from '@mui/material/InputAdornment';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Link from 'next/link';
import { memo } from 'react';
import {
  ISSUE_PRIORITIES,
  ISSUE_TYPES,
  type IssuePriority,
  type IssueType,
} from '@/lib/config/constants';
import type { ProjectFilterState } from '@/store/slices/uiSlice';
import type { BoardWorkspaceDto } from '@/store/api';

interface BoardToolbarProps {
  workspaceSlug: string;
  projectKey: string;
  data: BoardWorkspaceDto;
  selectedSprintId: string | undefined;
  onSelectBoard: (boardId: string) => void;
  onSelectSprint: (sprintId: string | undefined) => void;
  canManageWorkflow: boolean;
  canManageBoards: boolean;
  canCreateIssue: boolean;
  onOpenStages: () => void;
  onOpenSettings: () => void;
  onOpenCreateBoard: () => void;
  onOpenCreateIssue: () => void;
  filters: ProjectFilterState;
  hasActiveFilters: boolean;
  onUpdateFilters: (patch: Partial<ProjectFilterState>) => void;
  onClearFilters: () => void;
  members: Array<{ userId: string; user: { name: string; email: string } | null }>;
}

export const BoardToolbar = memo(function BoardToolbar({
  workspaceSlug,
  projectKey,
  data,
  selectedSprintId,
  onSelectBoard,
  onSelectSprint,
  canManageWorkflow,
  canManageBoards,
  canCreateIssue,
  onOpenStages,
  onOpenSettings,
  onOpenCreateBoard,
  onOpenCreateIssue,
  filters,
  hasActiveFilters,
  onUpdateFilters,
  onClearFilters,
  members,
}: BoardToolbarProps) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 1.75, sm: 2.25 },
        borderRadius: '20px',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.03)',
      }}
    >
      <Stack spacing={2}>
        <Stack
          direction={{ xs: 'column', lg: 'row' }}
          spacing={1.5}
          sx={{ justifyContent: 'space-between', alignItems: { lg: 'center' } }}
        >
          <Stack
            direction="row"
            spacing={1.25}
            useFlexGap
            sx={{ alignItems: 'center', flexWrap: 'wrap', width: { xs: '100%', lg: 'auto' } }}
          >
            <FormControl
              size="small"
              sx={{
                minWidth: { xs: '100%', sm: 200 },
                flex: { xs: '1 1 100%', sm: '1 1 200px', lg: '0 0 auto' },
              }}
            >
              <InputLabel id="board-selector-label">Board</InputLabel>
              <Select
                labelId="board-selector-label"
                label="Board"
                value={data.board.id}
                onChange={(e) => onSelectBoard(e.target.value)}
              >
                {data.boards.map((b) => (
                  <MenuItem key={b.id} value={b.id}>
                    {b.name} ({b.type.toUpperCase()})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {data.board.type === 'scrum' && data.sprints.length > 0 && (
              <FormControl
                size="small"
                sx={{
                  minWidth: { xs: '100%', sm: 190 },
                  flex: { xs: '1 1 100%', sm: '1 1 190px', lg: '0 0 auto' },
                }}
              >
                <InputLabel id="board-sprint-selector-label">Sprint</InputLabel>
                <Select
                  labelId="board-sprint-selector-label"
                  label="Sprint"
                  value={selectedSprintId ?? data.selectedSprintId ?? ''}
                  onChange={(e) => onSelectSprint(e.target.value || undefined)}
                >
                  {data.sprints.map((s) => (
                    <MenuItem key={s.id} value={s.id}>
                      {s.name} ({s.status})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}

            {data.board.preferences.groupBy !== 'none' && (
              <Chip
                size="small"
                color="primary"
                variant="outlined"
                label={`Swimlanes: ${data.board.preferences.groupBy}`}
              />
            )}
          </Stack>

          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Button
              component={Link}
              href={`/${workspaceSlug}/projects/${projectKey}/backlog`}
              variant="outlined"
              size="small"
              startIcon={<PlaylistAddCheckOutlined />}
            >
              Backlog & Sprints
            </Button>
            {canManageWorkflow && (
              <Button
                variant="outlined"
                size="small"
                startIcon={<TuneOutlined />}
                onClick={onOpenStages}
              >
                Manage Stages
              </Button>
            )}
            {canManageBoards && (
              <>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<SettingsOutlined />}
                  onClick={onOpenSettings}
                >
                  Configure Board
                </Button>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<AddOutlined />}
                  onClick={onOpenCreateBoard}
                >
                  New Board
                </Button>
              </>
            )}
            {canCreateIssue && (
              <Button
                variant="contained"
                size="small"
                startIcon={<AddOutlined />}
                onClick={onOpenCreateIssue}
              >
                Create Issue
              </Button>
            )}
          </Stack>
        </Stack>

        <Stack
          direction="row"
          spacing={1.25}
          useFlexGap
          sx={{ flexWrap: 'wrap', alignItems: 'center' }}
        >
          <TextField
            size="small"
            placeholder="Filter board issues..."
            value={filters.search}
            onChange={(e) => onUpdateFilters({ search: e.target.value })}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchOutlined fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
            sx={{
              minWidth: { xs: '100%', sm: 200 },
              flex: { xs: '1 1 100%', sm: '1 1 200px', lg: '1 1 210px' },
            }}
          />
          <FormControl size="small" sx={{ flex: { xs: '1 1 140px', lg: '0 0 130px' } }}>
            <InputLabel id="board-filter-type">Type</InputLabel>
            <Select
              labelId="board-filter-type"
              label="Type"
              value={filters.typeFilter}
              onChange={(e) => onUpdateFilters({ typeFilter: e.target.value as IssueType | '' })}
            >
              <MenuItem value="">All Types</MenuItem>
              {ISSUE_TYPES.map((t) => (
                <MenuItem key={t} value={t}>
                  {t.replace('_', ' ')}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ flex: { xs: '1 1 140px', lg: '0 0 130px' } }}>
            <InputLabel id="board-filter-priority">Priority</InputLabel>
            <Select
              labelId="board-filter-priority"
              label="Priority"
              value={filters.priorityFilter}
              onChange={(e) =>
                onUpdateFilters({ priorityFilter: e.target.value as IssuePriority | '' })
              }
            >
              <MenuItem value="">All Priorities</MenuItem>
              {ISSUE_PRIORITIES.map((p) => (
                <MenuItem key={p} value={p}>
                  {p}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ flex: { xs: '1 1 150px', lg: '0 0 150px' } }}>
            <InputLabel id="board-filter-assignee">Assignee</InputLabel>
            <Select
              labelId="board-filter-assignee"
              label="Assignee"
              value={filters.assigneeFilter}
              onChange={(e) => onUpdateFilters({ assigneeFilter: e.target.value })}
            >
              <MenuItem value="">Everyone</MenuItem>
              <MenuItem value="unassigned">Unassigned</MenuItem>
              {members.map((m) => (
                <MenuItem key={m.userId} value={m.userId}>
                  {m.user?.name || m.user?.email || m.userId}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ flex: { xs: '1 1 150px', lg: '0 0 160px' } }}>
            <InputLabel id="board-filter-epic">Epic</InputLabel>
            <Select
              labelId="board-filter-epic"
              label="Epic"
              value={filters.epicFilter}
              onChange={(e) => onUpdateFilters({ epicFilter: e.target.value })}
            >
              <MenuItem value="">All Epics</MenuItem>
              {data.epics.map((ep) => (
                <MenuItem key={ep.id} value={ep.id}>
                  {ep.key} — {ep.title}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          {hasActiveFilters && (
            <Button size="small" onClick={onClearFilters}>
              Clear
            </Button>
          )}
        </Stack>
      </Stack>
    </Paper>
  );
});
