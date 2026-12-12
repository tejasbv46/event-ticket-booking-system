import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import * as ticketService from '../../src/services/ticket.service';
import { createTestUserWithToken } from '../helpers/auth';
import { resetTestDatabase } from '../helpers/db';

const app = createApp();

describe('Mock Indian Payment Checkout & History (/api/payments/*)', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function seedEvent(overrides?: { availableSeats?: number; ticketPrice?: number }) {
    return prisma.event.create({
      data: {
        eventCode: `PAY-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        name: 'Bengaluru Indie Fest',
        venue: 'Phoenix Marketcity, Bengaluru',
        category: 'concert',
        dateTime: new Date(Date.now() + 10 * 86400000),
        ticketPrice: overrides?.ticketPrice ?? 1499,
        availableSeats: overrides?.availableSeats ?? 20,
      },
    });
  }

  it('completes a successful UPI mock payment, creates booking + QR tickets, and deducts seats', async () => {
    const { user, token } = await createTestUserWithToken('USER', 'upi@test.local', 'UPI User');
    const event = await seedEvent({ availableSeats: 10, ticketPrice: 799 });

    const attemptRes = await request(app)
      .post('/api/payments/attempts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventId: event.id,
        tickets: 2,
        method: 'UPI',
        idempotencyKey: 'idem-upi-1',
        demoInput: {
          upiApp: 'GPay',
          upiHandle: 'aarav@okicici',
        },
      });

    expect(attemptRes.status).toBe(201);
    expect(attemptRes.body.payment).toMatchObject({
      userId: user.id,
      eventId: event.id,
      tickets: 2,
      amount: 1598,
      currency: 'INR',
      method: 'UPI',
      status: 'PENDING',
      isSimulated: true,
      bookingId: null,
    });
    expect(attemptRes.body.payment.transactionRef).toMatch(/^TXN-DEMO-/);

    const confirmRes = await request(app)
      .post(`/api/payments/${attemptRes.body.payment.id}/confirm`)
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.payment).toMatchObject({
      id: attemptRes.body.payment.id,
      status: 'SUCCESS',
      amount: 1598,
      isSimulated: true,
    });
    expect(confirmRes.body.booking).toMatchObject({
      eventId: event.id,
      tickets: 2,
      totalPrice: 1598,
      status: 'CONFIRMED',
    });
    expect(confirmRes.body.booking.issuedTickets).toHaveLength(2);

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.availableSeats).toBe(8);
  });

  it('completes CARD and NET_BANKING simulations and rejects sensitive card/PIN fields', async () => {
    const { token } = await createTestUserWithToken('USER', 'card@test.local', 'Card User');
    const event = await seedEvent({ availableSeats: 10, ticketPrice: 1200 });

    // Reject raw cardNumber / cvv / upiPin
    const unsafeRes = await request(app)
      .post('/api/payments/attempts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventId: event.id,
        tickets: 1,
        method: 'CARD',
        idempotencyKey: 'idem-unsafe-1',
        demoInput: {
          cardholderName: 'Rohan Sharma',
          cardNumber: '4111111111114242',
          cvv: '123',
        },
      });
    expect(unsafeRes.status).toBe(400);

    // Reject frontend-spoofed status/amount/paid flags
    const spoofRes = await request(app)
      .post('/api/payments/attempts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventId: event.id,
        tickets: 1,
        method: 'CARD',
        idempotencyKey: 'idem-spoof-1',
        status: 'SUCCESS',
        amount: 1,
        paid: true,
        demoInput: {
          cardholderName: 'Rohan Sharma',
          cardBrand: 'Demo Visa',
          last4: '4242',
        },
      });
    expect(spoofRes.status).toBe(400);

    // Safe CARD attempt & confirm
    const cardAttempt = await request(app)
      .post('/api/payments/attempts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventId: event.id,
        tickets: 1,
        method: 'CARD',
        idempotencyKey: 'idem-card-1',
        demoInput: {
          cardholderName: 'Rohan Sharma',
          cardBrand: 'Demo Visa',
          last4: '4242',
        },
      });
    expect(cardAttempt.status).toBe(201);
    const cardConfirm = await request(app)
      .post(`/api/payments/${cardAttempt.body.payment.id}/confirm`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(cardConfirm.status).toBe(200);
    expect(cardConfirm.body.payment.method).toBe('CARD');
    expect(cardConfirm.body.booking.issuedTickets).toHaveLength(1);

    // Safe NET_BANKING attempt & confirm
    const nbAttempt = await request(app)
      .post('/api/payments/attempts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventId: event.id,
        tickets: 2,
        method: 'NET_BANKING',
        idempotencyKey: 'idem-nb-1',
        demoInput: {
          bankCode: 'HDFC',
          bankName: 'HDFC Bank (Demo)',
        },
      });
    expect(nbAttempt.status).toBe(201);
    const nbConfirm = await request(app)
      .post(`/api/payments/${nbAttempt.body.payment.id}/confirm`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(nbConfirm.status).toBe(200);
    expect(nbConfirm.body.payment.method).toBe('NET_BANKING');
    expect(nbConfirm.body.booking.issuedTickets).toHaveLength(2);
  });

  it('handles failed simulated payments without creating bookings, deducting seats, or generating tickets', async () => {
    const { token } = await createTestUserWithToken('USER', 'fail@test.local', 'Fail User');
    const event = await seedEvent({ availableSeats: 10, ticketPrice: 999 });

    const attempt = await request(app)
      .post('/api/payments/attempts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventId: event.id,
        tickets: 3,
        method: 'UPI',
        idempotencyKey: 'idem-fail-1',
        demoInput: {
          upiApp: 'PhonePe',
          upiHandle: 'decline@demoupi',
        },
      });
    expect(attempt.status).toBe(201);

    const confirm = await request(app)
      .post(`/api/payments/${attempt.body.payment.id}/confirm`)
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(confirm.status).toBe(402);
    expect(confirm.body.payment).toMatchObject({
      id: attempt.body.payment.id,
      status: 'FAILED',
      bookingId: null,
    });
    expect(confirm.body.booking).toBeUndefined();

    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.availableSeats).toBe(10);
    expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(0);
    expect(await prisma.ticket.count({ where: { eventId: event.id } })).toBe(0);
  });

  it('prevents duplicate payment attempts via idempotencyKey and duplicate confirmations under concurrency', async () => {
    const { token } = await createTestUserWithToken('USER', 'dup@test.local', 'Dup User');
    const event = await seedEvent({ availableSeats: 10, ticketPrice: 500 });

    const payload = {
      eventId: event.id,
      tickets: 2,
      method: 'UPI',
      idempotencyKey: 'idem-retry-123',
      demoInput: { upiApp: 'BHIM', upiHandle: 'tejas@upi' },
    };

    const firstAttempt = await request(app)
      .post('/api/payments/attempts')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);
    const retryAttempt = await request(app)
      .post('/api/payments/attempts')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    expect(firstAttempt.status).toBe(201);
    expect(retryAttempt.status).toBe(200);
    expect(retryAttempt.body.payment.id).toBe(firstAttempt.body.payment.id);
    expect(await prisma.payment.count()).toBe(1);

    // Concurrent confirmations on the same PENDING payment
    const confirms = await Promise.all(
      [1, 2, 3, 4].map(() =>
        request(app)
          .post(`/api/payments/${firstAttempt.body.payment.id}/confirm`)
          .set('Authorization', `Bearer ${token}`)
          .send({})
      )
    );

    const ok = confirms.filter((r) => r.status === 200);
    const conflicts = confirms.filter((r) => r.status === 409);
    expect(ok).toHaveLength(1);
    expect(conflicts).toHaveLength(3);

    expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(1);
    expect((await prisma.event.findUnique({ where: { id: event.id } }))?.availableSeats).toBe(8);
  });

  it('fails confirmation with 409 if seats become insufficient before payment completes', async () => {
    const { token: aliceToken } = await createTestUserWithToken('USER', 'alice-seat@test.local', 'Alice');
    const { token: bobToken } = await createTestUserWithToken('USER', 'bob-seat@test.local', 'Bob');
    const event = await seedEvent({ availableSeats: 5, ticketPrice: 700 });

    const aliceAttempt = await request(app)
      .post('/api/payments/attempts')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        eventId: event.id,
        tickets: 4,
        method: 'CARD',
        idempotencyKey: 'alice-seats-1',
        demoInput: { cardholderName: 'Alice', cardBrand: 'Demo Visa', last4: '4242' },
      });
    expect(aliceAttempt.status).toBe(201);

    // Bob buys 3 seats directly while Alice's payment is still PENDING
    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ tickets: 3 });

    // Now only 2 seats remain; Alice confirming 4 seats must FAIL with 409
    const aliceConfirm = await request(app)
      .post(`/api/payments/${aliceAttempt.body.payment.id}/confirm`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({});

    expect(aliceConfirm.status).toBe(409);
    expect(aliceConfirm.body.payment.status).toBe('FAILED');
    expect(aliceConfirm.body.payment.bookingId).toBeNull();
    expect((await prisma.event.findUnique({ where: { id: event.id } }))?.availableSeats).toBe(2);
    expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(1);
  });

  it('enforces authentication and strict owner isolation on payment history and details', async () => {
    const { token: aliceToken } = await createTestUserWithToken('USER', 'alice-priv@test.local', 'Alice');
    const { token: bobToken } = await createTestUserWithToken('USER', 'bob-priv@test.local', 'Bob');
    const event = await seedEvent({ availableSeats: 10, ticketPrice: 500 });

    // Unauthenticated
    expect((await request(app).get('/api/payments/me')).status).toBe(401);
    expect((await request(app).post('/api/payments/attempts').send({})).status).toBe(401);

    const aliceAttempt = await request(app)
      .post('/api/payments/attempts')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        eventId: event.id,
        tickets: 1,
        method: 'UPI',
        idempotencyKey: 'alice-priv-1',
        demoInput: { upiApp: 'GPay', upiHandle: 'alice@upi' },
      });
    const paymentId = aliceAttempt.body.payment.id;

    // Bob cannot view or confirm Alice's payment
    expect(
      (
        await request(app)
          .get(`/api/payments/${paymentId}`)
          .set('Authorization', `Bearer ${bobToken}`)
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .post(`/api/payments/${paymentId}/confirm`)
          .set('Authorization', `Bearer ${bobToken}`)
          .send({})
      ).status
    ).toBe(403);

    // Alice confirms and sees payment both in /api/payments/me and attached to /api/bookings/me
    await request(app)
      .post(`/api/payments/${paymentId}/confirm`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({});

    const aliceHistory = await request(app)
      .get('/api/payments/me')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(aliceHistory.status).toBe(200);
    expect(aliceHistory.body.payments).toHaveLength(1);

    const bobHistory = await request(app)
      .get('/api/payments/me')
      .set('Authorization', `Bearer ${bobToken}`);
    expect(bobHistory.status).toBe(200);
    expect(bobHistory.body.payments).toHaveLength(0);

    const aliceBookings = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(aliceBookings.status).toBe(200);
    expect(aliceBookings.body.bookings[0].payment).toMatchObject({
      id: paymentId,
      method: 'UPI',
      status: 'SUCCESS',
      amount: 500,
      isSimulated: true,
    });
  });

  it('rolls back booking, seats, and payment status if ticket generation fails mid-transaction', async () => {
    const { token } = await createTestUserWithToken('USER', 'rb@test.local', 'Rollback User');
    const event = await seedEvent({ availableSeats: 10, ticketPrice: 800 });

    const attempt = await request(app)
      .post('/api/payments/attempts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventId: event.id,
        tickets: 2,
        method: 'NET_BANKING',
        idempotencyKey: 'idem-rollback-1',
        demoInput: { bankCode: 'SBI', bankName: 'State Bank of India (Demo)' },
      });

    const spy = vi
      .spyOn(ticketService, 'issueTicketsForBooking')
      .mockRejectedValueOnce(new Error('Simulated ticket issuance failure'));

    try {
      const confirm = await request(app)
        .post(`/api/payments/${attempt.body.payment.id}/confirm`)
        .set('Authorization', `Bearer ${token}`)
        .send({});
      expect(confirm.status).toBe(500);
    } finally {
      spy.mockRestore();
    }

    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.availableSeats).toBe(10);
    expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(0);
    const payment = await prisma.payment.findUnique({ where: { id: attempt.body.payment.id } });
    expect(payment?.status).toBe('PENDING');
    expect(payment?.bookingId).toBeNull();
  });
});
