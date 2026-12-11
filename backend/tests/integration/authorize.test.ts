import express from 'express';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/config/prisma';
import { authenticate } from '../../src/middleware/authenticate';
import { authorize } from '../../src/middleware/authorize';
import { errorHandler } from '../../src/middleware/errorHandler';
import { signToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/password';
import { resetTestDatabase } from '../helpers/db';

function createRbacTestApp() {
  const app = express();
  app.get('/admin-only', authenticate, authorize('ADMIN'), (_req, res) => {
    res.status(200).json({ ok: true });
  });
  app.get('/any-role', authenticate, authorize('USER', 'ADMIN'), (_req, res) => {
    res.status(200).json({ ok: true });
  });
  app.get('/direct-authorize', authorize('ADMIN'), (_req, res) => {
    res.status(200).json({ ok: true });
  });
  app.use(errorHandler);
  return app;
}

describe('authorize middleware', () => {
  const app = createRbacTestApp();

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('allows ADMIN users to access ADMIN-only routes', async () => {
    const admin = await prisma.user.create({
      data: {
        name: 'Admin User',
        email: 'admin@example.com',
        passwordHash: await hashPassword('AdminPass123!'),
        role: 'ADMIN',
      },
    });
    const token = signToken({ userId: admin.id, email: admin.email, role: 'ADMIN' });

    const res = await request(app)
      .get('/admin-only')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('rejects regular USER accounts with 403 Forbidden on ADMIN-only routes', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Regular User',
        email: 'user@example.com',
        passwordHash: await hashPassword('UserPass123!'),
        role: 'USER',
      },
    });
    const token = signToken({ userId: user.id, email: user.email, role: 'USER' });

    const res = await request(app)
      .get('/admin-only')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/forbidden|permission/i);
  });

  it('allows multiple specified roles when configured', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Regular User',
        email: 'user@example.com',
        passwordHash: await hashPassword('UserPass123!'),
        role: 'USER',
      },
    });
    const token = signToken({ userId: user.id, email: user.email, role: 'USER' });

    const res = await request(app)
      .get('/any-role')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
  });

  it('rejects unauthenticated requests with 401 when req.user is absent', async () => {
    const res = await request(app).get('/direct-authorize');
    expect(res.status).toBe(401);
  });
});
