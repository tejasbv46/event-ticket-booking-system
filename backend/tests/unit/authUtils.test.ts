import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env';
import { signToken, verifyToken } from '../../src/utils/jwt';
import { comparePassword, hashPassword } from '../../src/utils/password';

describe('Authentication Utilities', () => {
  describe('Environment JWT configuration', () => {
    it('requires JWT_SECRET to be configured and at least 16 characters', () => {
      expect(() =>
        parseEnv({
          DATABASE_URL: 'postgresql://postgres:pass@localhost:5432/db',
          JWT_SECRET: '',
        })
      ).toThrow();

      expect(() =>
        parseEnv({
          DATABASE_URL: 'postgresql://postgres:pass@localhost:5432/db',
          JWT_SECRET: 'short',
        })
      ).toThrow();
    });

    it('accepts a valid environment configuration', () => {
      const parsed = parseEnv({
        DATABASE_URL: 'postgresql://postgres:pass@localhost:5432/db',
        JWT_SECRET: 'a-very-secure-jwt-secret-key-for-testing',
        JWT_EXPIRES_IN: '2h',
      });

      expect(parsed.JWT_SECRET).toBe('a-very-secure-jwt-secret-key-for-testing');
      expect(parsed.JWT_EXPIRES_IN).toBe('2h');
    });
  });

  describe('Password hashing (bcrypt)', () => {
    it('hashes a password and never returns plaintext', async () => {
      const plain = 'SuperSecret123!';
      const hash1 = await hashPassword(plain);
      const hash2 = await hashPassword(plain);

      expect(hash1).not.toBe(plain);
      expect(hash1.startsWith('$2')).toBe(true);
      expect(hash1).not.toBe(hash2);
    });

    it('verifies matching passwords and rejects non-matching passwords', async () => {
      const plain = 'SuperSecret123!';
      const hash = await hashPassword(plain);

      expect(await comparePassword(plain, hash)).toBe(true);
      expect(await comparePassword('WrongPassword123!', hash)).toBe(false);
    });
  });

  describe('JWT signing and verification', () => {
    it('signs and verifies a valid token payload', () => {
      const payload = {
        userId: 'user-123',
        email: 'alice@example.com',
        role: 'USER' as const,
      };

      const token = signToken(payload);
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3);

      const decoded = verifyToken(token);
      expect(decoded.userId).toBe(payload.userId);
      expect(decoded.email).toBe(payload.email);
      expect(decoded.role).toBe(payload.role);
    });

    it('rejects a tampered or malformed token', () => {
      const token = signToken({
        userId: 'user-123',
        email: 'alice@example.com',
        role: 'USER',
      });

      const tampered = `${token.slice(0, -4)}xxxx`;
      expect(() => verifyToken(tampered)).toThrow();
      expect(() => verifyToken('not-a-jwt')).toThrow();
    });

    it('rejects an expired token', () => {
      const expiredToken = jwt.sign(
        { userId: 'user-123', email: 'alice@example.com', role: 'USER' },
        process.env.JWT_SECRET!,
        { expiresIn: -10 }
      );

      expect(() => verifyToken(expiredToken)).toThrow();
    });
  });
});
