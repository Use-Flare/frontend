import { describe, expect, it } from 'vitest';

import { apiClient } from '@/shared/api/apiClient';
import { env } from '@/shared/config/env';

describe('API client configuration', () => {
  it('uses the configured API URL', () => {
    expect(apiClient.defaults.baseURL).toBe(env.apiUrl);
  });

  it('uses a 15 second timeout', () => {
    expect(apiClient.defaults.timeout).toBe(15000);
  });

  it('builds the correct request URL', () => {
    const url = apiClient.getUri({
      url: '/tracks',
    });

    expect(url).toBe(`${env.apiUrl}/tracks`);
  });
});
