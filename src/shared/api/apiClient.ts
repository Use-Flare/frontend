import axios from 'axios';

import { env } from '@/shared/config/env';

export const apiClient = axios.create({
  baseURL: env.apiUrl,

  timeout: 15000,

  headers: {
    Accept: 'application/json',
  },
});
