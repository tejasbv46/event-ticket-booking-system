import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { parseEnv } from '../../src/config/env';
import { prisma } from '../../src/config/prisma';
import { createTestUserWithToken } from '../helpers/auth';
import { resetTestDatabase } from '../helpers/db';

const app = createApp();

describe('POST /api/admin/tickets/verify & GET /api/admin/tickets/history', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function seedBookableEvent(dateOffsetMs: number, seats = 20) {
    const event = await prisma.event.create({
      data: {
        eventCode: `CHK-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        name: 'Bengaluru Live Concert',
        venue: 'Palace Grounds, Bengaluru',
        category: 'concert',
        dateTime: new Date(Date.now() + dateOffsetMs),
        ticketPrice: 999,
        availableSeats: seats,
      },
    });
    return event;
  }

  it('allows ADMIN and rejects USER (403) and unauthenticated callers (401) on verify and history', async () => {
    const { token: userToken } = await createTestUserWithToken('USER', 'u1@test.local', 'User One');
    const { token: adminToken } = await createTestUserWithToken('ADMIN', 'a1@test.local', 'Admin One');

    expect((await request(app).post('/api/admin/tickets/verify').send({ token: 'abc' })).status).toBe(401);
    expect((await request(app).get('/api/admin/tickets/history')).status).toBe(401);

    expect(
      (
        await request(app)
          .post('/api/admin/tickets/verify')
          .set('Authorization', `Bearer ${userToken}`)
          .send({ token: 'abc' })
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .get('/api/admin/tickets/history')
          .set('Authorization', `Bearer ${userToken}`)
      ).status
    ).toBe(403);

    const historyRes = await request(app)
      .get('/api/admin/tickets/history')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.history).toEqual([]);
  });

  it('verifies a valid ACTIVE ticket within the check-in window, marks USED, and records history + audit log', async () => {
    const { token: userToken } = await createTestUserWithToken('USER', 'attendee@test.local', 'Aarav');
    const { user: admin, token: adminToken } = await createTestUserWithToken(
      'ADMIN',
      'gateadmin@test.local',
      'Gate Admin'
    );

    // 2 hours from now (inside 6h-before to 24h-after check-in window)
    const event = await seedBookableEvent(2 * 60 * 60 * 1000);
    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    const issued = bookRes.body.booking.issuedTickets[0];

    const verifyRes = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ token: issued.qrToken });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body).toMatchObject({
      status: 'SUCCESS',
      message: 'Ticket verified successfully.',
      ticket: {
        id: issued.id,
        ticketCode: issued.ticketCode,
        status: 'USED',
      },
    });
    expect(verifyRes.body.ticket.usedAt).toBeTypeOf('string');
    expect(verifyRes.body.ticket).not.toHaveProperty('tokenHash');

    const dbTicket = await prisma.ticket.findUnique({ where: { id: issued.id } });
    expect(dbTicket?.status).toBe('USED');
    expect(dbTicket?.checkedInById).toBe(admin.id);
    expect(dbTicket?.usedAt).not.toBeNull();

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'TICKET_VERIFIED', entityId: issued.id, actorUserId: admin.id },
    });
    expect(audit).not.toBeNull();

    // Check-in history endpoint
    const historyRes = await request(app)
      .get('/api/admin/tickets/history')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.history).toHaveLength(1);
    expect(historyRes.body.history[0]).toMatchObject({
      ticketCode: issued.ticketCode,
      status: 'USED',
      event: { eventCode: event.eventCode, name: event.name },
      checkedInBy: { id: admin.id, name: 'Gate Admin', email: 'gateadmin@test.local' },
    });
    expect(historyRes.body.history[0]).not.toHaveProperty('tokenHash');
  });

  it('rejects already-used tickets with ALREADY_USED (409) and invalid/unknown tokens cleanly', async () => {
    const { token: userToken } = await createTestUserWithToken('USER');
    const { token: adminToken } = await createTestUserWithToken('ADMIN');
    const event = await seedBookableEvent(1 * 60 * 60 * 1000);

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    const issued = bookRes.body.booking.issuedTickets[0];

    // First scan succeeds
    const first = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ token: issued.qrToken });
    expect(first.status).toBe(200);

    // Second scan fails with ALREADY_USED
    const second = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ token: issued.qrToken });
    expect(second.status).toBe(409);
    expect(second.body).toMatchObject({
      status: 'ALREADY_USED',
      message: 'This ticket has already been checked in.',
    });

    // Non-matching random token
    const notFound = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ token: 'unknown-fake-qr-token-value' });
    expect(notFound.status).toBe(404);
    expect(notFound.body).toMatchObject({
      status: 'NOT_FOUND',
      message: 'Ticket not found.',
    });

    // Empty / invalid payload
    const invalidPayload = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ token: '   ' });
    expect(invalidPayload.status).toBe(400);
  });

  it('rejects cancelled booking tickets with CANCELLED (409) and old reissued tokens with NOT_FOUND (404)', async () => {
    const { token: userToken } = await createTestUserWithToken('USER');
    const { token: adminToken } = await createTestUserWithToken('ADMIN');
    const event = await seedBookableEvent(2 * 60 * 60 * 1000);

    // Booking 1: reissue then verify old token fails
    const book1 = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    const tkt1 = book1.body.booking.issuedTickets[0];
    const oldToken = tkt1.qrToken;

    const reissueRes = await request(app)
      .post(`/api/tickets/${tkt1.id}/reissue`)
      .set('Authorization', `Bearer ${userToken}`);
    const newToken = reissueRes.body.ticket.qrToken;

    const oldVerify = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ token: oldToken });
    expect(oldVerify.status).toBe(404);

    const newVerify = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ token: newToken });
    expect(newVerify.status).toBe(200);

    // Booking 2: cancel booking then attempt verify
    const book2 = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    const tkt2 = book2.body.booking.issuedTickets[0];

    await request(app)
      .post(`/api/bookings/${book2.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);

    const cancelledVerify = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ token: tkt2.qrToken });
    expect(cancelledVerify.status).toBe(409);
    expect(cancelledVerify.body).toMatchObject({
      status: 'CANCELLED',
      message: 'This ticket belongs to a cancelled booking.',
    });
  });

  it('enforces configurable 6h-before to 24h-after check-in validity window', async () => {
    const { user, token: userToken } = await createTestUserWithToken('USER');
    const { token: adminToken } = await createTestUserWithToken('ADMIN');

    // Too early: 10 hours in the future (outside 6h early window)
    const earlyEvent = await seedBookableEvent(10 * 60 * 60 * 1000);
    const earlyBook = await request(app)
      .post(`/api/events/${earlyEvent.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    const earlyToken = earlyBook.body.booking.issuedTickets[0].qrToken;

    const earlyRes = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ token: earlyToken });
    expect(earlyRes.status).toBe(400);
    expect(earlyRes.body.status).toBe('OUTSIDE_CHECKIN_WINDOW');
    expect(
      (await prisma.ticket.findUnique({ where: { id: earlyBook.body.booking.issuedTickets[0].id } }))
        ?.status
    ).toBe('ACTIVE');

    // Valid late window: 12 hours in the past (still within 24h after event dateTime)
    // Book while future, then shift event dateTime to 12h ago and 30h ago
    const shiftableEvent = await seedBookableEvent(2 * 60 * 60 * 1000);
    const bookRes = await request(app)
      .post(`/api/events/${shiftableEvent.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    const [tktWithin24h, tktExpired] = bookRes.body.booking.issuedTickets;

    await prisma.event.update({
      where: { id: shiftableEvent.id },
      data: { dateTime: new Date(Date.now() - 12 * 60 * 60 * 1000) },
    });
    const within24hRes = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ token: tktWithin24h.qrToken });
    expect(within24hRes.status).toBe(200);

    // Shift event to 30 hours in the past (outside 24h late window)
    await prisma.event.update({
      where: { id: shiftableEvent.id },
      data: { dateTime: new Date(Date.now() - 30 * 60 * 60 * 1000) },
    });
    const expiredRes = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ token: tktExpired.qrToken });
    expect(expiredRes.status).toBe(400);
    expect(expiredRes.body.status).toBe('OUTSIDE_CHECKIN_WINDOW');

    // Verify env limits are configurable
    const customEnv = parseEnv({
      DATABASE_URL: process.env.DATABASE_URL,
      JWT_SECRET: '0123456789abcdef',
      TICKET_CHECKIN_EARLY_HOURS: '12',
      TICKET_CHECKIN_LATE_HOURS: '48',
    });
    expect(customEnv.TICKET_CHECKIN_EARLY_HOURS).toBe(12);
    expect(customEnv.TICKET_CHECKIN_LATE_HOURS).toBe(48);
    expect(user.id).toBeTypeOf('string');
  });

  it('prevents duplicate check-ins under concurrent verification requests using row-level locking', async () => {
    const { token: userToken } = await createTestUserWithToken('USER', 'conc@test.local', 'Conc User');
    const { token: admin1Token } = await createTestUserWithToken('ADMIN', 'admin1@test.local', 'Admin 1');
    const { token: admin2Token } = await createTestUserWithToken('ADMIN', 'admin2@test.local', 'Admin 2');

    const event = await seedBookableEvent(1 * 60 * 60 * 1000);
    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    const qrToken = bookRes.body.booking.issuedTickets[0].qrToken;

    const tokens = [admin1Token, admin2Token, admin1Token, admin2Token, admin1Token];
    const results = await Promise.all(
      tokens.map((tkn) =>
        request(app)
          .post('/api/admin/tickets/verify')
          .set('Authorization', `Bearer ${tkn}`)
          .send({ token: qrToken })
      )
    );

    const successes = results.filter((r) => r.status === 200);
    const alreadyUsed = results.filter((r) => r.status === 409 && r.body.status === 'ALREADY_USED');

    expect(successes).toHaveLength(1);
    expect(alreadyUsed).toHaveLength(4);

    const historyRes = await request(app)
      .get('/api/admin/tickets/history')
      .set('Authorization', `Bearer ${admin1Token}`);
    expect(historyRes.body.history).toHaveLength(1);
  });
});
