import { create } from 'zustand';

export type NotificationSeverity = 'success' | 'error' | 'warning' | 'info';

interface Notification {
  message: string;
  severity: NotificationSeverity;
}

interface NotificationState {
  notification: Notification | null;

  showNotification: (message: string, severity?: NotificationSeverity) => void;

  hideNotification: () => void;
}

export const useNotificationStore = create<NotificationState>()((set) => ({
  notification: null,

  showNotification: (message, severity = 'info') => {
    set({
      notification: {
        message,
        severity,
      },
    });
  },

  hideNotification: () => {
    set({
      notification: null,
    });
  },
}));
