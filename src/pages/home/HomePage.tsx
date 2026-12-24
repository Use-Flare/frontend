import { Button, Container, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useSessionStore } from '@/features/auth/session';

import { APP_NAME } from '@/shared/constants/app';

export function HomePage() {
  const { t } = useTranslation();
  const status = useSessionStore((state) => state.status);

  return (
    <Container maxWidth="md">
      <Stack
        spacing={2}
        sx={{
          minHeight: '100vh',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Typography variant="h2" component="h1">
          {APP_NAME}
        </Typography>

        <Typography variant="h6" sx={{ color: 'text.secondary' }}>
          {t('home.subtitle')}
        </Typography>

        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {t('home.development')}
        </Typography>
        {status === 'authenticated' || status === 'unavailable' ? (
          <Button component={Link} to="/profile" variant="contained">
            {t('auth.profile')}
          </Button>
        ) : status === 'anonymous' ? (
          <Stack direction="row" spacing={2}>
            <Button component={Link} to="/auth/login" variant="contained">
              {t('auth.login')}
            </Button>
            <Button component={Link} to="/auth/register" variant="outlined">
              {t('auth.register')}
            </Button>
          </Stack>
        ) : null}
      </Stack>
    </Container>
  );
}
