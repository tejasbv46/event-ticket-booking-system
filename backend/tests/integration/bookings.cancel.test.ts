import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { cancelUserBooking } from '../../src/services/booking.service';
import { createTestUserWithToken } from '../helpers/auth';
import { resetTestDatabase } from '../helpers/db';

const app = createApp();

describe('POST /api/bookings/:id/cancel', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function seedBookingScenario(options?: { eventDateTime?: Date; availableSeats?: number; tickets?: number }) {
    const owner = await createTestUserWithToken('USER', 'owner@test.local', 'Owner');
    const event = await prisma.event.create({
      data: {
        eventCode: `CAN-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        name: 'Theater Premiere',
        venue: 'Royal Playhouse',
        category: 'theatre',
        dateTime: options?.eventDateTime ?? new Date(Date.now() + 7 * 86400000),
        ticketPrice: 699,
        availableSeats: options?.availableSeats ?? 10,
      },
    });

    const tickets = options?.tickets ?? 3;
    const booking = await prisma.booking.create({
      data: {
        userId: owner.user.id,
        eventId: event.id,
        tickets,
        totalPrice: 699 * tickets,
        status: 'CONFIRMED',
      },
    });

    return { owner, event, booking };
  }

  it('cancels own booking before event starts, preserves record, and restores seats', async () => {
    const { owner, event, booking } = await seedBookingScenario({ availableSeats: 7, tickets: 3 });

    const res = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(res.status).toBe(200);
    expect(res.body.booking).toMatchObject({
      id: booking.id,
      status: 'CANCELLED',
      tickets: 3,
    });
    expect(res.body.booking.cancelledAt).toBeTypeOf('string');

    const storedBooking = await prisma.booking.findUnique({ where: { id: booking.id } });
    expect(storedBooking).not.toBeNull();
    expect(storedBooking?.status).toBe('CANCELLED');
    expect(storedBooking?.cancelledAt).not.toBeNull();

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.availableSeats).toBe(10);
  });

  it('rejects cancellation by another user (including ADMIN) with 403', async () => {
    const { event, booking } = await seedBookingScenario({ availableSeats: 7, tickets: 3 });
    const otherUser = await createTestUserWithToken('USER', 'other@test.local', 'Other');
    const admin = await createTestUserWithToken('ADMIN', 'admin@test.local', 'Admin');

    const otherRes = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${otherUser.token}`);
    expect(otherRes.status).toBe(403);

    const adminRes = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);

    const unchangedBooking = await prisma.booking.findUnique({ where: { id: booking.id } });
    expect(unchangedBooking?.status).toBe('CONFIRMED');
    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.availableSeats).toBe(7);
  });

  it('rejects duplicate cancellation with 409 and does not double-restore seats', async () => {
    const { owner, event, booking } = await seedBookingScenario({ availableSeats: 7, tickets: 3 });

    const first = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(first.status).toBe(200);

    const second = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(second.status).toBe(409);
    expect(second.body.message).toMatch(/already cancelled/i);

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.availableSeats).toBe(10);
  });

  it('prevents double seat restoration under concurrent cancellation requests', async () => {
    const { owner, event, booking } = await seedBookingScenario({ availableSeats: 5, tickets: 4 });

    const results = await Promise.all([
      request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${owner.token}`),
      request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${owner.token}`),
    ]);

    const succeeded = results.filter((r) => r.status === 200);
    const conflicted = results.filter((r) => r.status === 409);

    expect(succeeded).toHaveLength(1);
    expect(conflicted).toHaveLength(1);

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.availableSeats).toBe(9);
  });

  it('rejects cancellation after the event has started with 400', async () => {
    const { owner, event, booking } = await seedBookingScenario({
      eventDateTime: new Date(Date.now() - 60 * 1000),
      availableSeats: 7,
      tickets: 3,
    });

    const res = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/started/i);

    const unchangedBooking = await prisma.booking.findUnique({ where: { id: booking.id } });
    expect(unchangedBooking?.status).toBe('CONFIRMED');
    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.availableSeats).toBe(7);
  });

  it('rejects unauthenticated (401), invalid UUID (400), and missing booking (404)', async () => {
    const { owner, booking } = await seedBookingScenario();

    const anonRes = await request(app).post(`/api/bookings/${booking.id}/cancel`);
    expect(anonRes.status).toBe(401);

    const badIdRes = await request(app)
      .post('/api/bookings/not-a-uuid/cancel')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(badIdRes.status).toBe(400);

    const missingRes = await request(app)
      .post('/api/bookings/00000000-0000-0000-0000-000000000000/cancel')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(missingRes.status).toBe(404);
  });

  it('rolls back booking cancellation if seat restoration fails mid-transaction', async () => {
    const { owner, event, booking } = await seedBookingScenario({ availableSeats: 7, tickets: 3 });

    const originalTransaction = prisma.$transaction.bind(prisma);
    const spy = vi.spyOn(prisma, '$transaction').mockImplementation((async (fn: unknown, options?: unknown) => {
      return originalTransaction(async (tx) => {
        const wrappedTx = {
          ...tx,
          event: {
            ...tx.event,
            update: async () => {
              throw new Error('Simulated seat restoration failure');
            },
          },
        };
        return (fn as (client: unknown) => Promise<unknown>)(wrappedTx);
      }, options as never);
    }) as never);

    await expect(cancelUserBooking(owner.user.id, booking.id)).rejects.toThrow(
      'Simulated seat restoration failure'
    );
    spy.mockRestore();

    const unchangedBooking = await prisma.booking.findUnique({ where: { id: booking.id } });
    expect(unchangedBooking?.status).toBe('CONFIRMED');
    expect(unchangedBooking?.cancelledAt).toBeNull();
    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.availableSeats).toBe(7);
  });
});
