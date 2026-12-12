import { Request } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env';

interface RateLimiterOptions {
  windowMs: number;
  limit: number;
  message: string;
  keyByUser?: boolean;
}

/**
 * Factory for draft-8 standardized JSON rate limiters across sensitive API routes.
 */
function createRateLimiter({ windowMs, limit, message, keyByUser = false }: RateLimiterOptions) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    ...(keyByUser
      ? {
          keyGenerator: (req: Request) => req.user?.id ?? 'anonymous',
          validate: { keyGeneratorIpFallback: false },
        }
      : {}),
    handler: (_req, res) => {
      res.status(429).json({ message });
    },
  });
}

/**
 * Limits how frequently a user can reissue QR ticket tokens to prevent abuse.
 * Runs after `authenticate`, keying on authenticated user ID.
 */
export const ticketReissueRateLimiter = createRateLimiter({
  windowMs: env.TICKET_REISSUE_RATE_LIMIT_WINDOW_MS,
  limit: env.TICKET_REISSUE_RATE_LIMIT_MAX,
  keyByUser: true,
  message: 'Too many ticket reissue requests. Please wait before requesting another QR pass.',
});

/**
 * Protects registration and login endpoints from credential stuffing and signup bursts.
 */
export const authRateLimiter = createRateLimiter({
  windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
  limit: env.AUTH_RATE_LIMIT_MAX,
  message: 'Too many authentication attempts. Please try again later.',
});

/**
 * Protects mock payment attempt/confirm/history endpoints per authenticated user.
 * Runs after `authenticate`, keying on authenticated user ID.
 */
export const paymentRateLimiter = createRateLimiter({
  windowMs: env.PAYMENT_RATE_LIMIT_WINDOW_MS,
  limit: env.PAYMENT_RATE_LIMIT_MAX,
  keyByUser: true,
  message: 'Too many payment requests. Please wait before submitting another transaction.',
});
