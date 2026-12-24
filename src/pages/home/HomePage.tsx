import { Container, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { APP_NAME } from '@/shared/constants/app';

export function HomePage() {
  const { t } = useTranslation();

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
      </Stack>
    </Container>
  );
}
