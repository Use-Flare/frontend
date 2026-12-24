import { useTheme } from '@mui/material/styles';
import { useQueryClient } from '@tanstack/react-query';
import { render, renderHook, screen } from '@testing-library/react';
import { useTranslation } from 'react-i18next';
import { describe, expect, it } from 'vitest';

import { AppProviders } from '@/app/providers/AppProviders';
import { queryClient } from '@/shared/api/queryClient';

describe('AppProviders', () => {
  it('renders child components', () => {
    render(
      <AppProviders>
        <div>Test application</div>
      </AppProviders>,
    );

    expect(screen.getByText('Test application')).toBeInTheDocument();
  });

  it('provides the application theme', () => {
    const { result } = renderHook(() => useTheme(), {
      wrapper: AppProviders,
    });

    expect(result.current.palette.mode).toBe('dark');
  });

  it('provides the application QueryClient', () => {
    const { result } = renderHook(() => useQueryClient(), {
      wrapper: AppProviders,
    });

    expect(result.current).toBe(queryClient);
  });

  it('provides working translations', () => {
    const { result } = renderHook(() => useTranslation(), {
      wrapper: AppProviders,
    });

    expect(result.current.i18n.isInitialized).toBe(true);

    expect(result.current.i18n.resolvedLanguage).toBe('uk');

    expect(result.current.t('home.subtitle')).toBe('Музична стримінгова платформа');

    expect(result.current.t('home.subtitle', { lng: 'en' })).toBe('Music streaming platform');
  });
});
