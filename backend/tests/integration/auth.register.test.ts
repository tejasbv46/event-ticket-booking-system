import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { resetTestDatabase } from '../helpers/db';

const app = createApp();

describe('POST /api/auth/register', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('registers a new user with USER role and never returns passwordHash', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: 'USER',
    });
    expect(res.body.user.id).toBeTypeOf('string');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.password).toBeUndefined();

    const dbUser = await prisma.user.findUnique({ where: { email: 'alice@example.com' } });
    expect(dbUser).not.toBeNull();
    expect(dbUser!.passwordHash).not.toBe('Password123!');
    expect(dbUser!.passwordHash.startsWith('$2')).toBe(true);
  });

  it('always assigns USER role even when ADMIN role is supplied in payload', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Sneaky User',
      email: 'sneaky@example.com',
      password: 'Password123!',
      role: 'ADMIN',
    });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('USER');

    const dbUser = await prisma.user.findUnique({ where: { email: 'sneaky@example.com' } });
    expect(dbUser?.role).toBe('USER');
  });

  it('rejects duplicate email addresses regardless of casing with 409', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    const duplicateRes = await request(app).post('/api/auth/register').send({
      name: 'Alice Two',
      email: '  ALICE@example.com ',
      password: 'Password123!',
    });

    expect(duplicateRes.status).toBe(409);
    expect(duplicateRes.body.message).toMatch(/already/i);
  });

  it('rejects invalid registration payloads with 400', async () => {
    const cases = [
      { name: '', email: 'alice@example.com', password: 'Password123!' },
      { name: 'Alice', email: 'not-an-email', password: 'Password123!' },
      { name: 'Alice', email: 'alice@example.com', password: 'short' },
      {},
    ];

    for (const payload of cases) {
      const res = await request(app).post('/api/auth/register').send(payload);
      expect(res.status).toBe(400);
    }
  });
});
