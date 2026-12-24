import { Box } from '@mui/material';

import { AppRouter } from '@/app/router/AppRouter';
import { LanguageSwitcher } from '@/features/language-switcher/LanguageSwitcher';
import { Notification } from '@/shared/ui/notification/Notification';

export function App() {
  return (
    <>
      <Box
        sx={{
          position: 'absolute',
          top: 24,
          right: 24,
          zIndex: 1,
        }}
      >
        <LanguageSwitcher />
      </Box>

      <AppRouter />

      <Notification />
    </>
  );
}
