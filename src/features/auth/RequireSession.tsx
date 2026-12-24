import { Button, Container, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, Outlet } from 'react-router-dom';

import { LoadingState } from '@/shared/ui/loading-state/LoadingState';
import { ErrorState } from '@/shared/ui/error-state/ErrorState';
import { logout, restoreSession, useSessionStore } from './session';
import type { Role } from './authSchemas';

export function RequireSession({ roles }: { roles?: Role[] }) {
  const { t } = useTranslation();
  const { status, profile } = useSessionStore();
  if (status === 'checking') return <LoadingState />;
  if (status === 'unavailable') {
    return (
      <Container maxWidth="sm">
        <ErrorState message={t('auth.sessionUnavailable')} onRetry={() => void restoreSession()} />
        <Button onClick={() => void logout().catch(() => undefined)}>{t('auth.logout')}</Button>
      </Container>
    );
  }
  if (status !== 'authenticated' || !profile) return <Navigate to="/auth/login" replace />;
  if (profile.blocked || (roles && !roles.includes(profile.role))) {
    return (
      <Stack sx={{ p: 4, alignItems: 'center' }}>
        <ErrorState message={t('errors.forbidden')} />
        <Button component={Link} to="/">
          {t('common.backToHome')}
        </Button>
      </Stack>
    );
  }
  return <Outlet />;
}
