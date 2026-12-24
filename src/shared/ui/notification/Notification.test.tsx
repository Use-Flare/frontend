import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { useNotificationStore } from '@/shared/store/notificationStore';
import { Notification } from '@/shared/ui/notification/Notification';
import { renderWithProviders } from '@/tests/renderWithProviders';

describe('Notification', () => {
  beforeEach(() => {
    useNotificationStore.getState().hideNotification();
  });

  it('renders nothing when there is no notification', () => {
    renderWithProviders(<Notification />);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('renders a notification message', () => {
    useNotificationStore.getState().showNotification('Successfully saved', 'success');

    renderWithProviders(<Notification />);

    expect(screen.getByText('Successfully saved')).toBeInTheDocument();
  });

  it('closes a notification', async () => {
    const user = userEvent.setup();

    useNotificationStore.getState().showNotification('Test message');

    renderWithProviders(<Notification />);

    await user.click(screen.getByRole('button'));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    expect(useNotificationStore.getState().notification).toBeNull();
  });
});
