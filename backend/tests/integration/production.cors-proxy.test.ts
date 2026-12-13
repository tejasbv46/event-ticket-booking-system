import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { parseAllowedOrigins } from '../../src/config/env';
import serverlessApp from '../../src/index';
import { resetTestDatabase } from '../helpers/db';

describe('Production CORS & Express Trust Proxy Configuration', () => {
  beforeAll(async () => {
    await resetTestDatabase();
  });

  it('normalizes comma-separated origins and strips empty tokens and wildcards', () => {
    expect(
      parseAllowedOrigins(' https://stagepass.vercel.app/ , * , , http://localhost:5173/ ')
    ).toEqual(['https://stagepass.vercel.app', 'http://localhost:5173']);
  });

  it('configures Express trust proxy to 1 hop for reverse proxies like Render', () => {
    const app = createApp();
    expect(app.get('trust proxy')).toBe(1);
  });

  it('supports comma-separated CLIENT_ORIGIN values, normalizes trailing slashes, and blocks unlisted origins', async () => {
    const app = createApp({
      clientOrigin: ' https://stagepass-app.vercel.app/ , https://tickets.example.in ',
    });

    const allowedFirst = await request(app)
      .get('/api/health')
      .set('Origin', 'https://stagepass-app.vercel.app');
    expect(allowedFirst.status).toBe(200);
    expect(allowedFirst.headers['access-control-allow-origin']).toBe(
      'https://stagepass-app.vercel.app'
    );
    expect(allowedFirst.headers['access-control-allow-credentials']).toBe('true');

    const allowedSecond = await request(app)
      .get('/api/health')
      .set('Origin', 'https://tickets.example.in');
    expect(allowedSecond.status).toBe(200);
    expect(allowedSecond.headers['access-control-allow-origin']).toBe('https://tickets.example.in');

    const noOrigin = await request(app).get('/api/health');
    expect(noOrigin.status).toBe(200);

    const disallowed = await request(app)
      .get('/api/health')
      .set('Origin', 'https://malicious-site.example');
    expect(disallowed.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('tracks forwarded client IP cleanly through trust proxy without triggering rate-limit proxy errors', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.42')
      .send({ email: 'bad-email', password: '' });

    expect(res.status).toBe(400);
  });

  it('exports default Express app from src/index.ts for serverless platforms', async () => {
    const res = await request(serverlessApp).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});
