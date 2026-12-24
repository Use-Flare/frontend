import { apiClient } from '@/shared/api/apiClient';
import { profileSchema, tokensSchema } from './authSchemas';
import type { Credentials } from './authSchemas';

const bearer = (accessToken: string) => ({
  headers: { Authorization: `Bearer ${accessToken}` },
});

export const authApi = {
  async register(input: Credentials): Promise<void> {
    await apiClient.post('/auth/register', input);
  },
  async login(input: Credentials) {
    const { data } = await apiClient.post<unknown>('/auth/login', input);
    return tokensSchema.parse(data);
  },
  async refresh(token: string) {
    const { data } = await apiClient.post<unknown>('/auth/refresh', { token });
    return tokensSchema.parse(data);
  },
  async logout(accessToken: string): Promise<void> {
    await apiClient.post('/auth/logout', undefined, bearer(accessToken));
  },
  async me(accessToken: string) {
    const { data } = await apiClient.get<unknown>('/auth/me', bearer(accessToken));
    return profileSchema.parse(data);
  },
  async resend(email: string): Promise<void> {
    await apiClient.post('/auth/resend', { email });
  },
  async confirm(token: string): Promise<void> {
    await apiClient.post('/auth/confirm', { token });
  },
  async forgot(email: string): Promise<void> {
    await apiClient.post('/auth/forgot', { email });
  },
  async reset(token: string, password: string): Promise<void> {
    await apiClient.post('/auth/reset', { token, password });
  },
};
