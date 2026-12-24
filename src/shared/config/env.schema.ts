import { z } from 'zod';

export const envSchema = z.object({
  VITE_API_URL: z
    .string()
    .trim()
    .pipe(z.union([z.literal('/api'), z.url({ protocol: /^https?$/ })])),
});

export type Environment = z.infer<typeof envSchema>;
