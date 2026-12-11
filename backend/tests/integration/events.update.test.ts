import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { createTestUserWithToken } from '../helpers/auth';
import { resetTestDatabase } from '../helpers/db';

const app = createApp();

describe('PUT /api/events/:id', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function seedEvent(eventCode = 'EVT-1') {
    return prisma.event.create({
      data: {
        eventCode,
        name: 'Original Name',
        venue: 'Original Venue',
        category: 'concert',
        dateTime: new Date(Date.now() + 7 * 86400000),
        ticketPrice: 599,
        availableSeats: 100,
      },
    });
  }

  it('allows ADMIN to update event details and keep its own eventCode', async () => {
    const { token } = await createTestUserWithToken('ADMIN');
    const event = await seedEvent('EVT-1');

    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventCode: 'EVT-1',
        name: 'Updated Concert Name',
        ticketPrice: 899.5,
      });

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({
      id: event.id,
      eventCode: 'EVT-1',
      name: 'Updated Concert Name',
      venue: 'Original Venue',
      ticketPrice: 899.5,
    });
  });

  it('rejects regular USER with 403 and unauthenticated with 401', async () => {
    const { token: userToken } = await createTestUserWithToken('USER');
    const event = await seedEvent();

    const userRes = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Hack' });
    expect(userRes.status).toBe(403);

    const anonRes = await request(app)
      .put(`/api/events/${event.id}`)
      .send({ name: 'Hack' });
    expect(anonRes.status).toBe(401);
  });

  it('rejects changing eventCode to one belonging to another event with 409', async () => {
    const { token } = await createTestUserWithToken('ADMIN');
    const event1 = await seedEvent('EVT-1');
    await seedEvent('EVT-2');

    const res = await request(app)
      .put(`/api/events/${event1.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ eventCode: 'evt-2' });

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/event code/i);
  });

  it('returns 400 for invalid UUID or invalid body and 404 for nonexistent event', async () => {
    const { token } = await createTestUserWithToken('ADMIN');
    const event = await seedEvent();

    const badIdRes = await request(app)
      .put('/api/events/not-a-uuid')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'New' });
    expect(badIdRes.status).toBe(400);

    const emptyBodyRes = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(emptyBodyRes.status).toBe(400);

    const missingRes = await request(app)
      .put('/api/events/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'New' });
    expect(missingRes.status).toBe(404);
  });
});
