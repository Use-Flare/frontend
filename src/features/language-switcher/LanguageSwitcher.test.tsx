import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { App } from '@/app/App';
import { LANGUAGE_STORAGE_KEY } from '@/shared/config/i18n';
import { renderWithProviders } from '@/tests/renderWithProviders';

describe('Language switching', () => {
  it('renders Ukrainian translations', () => {
    renderWithProviders(<App />);

    expect(screen.getByText('Музична стримінгова платформа')).toBeInTheDocument();
  });

  it('switches the interface to English', async () => {
    const user = userEvent.setup();

    renderWithProviders(<App />);

    await user.click(screen.getByRole('button', { name: 'English' }));

    expect(await screen.findByText('Music streaming platform')).toBeInTheDocument();
  });

  it('switches back to Ukrainian', async () => {
    const user = userEvent.setup();

    renderWithProviders(<App />);

    await user.click(screen.getByRole('button', { name: 'English' }));

    await screen.findByText('Music streaming platform');

    await user.click(screen.getByRole('button', { name: 'Українська' }));

    expect(await screen.findByText('Музична стримінгова платформа')).toBeInTheDocument();
  });

  it('saves the selected language to localStorage', async () => {
    const user = userEvent.setup();

    renderWithProviders(<App />);

    await user.click(screen.getByRole('button', { name: 'English' }));

    await waitFor(() => {
      expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
    });
  });

  it('updates the HTML language attribute', async () => {
    const user = userEvent.setup();

    renderWithProviders(<App />);

    await user.click(screen.getByRole('button', { name: 'English' }));

    await waitFor(() => {
      expect(document.documentElement.lang).toBe('en');
    });
  });

  it('translates the 404 page', async () => {
    const user = userEvent.setup();

    renderWithProviders(<App />, {
      route: '/unknown-page',
    });

    await user.click(screen.getByRole('button', { name: 'English' }));

    expect(await screen.findByText('Page not found')).toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Back to home' })).toBeInTheDocument();
  });

  it('keeps the active language when selected again', async () => {
    const user = userEvent.setup();

    renderWithProviders(<App />);

    const ukrainianButton = screen.getByRole('button', {
      name: 'Українська',
    });

    expect(ukrainianButton).toHaveAttribute('aria-pressed', 'true');

    await user.click(ukrainianButton);

    expect(ukrainianButton).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Музична стримінгова платформа')).toBeInTheDocument();
  });
});
