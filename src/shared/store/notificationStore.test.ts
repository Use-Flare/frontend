import { beforeEach, describe, expect, it } from 'vitest';

import { useNotificationStore } from '@/shared/store/notificationStore';

describe('Notification store', () => {
  beforeEach(() => {
    useNotificationStore.getState().hideNotification();
  });

  it('has no notification initially', () => {
    expect(useNotificationStore.getState().notification).toBeNull();
  });

  it('shows a notification with default severity', () => {
    useNotificationStore.getState().showNotification('Hello');

    expect(useNotificationStore.getState().notification).toEqual({
      message: 'Hello',
      severity: 'info',
    });
  });

  it('shows a success notification', () => {
    useNotificationStore.getState().showNotification('Saved', 'success');

    expect(useNotificationStore.getState().notification).toEqual({
      message: 'Saved',
      severity: 'success',
    });
  });

  it('replaces an existing notification', () => {
    const { showNotification } = useNotificationStore.getState();

    showNotification('First');
    showNotification('Second', 'warning');

    expect(useNotificationStore.getState().notification).toEqual({
      message: 'Second',
      severity: 'warning',
    });
  });

  it('hides a notification', () => {
    const { showNotification, hideNotification } = useNotificationStore.getState();

    showNotification('Error', 'error');
    hideNotification();

    expect(useNotificationStore.getState().notification).toBeNull();
  });
});
