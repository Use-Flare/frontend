import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { App } from '@/app/App';
import { APP_NAME } from '@/shared/constants/app';

function renderApp(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('App routing', () => {
  it('renders the home page', () => {
    renderApp('/');

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: APP_NAME,
      }),
    ).toBeInTheDocument();
  });

  it('renders the 404 page for an unknown route', () => {
    renderApp('/unknown-page');

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: '404',
      }),
    ).toBeInTheDocument();
  });

  it('navigates back to the home page', async () => {
    const user = userEvent.setup();

    renderApp('/unknown-page');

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
