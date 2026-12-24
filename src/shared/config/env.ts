import { envSchema } from '@/shared/config/env.schema';

const result = envSchema.safeParse({
  VITE_API_URL: import.meta.env.VITE_API_URL,
});

if (!result.success) {
  throw new Error('Invalid VITE_API_URL. Check your .env configuration.');
}

export const env = {
  apiUrl: result.data.VITE_API_URL.replace(/\/+$/, ''),
  isDevelopment: import.meta.env.DEV,
  isProduction: import.meta.env.PROD,
} as const;
