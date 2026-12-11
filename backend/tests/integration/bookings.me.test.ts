import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { createTestUserWithToken } from '../helpers/auth';
import { resetTestDatabase } from '../helpers/db';

const app = createApp();

describe('GET /api/bookings/me', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns only the authenticated user bookings with event details and no sensitive fields', async () => {
    const { user: alice, token: aliceToken } = await createTestUserWithToken('USER', 'alice@test.local', 'Alice');
    const { user: bob } = await createTestUserWithToken('USER', 'bob@test.local', 'Bob');

    const event = await prisma.event.create({
      data: {
        eventCode: 'MY-1',
        name: 'Indie Night',
        venue: 'Club Echo',
        category: 'concert',
        dateTime: new Date(Date.now() + 5 * 86400000),
        ticketPrice: 799,
        availableSeats: 50,
      },
    });

    const aliceBooking = await prisma.booking.create({
      data: {
        userId: alice.id,
        eventId: event.id,
        tickets: 2,
        totalPrice: 1598,
        status: 'CONFIRMED',
      },
    });

    await prisma.booking.create({
      data: {
        userId: bob.id,
        eventId: event.id,
        tickets: 1,
        totalPrice: 799,
        status: 'CONFIRMED',
      },
    });

    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${aliceToken}`);

    expect(res.status).toBe(200);
    expect(res.body.bookings).toHaveLength(1);
    expect(res.body.bookings[0]).toMatchObject({
      id: aliceBooking.id,
      userId: alice.id,
      eventId: event.id,
      tickets: 2,
      totalPrice: 1598,
      status: 'CONFIRMED',
      event: {
        id: event.id,
        eventCode: 'MY-1',
        name: 'Indie Night',
        venue: 'Club Echo',
        category: 'concert',
        ticketPrice: 799,
      },
    });
    expect(res.body.bookings[0].user).toBeUndefined();
    expect(res.body.bookings[0].passwordHash).toBeUndefined();
  });

  it('returns empty array when authenticated user has no bookings', async () => {
    const { token } = await createTestUserWithToken('USER');

    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.bookings).toEqual([]);
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/bookings/me');
    expect(res.status).toBe(401);
  });
});
