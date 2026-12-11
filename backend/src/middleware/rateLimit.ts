import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env';

/**
 * Limits how frequently a user can reissue QR ticket tokens to prevent abuse.
 * Runs after `authenticate`, keying on authenticated user ID.
 */
export const ticketReissueRateLimiter = rateLimit({
  windowMs: env.TICKET_REISSUE_RATE_LIMIT_WINDOW_MS,
  limit: env.TICKET_REISSUE_RATE_LIMIT_MAX,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? 'anonymous',
  validate: { keyGeneratorIpFallback: false },
  handler: (_req, res) => {
    res.status(429).json({
      message: 'Too many ticket reissue requests. Please wait before requesting another QR pass.',
    });
  },
});
