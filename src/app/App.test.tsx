import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { App } from '@/app/App';
import { APP_NAME } from '@/shared/constants/app';
import { renderWithProviders } from '@/tests/renderWithProviders';

describe('App routing', () => {
  it('renders the home page', () => {
    renderWithProviders(<App />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: APP_NAME,
      }),
    ).toBeInTheDocument();
  });

  it('renders the 404 page for an unknown route', () => {
    renderWithProviders(<App />, {
      route: '/unknown-page',
    });

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: '404',
      }),
    ).toBeInTheDocument();
  });

  it('navigates back to the home page', async () => {
    const user = userEvent.setup();

    renderWithProviders(<App />, {
      route: '/unknown-page',
    });

    await user.click(
      screen.getByRole('link', {
        name: 'На головну',
      }),
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: APP_NAME,
      }),
    ).toBeInTheDocument();
  });
});
