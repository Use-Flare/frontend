import { CircularProgress, Stack, Typography } from '@mui/material';

import { useTranslation } from 'react-i18next';

interface LoadingStateProps {
  message?: string;
}

export function LoadingState({ message }: LoadingStateProps) {
  const { t } = useTranslation();

  const label = message ?? t('common.loading');

  return (
    <Stack
      spacing={2}
      role="status"
      sx={{
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 200,
        p: 3,
      }}
    >
      <CircularProgress aria-label={label} />

      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {label}
      </Typography>
    </Stack>
  );
}
