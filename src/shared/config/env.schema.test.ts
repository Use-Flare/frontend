import { describe, expect, it } from 'vitest';

import { envSchema } from '@/shared/config/env.schema';

describe('Environment validation', () => {
  it('accepts the same-origin API proxy', () => {
    expect(envSchema.safeParse({ VITE_API_URL: '/api' }).success).toBe(true);
    expect(envSchema.safeParse({ VITE_API_URL: '/other' }).success).toBe(false);
  });

  it('accepts a valid HTTP API URL', () => {
    const result = envSchema.safeParse({
      VITE_API_URL: 'http://localhost:8000/api',
    });

    expect(result.success).toBe(true);
  });

  it('accepts a valid HTTPS API URL', () => {
    const result = envSchema.safeParse({
      VITE_API_URL: 'https://api.example.com/api',
    });

    expect(result.success).toBe(true);
  });

  it('rejects a missing API URL', () => {
    const result = envSchema.safeParse({});

    expect(result.success).toBe(false);
  });

  it('rejects an empty API URL', () => {
    const result = envSchema.safeParse({
      VITE_API_URL: '',
    });

    expect(result.success).toBe(false);
  });

  it('rejects an invalid API URL', () => {
    const result = envSchema.safeParse({
      VITE_API_URL: 'invalid-url',
    });

    expect(result.success).toBe(false);
  });

  it('rejects unsupported protocols', () => {
    const result = envSchema.safeParse({
      VITE_API_URL: 'ftp://example.com',
    });

    expect(result.success).toBe(false);
  });
});
