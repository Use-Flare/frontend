import axios from 'axios';
import { create } from 'zustand';
import { queryClient } from '@/shared/api/queryClient';

import { authApi } from './authApi';
import type { Credentials, Profile, Tokens } from './authSchemas';

export const REFRESH_STORAGE_KEY = 'flare-refresh-token';

type SessionStatus = 'checking' | 'anonymous' | 'authenticated' | 'unavailable';

interface SessionState {
  status: SessionStatus;
  profile: Profile | null;
}

function readRefreshToken() {
  try {
    return sessionStorage.getItem(REFRESH_STORAGE_KEY);
  } catch {
    return null;
  }
}

function persistRefreshToken(token: string | null) {
  // Storage may be disabled. In that case the session works in memory.
  try {
    if (token) sessionStorage.setItem(REFRESH_STORAGE_KEY, token);
    else sessionStorage.removeItem(REFRESH_STORAGE_KEY);
  } catch {
    // No persistent session is available.
  }
}

let accessToken: string | null = null;
let refreshToken = readRefreshToken();
let expiresAt = 0;
let version = 0;
let refreshInFlight: Promise<string> | null = null;
let restoreInFlight: Promise<void> | null = null;

export const useSessionStore = create<SessionState>(() => ({
  status: refreshToken ? 'checking' : 'anonymous',
  profile: null,
}));

function clearSession() {
  version += 1;
  accessToken = null;
  refreshToken = null;
  expiresAt = 0;
  refreshInFlight = null;
  restoreInFlight = null;
  persistRefreshToken(null);
  queryClient.clear();
  useSessionStore.setState({ status: 'anonymous', profile: null });
}

function assertVersion(expected: number) {
  if (version !== expected) throw new Error('Session changed');
}

function acceptTokens(tokens: Tokens, expected: number) {
  assertVersion(expected);
  accessToken = tokens.accessToken;
  refreshToken = tokens.refreshToken;
  expiresAt = Date.now() + tokens.expiresIn * 1000;
  persistRefreshToken(refreshToken);
  return accessToken;
}

function isRejected(error: unknown) {
  return axios.isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0);
}

function refreshAccess(expected: number): Promise<string> {
  assertVersion(expected);
  if (refreshInFlight) return refreshInFlight;
  const token = refreshToken;
  if (!token) return Promise.reject(new Error('No refresh token'));

  const pending = authApi
    .refresh(token)
    .then(async (tokens) => {
      const refreshed = acceptTokens(tokens, expected);
      // Refresh may change a role. Do not retain a stale privileged profile.
      if (useSessionStore.getState().status === 'authenticated') {
        try {
          const profile = await authApi.me(refreshed);
          assertVersion(expected);
          if (profile.blocked) {
            clearSession();
            throw new Error('Blocked profile');
          }
          useSessionStore.setState({ profile });
        } catch (error) {
          if (version === expected && !isRejected(error)) {
            useSessionStore.setState({ status: 'unavailable', profile: null });
          }
          throw error;
        }
      }
      return refreshed;
    })
    .catch((error: unknown) => {
      if (version === expected && isRejected(error)) clearSession();
      throw error;
    })
    .finally(() => {
      if (refreshInFlight === pending) refreshInFlight = null;
    });
  refreshInFlight = pending;
  return pending;
}

/** Use for protected API calls. Concurrent requests share one token rotation. */
export async function withSession<T>(request: (token: string) => Promise<T>): Promise<T> {
  const expected = version;
  const token = accessToken && Date.now() < expiresAt ? accessToken : await refreshAccess(expected);
  assertVersion(expected);

  try {
    const result = await request(token);
    assertVersion(expected);
    return result;
  } catch (error) {
    assertVersion(expected);
    // A genuine authorization failure (403) must never be retried.
    if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error;
  }

  const nextToken =
    accessToken && accessToken !== token ? accessToken : await refreshAccess(expected);
  assertVersion(expected);
  try {
    const result = await request(nextToken);
    assertVersion(expected);
    return result;
  } catch (error) {
    if (
      version === expected &&
      isRejected(error) &&
      axios.isAxiosError(error) &&
      error.response?.status === 401
    )
      clearSession();
    throw error;
  }
}

async function loadProfile(expected: number) {
  const profile = await withSession(authApi.me);
  assertVersion(expected);
  if (profile.blocked) {
    clearSession();
    throw new Error('Blocked profile');
  }
  useSessionStore.setState({ status: 'authenticated', profile });
  return profile;
}

export async function login(input: Credentials) {
  clearSession();
  const expected = version;
  try {
    acceptTokens(await authApi.login(input), expected);
    return await loadProfile(expected);
  } catch (error) {
    if (version === expected) clearSession();
    throw error;
  }
}

export function restoreSession(): Promise<void> {
  if (restoreInFlight) return restoreInFlight;
  if (!refreshToken || useSessionStore.getState().status === 'authenticated') {
    return Promise.resolve();
  }
  const expected = version;
  useSessionStore.setState({ status: 'checking', profile: null });
  const pending = loadProfile(expected)
    .then(() => undefined)
    .catch((error: unknown) => {
      if (expected !== version) return;
      if (isRejected(error)) clearSession();
      else useSessionStore.setState({ status: 'unavailable', profile: null });
    })
    .finally(() => {
      if (restoreInFlight === pending) restoreInFlight = null;
    });
  restoreInFlight = pending;
  return pending;
}

export async function logout() {
  const expected = version;
  try {
    if (refreshToken) await withSession(authApi.logout);
  } finally {
    if (expected === version) clearSession();
  }
}
