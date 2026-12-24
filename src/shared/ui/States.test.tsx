import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { EmptyState } from '@/shared/ui/empty-state/EmptyState';
import { ErrorState } from '@/shared/ui/error-state/ErrorState';
import { LoadingState } from '@/shared/ui/loading-state/LoadingState';
import { renderWithProviders } from '@/tests/renderWithProviders';

describe('LoadingState', () => {
  it('renders a loading indicator', () => {
    renderWithProviders(<LoadingState />);

    expect(screen.getByRole('progressbar')).toBeInTheDocument();

    expect(screen.getByText('Завантаження...')).toBeInTheDocument();
  });

  it('renders a custom loading message', () => {
    renderWithProviders(<LoadingState message="Loading tracks" />);

    expect(screen.getByText('Loading tracks')).toBeInTheDocument();
  });
});

describe('ErrorState', () => {
  it('renders a default error message', () => {
    renderWithProviders(<ErrorState />);

    expect(screen.getByText('Сталася помилка')).toBeInTheDocument();
  });

  it('renders a custom error message', () => {
    renderWithProviders(<ErrorState message="Network error" />);

    expect(screen.getByText('Network error')).toBeInTheDocument();
  });

  it('does not render a retry button without a handler', () => {
    renderWithProviders(<ErrorState />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('calls the retry handler', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    renderWithProviders(<ErrorState onRetry={onRetry} />);

    await user.click(
      screen.getByRole('button', {
        name: 'Спробувати ще раз',
      }),
    );

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('EmptyState', () => {
  it('renders a default empty message', () => {
    renderWithProviders(<EmptyState />);

    expect(screen.getByText('Немає даних')).toBeInTheDocument();
  });

  it('renders a custom empty message', () => {
    renderWithProviders(<EmptyState message="No tracks" />);

    expect(screen.getByText('No tracks')).toBeInTheDocument();
  });

  it('renders a custom action', () => {
    renderWithProviders(<EmptyState action={<button>Create playlist</button>} />);

    expect(
      screen.getByRole('button', {
        name: 'Create playlist',
      }),
    ).toBeInTheDocument();
  });
});
