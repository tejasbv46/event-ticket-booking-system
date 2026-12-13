import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  TEST_DATABASE_URL: z.string().optional(),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().min(1).default('1d'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  ADMIN_NAME: z.string().min(1).optional(),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(8).optional(),
  TICKET_REISSUE_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  TICKET_REISSUE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  PAYMENT_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  PAYMENT_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  TICKET_CHECKIN_EARLY_HOURS: z.coerce.number().nonnegative().default(6),
  TICKET_CHECKIN_LATE_HOURS: z.coerce.number().nonnegative().default(24),
  MOCK_PAYMENT_DELAY_MS: z.coerce.number().int().min(0).max(10_000).default(500),
});

export type EnvConfig = z.infer<typeof envSchema>;

/**
 * Splits a comma-separated CLIENT_ORIGIN list into normalized origin URLs,
 * trimming whitespace, removing trailing slashes, and ignoring wildcards.
 */
export function parseAllowedOrigins(rawOrigin: string): string[] {
  return rawOrigin
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin.length > 0 && origin !== '*');
}

/**
 * Parses and validates environment variables. Throws on missing or invalid values
 * so misconfiguration fails fast at startup rather than mid-request.
 */
export function parseEnv(rawEnv: Record<string, string | undefined>): EnvConfig {
  const effectiveEnv = { ...rawEnv };

  if (effectiveEnv.NODE_ENV === 'test' && effectiveEnv.TEST_DATABASE_URL) {
    effectiveEnv.DATABASE_URL = effectiveEnv.TEST_DATABASE_URL;
  }

  const parsed = envSchema.safeParse(effectiveEnv);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration: ${JSON.stringify(parsed.error.flatten().fieldErrors)}`);
  }

  return parsed.data;
}

export const env = parseEnv(process.env);
