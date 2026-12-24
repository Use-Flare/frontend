import axios from 'axios';

export type ApiErrorKey =
  | 'errors.network'
  | 'errors.timeout'
  | 'errors.badRequest'
  | 'errors.unauthorized'
  | 'errors.forbidden'
  | 'errors.notFound'
  | 'errors.conflict'
  | 'errors.validation'
  | 'errors.tooManyRequests'
  | 'errors.server'
  | 'errors.unknown';

export function getApiErrorKey(error: unknown): ApiErrorKey {
  if (!axios.isAxiosError(error)) {
    return 'errors.unknown';
  }

  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return 'errors.timeout';
  }

  if (!error.response) {
    return error.code === 'ERR_NETWORK' ? 'errors.network' : 'errors.unknown';
  }

  const status = error.response.status;

  switch (status) {
    case 400:
      return 'errors.badRequest';

    case 401:
      return 'errors.unauthorized';

    case 403:
      return 'errors.forbidden';

    case 404:
      return 'errors.notFound';

    case 409:
      return 'errors.conflict';

    case 422:
      return 'errors.validation';

    case 429:
      return 'errors.tooManyRequests';

    default:
      return status >= 500 && status < 600 ? 'errors.server' : 'errors.unknown';
  }
}
