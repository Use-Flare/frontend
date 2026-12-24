import { Alert, Snackbar } from '@mui/material';

import { useNotificationStore } from '@/shared/store/notificationStore';

export function Notification() {
  const notification = useNotificationStore((state) => state.notification);

  const hideNotification = useNotificationStore((state) => state.hideNotification);

  if (!notification) {
    return null;
  }

  return (
    <Snackbar
      key={`${notification.severity}-${notification.message}`}
      open
      autoHideDuration={4000}
      anchorOrigin={{
        vertical: 'bottom',
        horizontal: 'center',
      }}
      onClose={(_, reason) => {
        if (reason !== 'clickaway') {
          hideNotification();
        }
      }}
    >
      <Alert
        severity={notification.severity}
        variant="filled"
        onClose={hideNotification}
        sx={{ width: '100%' }}
      >
        {notification.message}
      </Alert>
    </Snackbar>
  );
}
