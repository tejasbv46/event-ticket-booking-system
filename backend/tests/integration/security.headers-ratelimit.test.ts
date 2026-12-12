import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { resetTestDatabase } from '../helpers/db';
import { createTestUserWithToken } from '../helpers/auth';

const app = createApp();

describe('Security Headers (Helmet) & Rate Limiting (Auth / Payments)', () => {
  beforeAll(async () => {
    await resetTestDatabase();
  });

  it('sets Helmet security headers and removes X-Powered-By on API responses', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('enforces IP rate limiting (429) on authentication endpoints', async () => {
    const maxAttempts = 20;
    const statuses: number[] = [];

    for (let i = 0; i < maxAttempts + 2; i++) {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'not-an-email', password: '' });
      statuses.push(res.status);
    }

    expect(statuses.slice(0, maxAttempts).every((s) => s === 400)).toBe(true);
    expect(statuses.slice(maxAttempts).some((s) => s === 429)).toBe(true);

    const blockedRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ab', email: 'bad', password: '123' });
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.body.message).toMatch(/too many authentication attempts/i);
  });

  it('enforces per-user rate limiting (429) on payment endpoints without blocking other users', async () => {
    const userA = await createTestUserWithToken('USER', 'paylimit-a@test.local', 'Pay Limit A');
    const userB = await createTestUserWithToken('USER', 'paylimit-b@test.local', 'Pay Limit B');
    const maxRequests = 30;
    const statuses: number[] = [];

    for (let i = 0; i < maxRequests + 2; i++) {
      const res = await request(app)
        .get('/api/payments/me')
        .set('Authorization', `Bearer ${userA.token}`);
      statuses.push(res.status);
    }

    expect(statuses.slice(0, maxRequests).every((s) => s === 200)).toBe(true);
    expect(statuses.slice(maxRequests).some((s) => s === 429)).toBe(true);

    const userBRes = await request(app)
      .get('/api/payments/me')
      .set('Authorization', `Bearer ${userB.token}`);
    expect(userBRes.status).toBe(200);
  });
});
