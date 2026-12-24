import type { ReactNode } from 'react';

import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import { Stack, Typography } from '@mui/material';

import { useTranslation } from 'react-i18next';

interface EmptyStateProps {
  message?: string;
  action?: ReactNode;
}

export function EmptyState({ message, action }: EmptyStateProps) {
  const { t } = useTranslation();

  return (
    <Stack
      spacing={2}
      sx={{
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 200,
        textAlign: 'center',
        p: 3,
      }}
    >
      <InboxOutlinedIcon
        sx={{
          fontSize: 48,
          color: 'text.secondary',
        }}
      />

      <Typography variant="body1" sx={{ color: 'text.secondary' }}>
        {message ?? t('common.empty')}
      </Typography>

      {action}
    </Stack>
  );
}
