import crypto from 'node:crypto';

export interface GeneratedTicketCredentials {
  rawToken: string;
  tokenHash: string;
  ticketCode: string;
}

/**
 * Computes the SHA-256 hex digest of a raw ticket token for safe database storage.
 */
export function hashTicketToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Generates a short, non-sequential human-readable ticket identifier.
 */
export function generateTicketCode(): string {
  return `TKT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

/**
 * Generates a cryptographically secure random ticket token and its SHA-256 hash.
 * Only the hash is stored in PostgreSQL; the raw token is returned once for QR rendering.
 */
export function generateSecureTicketCredentials(): GeneratedTicketCredentials {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  return {
    rawToken,
    tokenHash: hashTicketToken(rawToken),
    ticketCode: generateTicketCode(),
  };
}
