import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';

import { getApiErrorKey } from '@/shared/api/apiError';

function createHttpError(status: number) {
  const error = new AxiosError('Request failed');

  error.response = {
    status,
    statusText: 'Request failed',
    data: {},
    headers: {},
    config: {
      headers: new AxiosHeaders(),
    },
  };

  return error;
}

describe('API error handling', () => {
  it.each([
    [400, 'errors.badRequest'],
    [401, 'errors.unauthorized'],
    [403, 'errors.forbidden'],
    [404, 'errors.notFound'],
    [409, 'errors.conflict'],
    [422, 'errors.validation'],
    [429, 'errors.tooManyRequests'],
    [500, 'errors.server'],
    [502, 'errors.server'],
    [503, 'errors.server'],
    [418, 'errors.unknown'],
  ] as const)('maps HTTP status %i to %s', (status, expected) => {
    const error = createHttpError(status);

    expect(getApiErrorKey(error)).toBe(expected);
  });

  it('handles network errors', () => {
    const error = new AxiosError('Network Error', 'ERR_NETWORK');

    expect(getApiErrorKey(error)).toBe('errors.network');
  });

  it('handles request timeouts', () => {
    const error = new AxiosError('Timeout', 'ECONNABORTED');

    expect(getApiErrorKey(error)).toBe('errors.timeout');
  });

  it('handles ETIMEDOUT errors', () => {
    const error = new AxiosError('Timeout', 'ETIMEDOUT');

    expect(getApiErrorKey(error)).toBe('errors.timeout');
  });

  it('handles unknown Axios errors', () => {
    const error = new AxiosError('Unknown error');

    expect(getApiErrorKey(error)).toBe('errors.unknown');
  });

  it('handles non-Axios errors', () => {
    const error = new Error('Unexpected error');

    expect(getApiErrorKey(error)).toBe('errors.unknown');
  });
});
