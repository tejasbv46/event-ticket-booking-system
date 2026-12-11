import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { bookEventTickets } from '../../src/services/booking.service';
import * as ticketTokenUtils from '../../src/utils/ticketToken';
import { createTestUserWithToken } from '../helpers/auth';
import { resetTestDatabase } from '../helpers/db';

const app = createApp();

function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

describe('QR Digital Ticket Generation, Cancellation Invalidation & Owner Reissue', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function seedUpcomingEvent(availableSeats = 20) {
    return prisma.event.create({
      data: {
        eventCode: `EVT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        name: 'Mumbai Jazz Night',
        venue: 'NCPA Tata Theatre',
        category: 'concert',
        dateTime: new Date(Date.now() + 7 * 86400000),
        ticketPrice: 799,
        availableSeats,
      },
    });
  }

  it('generates one individual cryptographically random QR ticket per purchased seat and stores only SHA-256 hashes', async () => {
    const { user, token } = await createTestUserWithToken('USER');
    const event = await seedUpcomingEvent(15);

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    const issued = res.body.booking.issuedTickets;
    expect(issued).toHaveLength(3);

    const codes = new Set(issued.map((t: { ticketCode: string }) => t.ticketCode));
    const tokens = new Set(issued.map((t: { qrToken: string }) => t.qrToken));
    expect(codes.size).toBe(3);
    expect(tokens.size).toBe(3);

    for (const item of issued) {
      expect(item.status).toBe('ACTIVE');
      expect(item.ticketCode).toMatch(/^TKT-/);
      expect(item.qrToken).toBeTypeOf('string');
      expect(item.qrToken.length).toBeGreaterThanOrEqual(32);
      expect(item.qrToken).not.toContain(res.body.booking.id);
      expect(item.qrToken).not.toContain(item.id);
      expect(item).not.toHaveProperty('tokenHash');

      const dbTicket = await prisma.ticket.findUnique({ where: { id: item.id } });
      expect(dbTicket).not.toBeNull();
      expect(dbTicket?.bookingId).toBe(res.body.booking.id);
      expect(dbTicket?.eventId).toBe(event.id);
      expect(dbTicket?.userId).toBe(user.id);
      expect(dbTicket?.status).toBe('ACTIVE');
      // Only SHA-256 hash stored in PostgreSQL
      expect(dbTicket?.tokenHash).toBe(sha256Hex(item.qrToken));
      expect(dbTicket?.tokenHash).not.toBe(item.qrToken);
    }
  });

  it('rolls back booking and seat decrement if ticket creation fails mid-transaction', async () => {
    const { user } = await createTestUserWithToken('USER');
    const event = await seedUpcomingEvent(10);

    const spy = vi
      .spyOn(ticketTokenUtils, 'generateSecureTicketCredentials')
      .mockImplementation(() => {
        throw new Error('Simulated ticket persistence failure');
      });

    try {
      await expect(bookEventTickets(user.id, event.id, 3)).rejects.toThrow(
        'Simulated ticket persistence failure'
      );
    } finally {
      spy.mockRestore();
    }

    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.availableSeats).toBe(10);
    expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(0);
    expect(await prisma.ticket.count({ where: { eventId: event.id } })).toBe(0);
  });

  it('invalidates all associated ACTIVE tickets in the same transaction when a booking is cancelled', async () => {
    const { user, token } = await createTestUserWithToken('USER');
    const event = await seedUpcomingEvent(10);

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 2 });
    const bookingId = bookRes.body.booking.id;

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${token}`);

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('CANCELLED');

    const tickets = await prisma.ticket.findMany({ where: { bookingId } });
    expect(tickets).toHaveLength(2);
    expect(tickets.every((t) => t.status === 'INVALIDATED')).toBe(true);

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.availableSeats).toBe(10);

    const audit = await prisma.auditLog.findFirst({
      where: {
        action: 'BOOKING_TICKETS_INVALIDATED',
        entityId: bookingId,
        actorUserId: user.id,
      },
    });
    expect(audit).not.toBeNull();
  });

  it('rejects cancellation with 409 if any ticket in the booking is already USED', async () => {
    const { token } = await createTestUserWithToken('USER');
    const event = await seedUpcomingEvent(10);

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 2 });
    const bookingId = bookRes.body.booking.id;
    const firstTicketId = bookRes.body.booking.issuedTickets[0].id;

    await prisma.ticket.update({
      where: { id: firstTicketId },
      data: { status: 'USED', usedAt: new Date() },
    });

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${token}`);

    expect(cancelRes.status).toBe(409);

    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    expect(booking?.status).toBe('CONFIRMED');
    const tickets = await prisma.ticket.findMany({ where: { bookingId }, orderBy: { id: 'asc' } });
    expect(tickets.map((t) => t.status).sort()).toEqual(['ACTIVE', 'USED']);
    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.availableSeats).toBe(8);
  });

  it('returns user-isolated digital tickets on GET /api/tickets/me without exposing tokenHash or raw tokens', async () => {
    const { token: aliceToken } = await createTestUserWithToken('USER', 'alice@test.local', 'Alice');
    const { token: bobToken } = await createTestUserWithToken('USER', 'bob@test.local', 'Bob');
    const event = await seedUpcomingEvent(10);

    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tickets: 2 });

    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ tickets: 1 });

    const aliceRes = await request(app)
      .get('/api/tickets/me')
      .set('Authorization', `Bearer ${aliceToken}`);

    expect(aliceRes.status).toBe(200);
    expect(aliceRes.body.tickets).toHaveLength(2);
    for (const ticket of aliceRes.body.tickets) {
      expect(ticket).toHaveProperty('ticketCode');
      expect(ticket).toHaveProperty('bookingId');
      expect(ticket.event.name).toBe('Mumbai Jazz Night');
      expect(ticket).not.toHaveProperty('tokenHash');
      expect(ticket).not.toHaveProperty('qrToken');
    }
  });

  it('allows owner to reissue an ACTIVE ticket token, atomically invalidates prior hash, and writes an audit log', async () => {
    const { user: owner, token: ownerToken } = await createTestUserWithToken(
      'USER',
      'owner@test.local',
      'Owner'
    );
    const { token: otherToken } = await createTestUserWithToken(
      'USER',
      'other@test.local',
      'Other'
    );
    const event = await seedUpcomingEvent(10);

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 1 });

    const issued = bookRes.body.booking.issuedTickets[0];
    const oldToken = issued.qrToken;
    const oldHash = sha256Hex(oldToken);

    // Another user cannot reissue
    const forbiddenRes = await request(app)
      .post(`/api/tickets/${issued.id}/reissue`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(forbiddenRes.status).toBe(403);

    // Owner reissues ACTIVE ticket
    const reissueRes = await request(app)
      .post(`/api/tickets/${issued.id}/reissue`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(reissueRes.status).toBe(200);

    const newToken = reissueRes.body.ticket.qrToken;
    expect(newToken).toBeTypeOf('string');
    expect(newToken).not.toBe(oldToken);
    expect(reissueRes.body.ticket).not.toHaveProperty('tokenHash');

    const dbTicket = await prisma.ticket.findUnique({ where: { id: issued.id } });
    expect(dbTicket?.tokenHash).toBe(sha256Hex(newToken));
    expect(dbTicket?.tokenHash).not.toBe(oldHash);

    const audit = await prisma.auditLog.findFirst({
      where: {
        action: 'TICKET_REISSUED',
        entityType: 'TICKET',
        entityId: issued.id,
        actorUserId: owner.id,
      },
    });
    expect(audit).not.toBeNull();
  });

  it('rejects reissue with 409 for USED or INVALIDATED tickets', async () => {
    const { token } = await createTestUserWithToken('USER');
    const event = await seedUpcomingEvent(10);

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 2 });

    const [ticketA, ticketB] = bookRes.body.booking.issuedTickets;

    await prisma.ticket.update({
      where: { id: ticketA.id },
      data: { status: 'USED', usedAt: new Date() },
    });
    await prisma.ticket.update({
      where: { id: ticketB.id },
      data: { status: 'INVALIDATED' },
    });

    const usedRes = await request(app)
      .post(`/api/tickets/${ticketA.id}/reissue`)
      .set('Authorization', `Bearer ${token}`);
    expect(usedRes.status).toBe(409);

    const invalidatedRes = await request(app)
      .post(`/api/tickets/${ticketB.id}/reissue`)
      .set('Authorization', `Bearer ${token}`);
    expect(invalidatedRes.status).toBe(409);
  });

  it('enforces rate limiting on ticket reissue operations (429)', async () => {
    const { token } = await createTestUserWithToken('USER', 'ratelimit@test.local', 'Rate Limit');
    const event = await seedUpcomingEvent(10);

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1 });
    const ticketId = bookRes.body.booking.issuedTickets[0].id;

    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      const res = await request(app)
        .post(`/api/tickets/${ticketId}/reissue`)
        .set('Authorization', `Bearer ${token}`);
      statuses.push(res.status);
    }

    expect(statuses.slice(0, 10).every((s) => s === 200)).toBe(true);
    expect(statuses.slice(10).some((s) => s === 429)).toBe(true);
  });
});
