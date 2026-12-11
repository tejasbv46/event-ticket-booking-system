import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { createTestUserWithToken } from '../helpers/auth';
import { resetTestDatabase } from '../helpers/db';

const app = createApp();

describe('DELETE /api/events/:id', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function seedEvent(eventCode = 'DEL-1') {
    return prisma.event.create({
      data: {
        eventCode,
        name: 'Deletable Event',
        venue: 'City Hall',
        category: 'theatre',
        dateTime: new Date(Date.now() + 5 * 86400000),
        ticketPrice: 499,
        availableSeats: 60,
      },
    });
  }

  it('allows ADMIN to delete an existing event with no bookings', async () => {
    const { token } = await createTestUserWithToken('ADMIN');
    const event = await seedEvent();

    const res = await request(app)
      .delete(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/deleted/i);

    const inDb = await prisma.event.findUnique({ where: { id: event.id } });
    expect(inDb).toBeNull();
  });

  it('rejects regular USER with 403 and unauthenticated with 401', async () => {
    const { token: userToken } = await createTestUserWithToken('USER');
    const event = await seedEvent();

    const userRes = await request(app)
      .delete(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(userRes.status).toBe(403);

    const anonRes = await request(app).delete(`/api/events/${event.id}`);
    expect(anonRes.status).toBe(401);
  });

  it('returns 400 for invalid UUID and 404 for nonexistent event', async () => {
    const { token } = await createTestUserWithToken('ADMIN');

    const badIdRes = await request(app)
      .delete('/api/events/not-a-uuid')
      .set('Authorization', `Bearer ${token}`);
    expect(badIdRes.status).toBe(400);

    const missingRes = await request(app)
      .delete('/api/events/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${token}`);
    expect(missingRes.status).toBe(404);
  });

  it('returns 409 Conflict when trying to delete an event that has existing bookings', async () => {
    const { token: adminToken } = await createTestUserWithToken('ADMIN', 'admin@del.local');
    const { user } = await createTestUserWithToken('USER', 'user@del.local');
    const event = await seedEvent('DEL-BOOKED');

    await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        tickets: 2,
        totalPrice: 998,
        status: 'CONFIRMED',
      },
    });

    const res = await request(app)
      .delete(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/existing bookings/i);
  });
});
