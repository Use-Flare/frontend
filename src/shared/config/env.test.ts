import { afterEach, describe, expect, it, vi } from 'vitest';

describe('Environment configuration', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('throws an error for an invalid API URL', async () => {
    vi.resetModules();

    vi.stubEnv('VITE_API_URL', 'invalid-url');

    await expect(import('@/shared/config/env')).rejects.toThrow('Invalid VITE_API_URL');
  });

  it('removes trailing slashes from the API URL', async () => {
    vi.resetModules();

    vi.stubEnv('VITE_API_URL', 'http://localhost:8000/api///');

    const { env } = await import('@/shared/config/env');

    expect(env.apiUrl).toBe('http://localhost:8000/api');
  });

  it('accepts a valid API URL', async () => {
    vi.resetModules();

    vi.stubEnv('VITE_API_URL', 'https://api.example.com');

    const { env } = await import('@/shared/config/env');

    expect(env.apiUrl).toBe('https://api.example.com');
  });
});
