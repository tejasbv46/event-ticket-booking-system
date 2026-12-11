import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { verifyToken } from '../../src/utils/jwt';
import { resetTestDatabase } from '../helpers/db';

const app = createApp();

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await resetTestDatabase();
    await request(app).post('/api/auth/register').send({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'Password123!',
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('logs in with valid credentials and returns a signed JWT and safe user profile', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: '  ALICE@example.com ',
      password: 'Password123!',
    });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeTypeOf('string');
    expect(res.body.user).toMatchObject({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: 'USER',
    });
    expect(res.body.user.passwordHash).toBeUndefined();

    const payload = verifyToken(res.body.token);
    expect(payload.userId).toBe(res.body.user.id);
    expect(payload.email).toBe('alice@example.com');
    expect(payload.role).toBe('USER');
  });

  it('returns 401 with generic error for unknown email', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid email or password');
    expect(res.body.token).toBeUndefined();
  });

  it('returns 401 with identical generic error for wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'WrongPassword!',
    });

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid email or password');
    expect(res.body.token).toBeUndefined();
  });

  it('returns 400 for malformed login payloads', async () => {
    const cases = [
      { email: 'not-an-email', password: 'Password123!' },
      { email: 'alice@example.com', password: '' },
      {},
    ];

    for (const payload of cases) {
      const res = await request(app).post('/api/auth/login').send(payload);
      expect(res.status).toBe(400);
    }
  });
});
