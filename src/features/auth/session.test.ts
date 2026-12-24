import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { authApi } from './authApi';
import type { Profile, Tokens } from './authSchemas';

vi.mock('./authApi', () => ({
  authApi: { login: vi.fn(), refresh: vi.fn(), me: vi.fn(), logout: vi.fn() },
}));

const profile: Profile = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  email: 'listener@example.org',
  role: 'Listener',
  blocked: false,
};
const first: Tokens = { accessToken: 'access-1', refreshToken: 'a'.repeat(64), expiresIn: 900 };
const second: Tokens = { accessToken: 'access-2', refreshToken: 'b'.repeat(64), expiresIn: 900 };
const credentials = { email: profile.email, password: 'TestPass123' };

function httpError(status: number) {
  return new AxiosError('HTTP error', undefined, undefined, undefined, {
    status,
    statusText: 'Error',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  });
}

describe('Auth session', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.removeItem('flare-refresh-token');
    vi.resetModules();
    vi.resetAllMocks();
    vi.mocked(authApi.login).mockResolvedValue(first);
    vi.mocked(authApi.refresh).mockResolvedValue(second);
    vi.mocked(authApi.me).mockResolvedValue(profile);
    vi.mocked(authApi.logout).mockResolvedValue(undefined);
  });

  it('stores the refresh token only for the current browser session and loads the profile', async () => {
    const { login, useSessionStore, REFRESH_STORAGE_KEY } = await import('./session');
    await login(credentials);
    expect(authApi.login).toHaveBeenCalledWith(credentials);
    expect(authApi.me).toHaveBeenCalledWith(first.accessToken);
    expect(useSessionStore.getState()).toEqual({ status: 'authenticated', profile });
    expect(sessionStorage.getItem(REFRESH_STORAGE_KEY)).toBe(first.refreshToken);
    expect(localStorage.getItem(REFRESH_STORAGE_KEY)).toBeNull();
    expect(Object.values(sessionStorage)).not.toContain(first.accessToken);
  });

  it('restores a session and rotates the saved token once', async () => {
    sessionStorage.setItem('flare-refresh-token', first.refreshToken);
    const { restoreSession, useSessionStore, REFRESH_STORAGE_KEY } = await import('./session');
    await Promise.all([restoreSession(), restoreSession()]);
    expect(authApi.refresh).toHaveBeenCalledTimes(1);
    expect(authApi.refresh).toHaveBeenCalledWith(first.refreshToken);
    expect(sessionStorage.getItem(REFRESH_STORAGE_KEY)).toBe(second.refreshToken);
    expect(useSessionStore.getState().profile).toEqual(profile);
  });

  it('rejects login when the API returns 403', async () => {
    const { login, useSessionStore } = await import('./session');
    vi.mocked(authApi.login).mockRejectedValueOnce(httpError(403));
    await expect(login(credentials)).rejects.toMatchObject({ response: { status: 403 } });
    expect(useSessionStore.getState().status).toBe('anonymous');
    expect(authApi.refresh).not.toHaveBeenCalled();
  });

  it('refreshes on 401, coalesces concurrent refreshes and retries using the new access token', async () => {
    const { login, withSession, useSessionStore } = await import('./session');
    await login(credentials);
    vi.mocked(authApi.me).mockResolvedValue({ ...profile, role: 'Artist' });
    const request = vi.fn(async (token: string) => {
      if (token === first.accessToken) throw httpError(401);
      return token;
    });
    expect(await Promise.all([withSession(request), withSession(request)])).toEqual([
      second.accessToken,
      second.accessToken,
    ]);
    expect(authApi.refresh).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledTimes(4);
    expect(useSessionStore.getState().profile?.role).toBe('Artist');
  });

  it('does not refresh on 403', async () => {
    const { login, withSession } = await import('./session');
    await login(credentials);
    await expect(
      withSession(async () => {
        throw httpError(403);
      }),
    ).rejects.toMatchObject({
      response: { status: 403 },
    });
    expect(authApi.refresh).not.toHaveBeenCalled();
  });

  it('clears the session after refresh rejection', async () => {
    const { login, withSession, useSessionStore, REFRESH_STORAGE_KEY } = await import('./session');
    await login(credentials);
    vi.mocked(authApi.refresh).mockRejectedValueOnce(httpError(401));
    await expect(
      withSession(async () => {
        throw httpError(401);
      }),
    ).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(useSessionStore.getState().status).toBe('anonymous');
    expect(sessionStorage.getItem(REFRESH_STORAGE_KEY)).toBeNull();
  });

  it('retries a protected request at most once', async () => {
    const { login, withSession, useSessionStore } = await import('./session');
    await login(credentials);
    const request = vi.fn(async () => {
      throw httpError(401);
    });
    await expect(withSession(request)).rejects.toMatchObject({ response: { status: 401 } });
    expect(request).toHaveBeenCalledTimes(2);
    expect(authApi.refresh).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().status).toBe('anonymous');
  });

  it('reports an unavailable restored session on network failure then allows a retry', async () => {
    sessionStorage.setItem('flare-refresh-token', first.refreshToken);
    const { restoreSession, useSessionStore } = await import('./session');
    vi.mocked(authApi.refresh).mockRejectedValueOnce(new AxiosError('Offline', 'ERR_NETWORK'));
    await restoreSession();
    expect(useSessionStore.getState().status).toBe('unavailable');
    expect(sessionStorage.getItem('flare-refresh-token')).toBe(first.refreshToken);
    await restoreSession();
    expect(useSessionStore.getState().status).toBe('authenticated');
  });

  it('revokes the server session and clears local state', async () => {
    const { login, logout, useSessionStore, REFRESH_STORAGE_KEY } = await import('./session');
    await login(credentials);
    await logout();
    expect(authApi.logout).toHaveBeenCalledWith(first.accessToken);
    expect(useSessionStore.getState().status).toBe('anonymous');
    expect(sessionStorage.getItem(REFRESH_STORAGE_KEY)).toBeNull();
  });

  it('clears local state even if the server is unreachable during logout', async () => {
    const { login, logout, useSessionStore, REFRESH_STORAGE_KEY } = await import('./session');
    await login(credentials);
    vi.mocked(authApi.logout).mockRejectedValueOnce(new AxiosError('Offline', 'ERR_NETWORK'));
    await expect(logout()).rejects.toThrow('Offline');
    expect(useSessionStore.getState().status).toBe('anonymous');
    expect(sessionStorage.getItem(REFRESH_STORAGE_KEY)).toBeNull();
  });

  it('rejects blocked profiles', async () => {
    const { login, useSessionStore } = await import('./session');
    vi.mocked(authApi.me).mockResolvedValueOnce({ ...profile, blocked: true });
    await expect(login(credentials)).rejects.toThrow('Blocked profile');
    expect(useSessionStore.getState().status).toBe('anonymous');
  });
});
