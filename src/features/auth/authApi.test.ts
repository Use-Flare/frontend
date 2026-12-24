import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AxiosAdapter } from 'axios';

import { apiClient } from '@/shared/api/apiClient';
import { authApi } from './authApi';
import { credentialsSchema, profileSchema, tokenSchema } from './authSchemas';

const originalAdapter = apiClient.defaults.adapter;
const token = 'c'.repeat(64);
const tokens = { accessToken: 'access', refreshToken: token, expiresIn: 900 };
const profile = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  role: 'Listener',
  email: 'test@example.org',
  blocked: false,
};
const credentials = { email: profile.email, password: 'TestPass123' };

function mockAdapter() {
  const calls: { url?: string; method?: string; body: unknown; auth: unknown }[] = [];
  apiClient.defaults.adapter = (async (config) => {
    calls.push({
      url: config.url,
      method: config.method,
      body: typeof config.data === 'string' ? JSON.parse(config.data) : config.data,
      auth: config.headers.get('Authorization'),
    });
    const data =
      config.url === '/auth/me'
        ? profile
        : ['/auth/login', '/auth/refresh'].includes(config.url ?? '')
          ? tokens
          : undefined;
    return { data, status: data ? 200 : 204, statusText: 'OK', headers: {}, config };
  }) satisfies AxiosAdapter;
  return calls;
}

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

describe('Auth API contract', () => {
  it('sends exactly the documented paths, DTOs and Bearer headers', async () => {
    const calls = mockAdapter();
    await authApi.register(credentials);
    expect(await authApi.login(credentials)).toEqual(tokens);
    expect(await authApi.refresh(token)).toEqual(tokens);
    await authApi.confirm(token);
    await authApi.resend(credentials.email);
    await authApi.forgot(credentials.email);
    await authApi.reset(token, credentials.password);
    expect(await authApi.me(tokens.accessToken)).toEqual(profile);
    await authApi.logout(tokens.accessToken);

    expect(calls.map(({ url, method, body }) => [url, method, body])).toEqual([
      ['/auth/register', 'post', credentials],
      ['/auth/login', 'post', credentials],
      ['/auth/refresh', 'post', { token }],
      ['/auth/confirm', 'post', { token }],
      ['/auth/resend', 'post', { email: credentials.email }],
      ['/auth/forgot', 'post', { email: credentials.email }],
      ['/auth/reset', 'post', { token, password: credentials.password }],
      ['/auth/me', 'get', undefined],
      ['/auth/logout', 'post', undefined],
    ]);
    expect(calls.filter((call) => call.auth).map((call) => call.url)).toEqual([
      '/auth/me',
      '/auth/logout',
    ]);
    expect(calls.at(-1)?.auth).toBe('Bearer access');
  });

  it('rejects malformed or unknown privileged profile data', () => {
    expect(profileSchema.safeParse({ ...profile, role: 'Owner' }).success).toBe(false);
    expect(profileSchema.safeParse({ ...profile, blocked: 'false' }).success).toBe(false);
  });

  it('validates credentials and confirmation tokens', () => {
    expect(credentialsSchema.safeParse(credentials).success).toBe(true);
    expect(credentialsSchema.safeParse({ ...credentials, email: 'invalid' }).success).toBe(false);
    expect(credentialsSchema.safeParse({ ...credentials, password: 'short' }).success).toBe(false);
    expect(credentialsSchema.safeParse({ ...credentials, password: 'p'.repeat(129) }).success).toBe(
      false,
    );
    expect(tokenSchema.safeParse(token).success).toBe(true);
    expect(tokenSchema.safeParse('not-a-token').success).toBe(false);
  });
});
