import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useNotificationStore } from '@/shared/store/notificationStore';
import { Notification } from '@/shared/ui/notification/Notification';
import { renderWithProviders } from '@/tests/renderWithProviders';

describe('Notification', () => {
  beforeEach(() => {
    useNotificationStore.getState().hideNotification();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('automatically closes the notification after 4 seconds', async () => {
    vi.useFakeTimers();

    useNotificationStore.getState().showNotification('Temporary notification');

    renderWithProviders(<Notification />);

    expect(screen.getByRole('alert')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    expect(useNotificationStore.getState().notification).toBeNull();
  });

  it('keeps the notification open on clickaway', async () => {
    const user = userEvent.setup();

    useNotificationStore.getState().showNotification('Persistent notification');

    renderWithProviders(
      <>
        <button>Outside</button>
        <Notification />
      </>,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Outside' }));

    expect(screen.getByRole('alert')).toBeInTheDocument();

    expect(useNotificationStore.getState().notification).not.toBeNull();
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
