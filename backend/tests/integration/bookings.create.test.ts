import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { bookEventTickets } from '../../src/services/booking.service';
import { createTestUserWithToken } from '../helpers/auth';
import { resetTestDatabase } from '../helpers/db';

const app = createApp();

describe('POST /api/events/:id/book', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function seedEvent(overrides?: { availableSeats?: number; dateTime?: Date; ticketPrice?: number }) {
    return prisma.event.create({
      data: {
        eventCode: `EVT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        name: 'Live Symphony',
        venue: 'Grand Hall',
        category: 'concert',
        dateTime: overrides?.dateTime ?? new Date(Date.now() + 7 * 86400000),
        ticketPrice: overrides?.ticketPrice ?? 799,
        availableSeats: overrides?.availableSeats ?? 10,
      },
    });
  }

  it('books multiple tickets, calculates totalPrice at booking time, and decrements seats', async () => {
    const { user, token } = await createTestUserWithToken('USER');
    const event = await seedEvent({ availableSeats: 10, ticketPrice: 499.99 });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      userId: user.id,
      eventId: event.id,
      tickets: 3,
      totalPrice: 1499.97,
      status: 'CONFIRMED',
    });
    expect(res.body.booking.bookedAt).toBeTypeOf('string');

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.availableSeats).toBe(7);

    // Updating event price later must not alter historical booking totalPrice
    await prisma.event.update({ where: { id: event.id }, data: { ticketPrice: 1999.99 } });
    const storedBooking = await prisma.booking.findUnique({ where: { id: res.body.booking.id } });
    expect(Number(storedBooking?.totalPrice)).toBe(1499.97);
  });

  it('rejects zero, negative, decimal, and invalid ticket quantities with 400 without changing seats', async () => {
    const { token } = await createTestUserWithToken('USER');
    const event = await seedEvent({ availableSeats: 10 });

    for (const payload of [{}, { tickets: 0 }, { tickets: -2 }, { tickets: 1.5 }, { tickets: '2' }]) {
      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send(payload);
      expect(res.status).toBe(400);
    }

    const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchanged?.availableSeats).toBe(10);
  });

  it('rejects booking when requested tickets exceed available seats with 409', async () => {
    const { token } = await createTestUserWithToken('USER');
    const event = await seedEvent({ availableSeats: 3 });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 4 });

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/insufficient seats/i);

    const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchanged?.availableSeats).toBe(3);
  });

  it('rejects booking past events with 400 without changing seats', async () => {
    const { token } = await createTestUserWithToken('USER');
    const pastEvent = await seedEvent({
      availableSeats: 20,
      dateTime: new Date(Date.now() - 60 * 60 * 1000),
    });

    const res = await request(app)
      .post(`/api/events/${pastEvent.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/past/i);

    const unchanged = await prisma.event.findUnique({ where: { id: pastEvent.id } });
    expect(unchanged?.availableSeats).toBe(20);
  });

  it('rejects unauthenticated requests (401), invalid event UUID (400), and missing event (404)', async () => {
    const { token } = await createTestUserWithToken('USER');
    const event = await seedEvent();

    const anonRes = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });
    expect(anonRes.status).toBe(401);

    const badIdRes = await request(app)
      .post('/api/events/invalid-id/book')
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1 });
    expect(badIdRes.status).toBe(400);

    const missingRes = await request(app)
      .post('/api/events/00000000-0000-0000-0000-000000000000/book')
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1 });
    expect(missingRes.status).toBe(404);
  });

  it('prevents overselling under concurrent booking requests', async () => {
    const event = await seedEvent({ availableSeats: 5, ticketPrice: 50 });

    const users = await Promise.all(
      Array.from({ length: 8 }, (_, idx) =>
        createTestUserWithToken('USER', `concurrent${idx}@test.local`, `User ${idx}`)
      )
    );

    const responses = await Promise.all(
      users.map(({ token }) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 2 })
      )
    );

    const succeeded = responses.filter((r) => r.status === 201);
    const conflicted = responses.filter((r) => r.status === 409);

    expect(succeeded).toHaveLength(2);
    expect(conflicted).toHaveLength(6);

    const finalEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(finalEvent?.availableSeats).toBe(1);

    const bookingCount = await prisma.booking.count({ where: { eventId: event.id } });
    expect(bookingCount).toBe(2);
  });

  it('rolls back seat decrement if booking persistence fails mid-transaction', async () => {
    const { user } = await createTestUserWithToken('USER');
    const event = await seedEvent({ availableSeats: 10 });

    const originalTransaction = prisma.$transaction.bind(prisma);
    const spy = vi.spyOn(prisma, '$transaction').mockImplementation((async (fn: unknown, options?: unknown) => {
      return originalTransaction(async (tx) => {
        const wrappedTx = {
          ...tx,
          booking: {
            ...tx.booking,
            create: async () => {
              throw new Error('Simulated DB write failure');
            },
          },
        };
        return (fn as (client: unknown) => Promise<unknown>)(wrappedTx);
      }, options as never);
    }) as never);

    await expect(bookEventTickets(user.id, event.id, 3)).rejects.toThrow('Simulated DB write failure');
    spy.mockRestore();

    const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchanged?.availableSeats).toBe(10);
  });
});
