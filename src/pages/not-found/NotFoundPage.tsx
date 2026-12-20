import { Button, Container, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <Container maxWidth="md">
      <Stack
        spacing={3}
        sx={{
          minHeight: '100vh',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Typography variant="h2" component="h1">
          404
        </Typography>

        <Typography variant="h6">{t('notFound.title')}</Typography>

        <Button component={Link} to="/" variant="contained">
          {t('common.backToHome')}
        </Button>
      </Stack>
    </Container>
  );
}
