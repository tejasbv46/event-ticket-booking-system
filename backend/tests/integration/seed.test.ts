import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { seedAdmin } from '../../prisma/seed';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { comparePassword } from '../../src/utils/password';
import { resetTestDatabase } from '../helpers/db';

const app = createApp();

describe('Admin seeding (prisma/seed.ts)', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('creates an ADMIN user with bcrypt-hashed password from provided config', async () => {
    const admin = await seedAdmin({
      name: 'Platform Admin',
      email: '  ADMIN@Example.com ',
      password: 'StrongAdminPassword!1',
    });

    expect(admin.email).toBe('admin@example.com');
    expect(admin.role).toBe('ADMIN');

    const dbUser = await prisma.user.findUnique({ where: { email: 'admin@example.com' } });
    expect(dbUser).not.toBeNull();
    expect(dbUser!.passwordHash).not.toBe('StrongAdminPassword!1');
    expect(await comparePassword('StrongAdminPassword!1', dbUser!.passwordHash)).toBe(true);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'StrongAdminPassword!1',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.role).toBe('ADMIN');
  });

  it('is idempotent and safe to rerun multiple times', async () => {
    const config = {
      name: 'Platform Admin',
      email: 'admin@example.com',
      password: 'StrongAdminPassword!1',
    };

    await seedAdmin(config);
    await seedAdmin({ ...config, name: 'Updated Admin Name' });

    const count = await prisma.user.count({ where: { email: 'admin@example.com' } });
    expect(count).toBe(1);

    const updated = await prisma.user.findUnique({ where: { email: 'admin@example.com' } });
    expect(updated?.name).toBe('Updated Admin Name');
    expect(updated?.role).toBe('ADMIN');
  });

  it('throws a clear error when required admin credentials are missing', async () => {
    await expect(seedAdmin({ name: 'Admin', email: '', password: 'StrongPassword123!' })).rejects.toThrow();
    await expect(seedAdmin({ name: 'Admin', email: 'admin@example.com', password: '' })).rejects.toThrow();
  });
});
