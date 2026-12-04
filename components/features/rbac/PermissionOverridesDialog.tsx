'use client';

import * as React from 'react';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { ALL_PERMISSIONS, type Permission } from '@/lib/config/permissions';

export interface PermissionOverridesDialogProps {
  open: boolean;
  memberName: string;
  initialAllow: Permission[];
  initialDeny: Permission[];
  saving?: boolean;
  onClose: () => void;
  onSave: (overrides: { allow: Permission[]; deny: Permission[] }) => Promise<void> | void;
}

type OverrideMode = 'inherit' | 'allow' | 'deny';

/**
 * Reusable dialog for configuring per-member allow/deny permission overrides.
 */
export function PermissionOverridesDialog({
  open,
  memberName,
  initialAllow,
  initialDeny,
  saving = false,
  onClose,
  onSave,
}: PermissionOverridesDialogProps) {
  const [allowSet, setAllowSet] = React.useState<Set<Permission>>(() => new Set(initialAllow));
  const [denySet, setDenySet] = React.useState<Set<Permission>>(() => new Set(initialDeny));

  const getMode = (perm: Permission): OverrideMode => {
    if (allowSet.has(perm)) return 'allow';
    if (denySet.has(perm)) return 'deny';
    return 'inherit';
  };

  const setMode = (perm: Permission, mode: OverrideMode | null) => {
    if (!mode) return;
    setAllowSet((prev) => {
      const next = new Set(prev);
      if (mode === 'allow') next.add(perm);
      else next.delete(perm);
      return next;
    });
    setDenySet((prev) => {
      const next = new Set(prev);
      if (mode === 'deny') next.add(perm);
      else next.delete(perm);
      return next;
    });
  };

  const handleSave = () => {
    void onSave({
      allow: Array.from(allowSet),
      deny: Array.from(denySet),
    });
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="md" fullWidth>
      <DialogTitle>Permission Overrides · {memberName}</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Override specific permissions above or below this member&apos;s assigned role.
          </Typography>
          <Stack direction="row" spacing={1}>
            <Chip label={`Allow: ${allowSet.size}`} size="small" color="success" variant="outlined" />
            <Chip label={`Deny: ${denySet.size}`} size="small" color="error" variant="outlined" />
          </Stack>
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Permission</TableCell>
                  <TableCell align="right">Override</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {ALL_PERMISSIONS.map((perm) => (
                  <TableRow key={perm}>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontFamily: 'var(--font-geist-mono)' }}>
                        {perm}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <ToggleButtonGroup
                        size="small"
                        exclusive
                        value={getMode(perm)}
                        onChange={(_e, next) => setMode(perm, next as OverrideMode | null)}
                      >
                        <ToggleButton value="inherit">Inherit</ToggleButton>
                        <ToggleButton value="allow" color="success">
                          Allow
                        </ToggleButton>
                        <ToggleButton value="deny" color="error">
                          Deny
                        </ToggleButton>
                      </ToggleButtonGroup>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={saving} color="inherit">
          Cancel
        </Button>
        <Button variant="contained" disabled={saving} onClick={handleSave}>
          {saving ? 'Saving...' : 'Save overrides'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
