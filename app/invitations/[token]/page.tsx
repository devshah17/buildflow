'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { AppCard } from '@/components/ui/AppCard';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { getApiErrorMessage } from '@/lib/api/errorMessage';
import { useAppDispatch } from '@/store';
import {
  useAcceptInvitationMutation,
  useGetInvitationDetailsQuery,
  useRejectInvitationMutation,
} from '@/store/api/workspaceApi';
import { enqueueToast } from '@/store/slices/uiSlice';

function InvitationReviewContent() {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { status: sessionStatus } = useSession();

  const { data: invitation, isLoading, isError, error } = useGetInvitationDetailsQuery(token);
  const [acceptInvitation, { isLoading: accepting }] = useAcceptInvitationMutation();
  const [rejectInvitation, { isLoading: rejecting }] = useRejectInvitationMutation();
  const [actionError, setActionError] = React.useState<string | null>(null);

  const handleAccept = async () => {
    setActionError(null);
    try {
      const res = await acceptInvitation(token).unwrap();
      dispatch(enqueueToast({ message: 'Invitation accepted', severity: 'success' }));
      router.push(`/${res.workspaceSlug}`);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to accept invitation'));
    }
  };

  const handleReject = async () => {
    setActionError(null);
    try {
      await rejectInvitation(token).unwrap();
      dispatch(enqueueToast({ message: 'Invitation declined', severity: 'info' }));
      router.push('/');
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to decline invitation'));
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: 8 }}>
      <Container maxWidth="sm">
        {isLoading ? (
          <LoadingSkeleton variant="detail" />
        ) : isError || !invitation ? (
          <ErrorState
            title="Invitation unavailable"
            message={getApiErrorMessage(error, 'This invitation could not be found.')}
          />
        ) : (
          <AppCard
            title="Workspace Invitation"
            subtitle={
              invitation.organization
                ? `${invitation.organization.name} / ${invitation.workspace?.name ?? ''}`
                : undefined
            }
          >
            <Stack spacing={2.5}>
              {actionError ? <Alert severity="error">{actionError}</Alert> : null}

              <Typography variant="body1">
                <strong>{invitation.invitedBy?.name ?? 'A teammate'}</strong> invited{' '}
                <strong>{invitation.email}</strong> to join{' '}
                <strong>{invitation.workspace?.name}</strong> with role{' '}
                <strong>{invitation.roleKey}</strong>.
              </Typography>

              {invitation.status !== 'pending' ? (
                <Alert severity="info">
                  This invitation is currently marked as <strong>{invitation.status}</strong>.
                </Alert>
              ) : sessionStatus === 'unauthenticated' ? (
                <Stack spacing={1.5}>
                  <Alert severity="info">
                    Sign in or create an account with <strong>{invitation.email}</strong> to
                    respond to this invitation.
                  </Alert>
                  <Stack direction="row" spacing={1.5}>
                    <Button
                      component={Link}
                      href={`/login?callbackUrl=${encodeURIComponent(`/invitations/${token}`)}`}
                      variant="contained"
                    >
                      Sign in
                    </Button>
                    <Button component={Link} href="/register" variant="outlined">
                      Create account
                    </Button>
                  </Stack>
                </Stack>
              ) : (
                <Stack direction="row" spacing={1.5}>
                  <Button
                    variant="contained"
                    disabled={accepting || rejecting}
                    onClick={() => void handleAccept()}
                  >
                    {accepting ? 'Accepting...' : 'Accept invitation'}
                  </Button>
                  <Button
                    variant="outlined"
                    color="inherit"
                    disabled={accepting || rejecting}
                    onClick={() => void handleReject()}
                  >
                    {rejecting ? 'Declining...' : 'Decline'}
                  </Button>
                </Stack>
              )}
            </Stack>
          </AppCard>
        )}
      </Container>
    </Box>
  );
}

export default function InvitationReviewPage() {
  return (
    <React.Suspense fallback={<LoadingSkeleton variant="detail" />}>
      <InvitationReviewContent />
    </React.Suspense>
  );
}
