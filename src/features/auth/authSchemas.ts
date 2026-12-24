import { z } from 'zod';

export const emailSchema = z.string().trim().max(254).pipe(z.email());
export const passwordSchema = z.string().min(8).max(128);
export const tokenSchema = z.string().regex(/^[0-9a-f]{64}$/i);
export const credentialsSchema = z.object({ email: emailSchema, password: passwordSchema });
export const resetSchema = z.object({ token: tokenSchema, password: passwordSchema });

export const tokensSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: tokenSchema,
  expiresIn: z.number().int().positive(),
});

export const roleSchema = z.enum(['Listener', 'Artist', 'Moderator', 'Admin']);
export const profileSchema = z.object({
  id: z.uuid(),
  email: emailSchema,
  role: roleSchema,
  blocked: z.boolean(),
});

export type Credentials = z.infer<typeof credentialsSchema>;
export type Tokens = z.infer<typeof tokensSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type Role = z.infer<typeof roleSchema>;
