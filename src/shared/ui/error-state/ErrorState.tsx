import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlined';
import { Button, Stack, Typography } from '@mui/material';

import { useTranslation } from 'react-i18next';

interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  const { t } = useTranslation();

  return (
    <Stack
      spacing={2}
      role="alert"
      sx={{
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 200,
        textAlign: 'center',
        p: 3,
      }}
    >
      <ErrorOutlineIcon
        sx={{
          fontSize: 48,
          color: 'error.main',
        }}
      />

      <Typography variant="body1">{message ?? t('common.error')}</Typography>

      {onRetry && (
        <Button variant="outlined" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      )}
    </Stack>
  );
}
