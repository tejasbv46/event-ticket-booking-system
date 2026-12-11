import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { createTestUserWithToken } from '../helpers/auth';
import { resetTestDatabase } from '../helpers/db';

const app = createApp();

describe('POST /api/events/:id/add-seats', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function seedEvent(availableSeats = 20) {
    return prisma.event.create({
      data: {
        eventCode: 'SEAT-1',
        name: 'Arena Show',
        venue: 'Main Arena',
        category: 'concert',
        dateTime: new Date(Date.now() + 5 * 86400000),
        ticketPrice: 799,
        availableSeats,
      },
    });
  }

  it('allows ADMIN to add seats atomically and returns updated event', async () => {
    const { token } = await createTestUserWithToken('ADMIN');
    const event = await seedEvent(20);

    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body.event.availableSeats).toBe(70);

    const inDb = await prisma.event.findUnique({ where: { id: event.id } });
    expect(inDb?.availableSeats).toBe(70);
  });

  it('maintains seat consistency under concurrent add-seats requests', async () => {
    const { token } = await createTestUserWithToken('ADMIN');
    const event = await seedEvent(10);

    const results = await Promise.all([
      request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${token}`)
        .send({ seats: 25 }),
      request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${token}`)
        .send({ seats: 30 }),
    ]);

    expect(results.every((r) => r.status === 200)).toBe(true);

    const inDb = await prisma.event.findUnique({ where: { id: event.id } });
    expect(inDb?.availableSeats).toBe(65);
  });

  it('rejects regular USER with 403 and unauthenticated with 401', async () => {
    const { token: userToken } = await createTestUserWithToken('USER');
    const event = await seedEvent();

    const userRes = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 10 });
    expect(userRes.status).toBe(403);

    const anonRes = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .send({ seats: 10 });
    expect(anonRes.status).toBe(401);
  });

  it('rejects zero, negative, decimal, and missing seat counts with 400', async () => {
    const { token } = await createTestUserWithToken('ADMIN');
    const event = await seedEvent();

    for (const payload of [{}, { seats: 0 }, { seats: -5 }, { seats: 2.5 }, { seats: '10' }]) {
      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${token}`)
        .send(payload);
      expect(res.status).toBe(400);
    }

    const inDb = await prisma.event.findUnique({ where: { id: event.id } });
    expect(inDb?.availableSeats).toBe(20);
  });

  it('returns 400 for invalid UUID and 404 for nonexistent event', async () => {
    const { token } = await createTestUserWithToken('ADMIN');

    const badIdRes = await request(app)
      .post('/api/events/not-a-uuid/add-seats')
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 10 });
    expect(badIdRes.status).toBe(400);

    const missingRes = await request(app)
      .post('/api/events/00000000-0000-0000-0000-000000000000/add-seats')
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 10 });
    expect(missingRes.status).toBe(404);
  });
});
