import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { env } from '../../src/config/env';
import { prisma } from '../../src/config/prisma';
import { authenticate } from '../../src/middleware/authenticate';
import { errorHandler } from '../../src/middleware/errorHandler';
import { signToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/password';
import { resetTestDatabase } from '../helpers/db';

function createProtectedTestApp() {
  const app = express();
  app.get('/protected', authenticate, (req, res) => {
    res.status(200).json({ user: req.user });
  });
  app.use(errorHandler);
  return app;
}

describe('authenticate middleware', () => {
  const app = createProtectedTestApp();

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('attaches authenticated user to req.user when token is valid', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Alice',
        email: 'alice@example.com',
        passwordHash: await hashPassword('Password123!'),
        role: 'USER',
      },
    });

    const token = signToken({ userId: user.id, email: user.email, role: user.role });

    const res = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      id: user.id,
      email: user.email,
      role: 'USER',
    });
  });

  it('rejects missing Authorization header with 401', async () => {
    const res = await request(app).get('/protected');
    expect(res.status).toBe(401);
  });

  it('rejects malformed Authorization headers with 401', async () => {
    for (const header of ['InvalidHeader', 'Bearer', 'Bearer ', 'Basic abc123']) {
      const res = await request(app).get('/protected').set('Authorization', header);
      expect(res.status).toBe(401);
    }
  });

  it('rejects invalid or tampered JWT with 401', async () => {
    const res = await request(app)
      .get('/protected')
      .set('Authorization', 'Bearer not.a.valid.jwt');

    expect(res.status).toBe(401);
  });

  it('rejects expired JWT with 401', async () => {
    const expired = jwt.sign(
      { userId: 'some-id', email: 'alice@example.com', role: 'USER' },
      env.JWT_SECRET,
      { expiresIn: -10 }
    );

    const res = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${expired}`);

    expect(res.status).toBe(401);
  });

  it('rejects valid JWT when user no longer exists in database with 401', async () => {
    const token = signToken({
      userId: '00000000-0000-0000-0000-000000000000',
      email: 'deleted@example.com',
      role: 'USER',
    });

    const res = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(401);
  });
});
