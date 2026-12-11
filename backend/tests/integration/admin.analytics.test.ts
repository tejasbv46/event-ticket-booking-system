import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { createTestUserWithToken } from '../helpers/auth';
import { resetTestDatabase } from '../helpers/db';

const app = createApp();

describe('GET /api/admin/analytics/* (Organizer Analytics)', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function seedAnalyticsFixture() {
    const { user: userA } = await createTestUserWithToken('USER', 'user-a@test.local', 'User A');
    const { user: userB } = await createTestUserWithToken('USER', 'user-b@test.local', 'User B');

    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    // Event 1: Upcoming concert, 100 total capacity (70 left + 30 confirmed sold), past price changed later
    const concert = await prisma.event.create({
      data: {
        eventCode: 'MUM-JAZZ-27',
        name: 'Mumbai Jazz Night',
        venue: 'NCPA Mumbai',
        category: 'concert',
        dateTime: new Date(now + 14 * dayMs),
        ticketPrice: 1000,
        availableSeats: 70,
      },
    });

    // Event 2: Upcoming conference, 50 total capacity (45 left + 5 confirmed sold)
    const conf = await prisma.event.create({
      data: {
        eventCode: 'BLR-CONF-27',
        name: 'Bengaluru Tech Summit',
        venue: 'BIEC Bengaluru',
        category: 'conference',
        dateTime: new Date(now + 21 * dayMs),
        ticketPrice: 2500,
        availableSeats: 45,
      },
    });

    // Event 3: Past sports event, 40 total capacity (30 left + 10 confirmed sold)
    const pastMatch = await prisma.event.create({
      data: {
        eventCode: 'DEL-T20-25',
        name: 'Delhi Classic T20',
        venue: 'Arun Jaitley Stadium',
        category: 'sports',
        dateTime: new Date(now - 5 * dayMs),
        ticketPrice: 1500,
        availableSeats: 30,
      },
    });

    // Bookings with explicit bookedAt dates & historical price snapshots
    await prisma.booking.createMany({
      data: [
        {
          userId: userA.id,
          eventId: concert.id,
          tickets: 20,
          totalPrice: 20000, // 20 * ₹1,000 snapshot
          status: 'CONFIRMED',
          bookedAt: new Date('2026-10-05T10:00:00.000Z'),
        },
        {
          userId: userB.id,
          eventId: concert.id,
          tickets: 10,
          totalPrice: 8000, // historical discounted price ₹800/ticket snapshot
          status: 'CONFIRMED',
          bookedAt: new Date('2026-11-12T14:30:00.000Z'),
        },
        {
          userId: userA.id,
          eventId: concert.id,
          tickets: 4,
          totalPrice: 4000,
          status: 'CANCELLED',
          bookedAt: new Date('2026-11-12T16:00:00.000Z'),
          cancelledAt: new Date('2026-11-13T09:00:00.000Z'),
        },
        {
          userId: userB.id,
          eventId: conf.id,
          tickets: 5,
          totalPrice: 12500,
          status: 'CONFIRMED',
          bookedAt: new Date('2026-11-12T18:00:00.000Z'),
        },
        {
          userId: userA.id,
          eventId: pastMatch.id,
          tickets: 10,
          totalPrice: 15000,
          status: 'CONFIRMED',
          bookedAt: new Date('2026-10-20T08:15:00.000Z'),
        },
        {
          userId: userB.id,
          eventId: pastMatch.id,
          tickets: 2,
          totalPrice: 3000,
          status: 'CANCELLED',
          bookedAt: new Date('2026-10-20T09:00:00.000Z'),
          cancelledAt: new Date('2026-10-21T11:00:00.000Z'),
        },
      ],
    });

    // Mutate event ticketPrice afterward to prove analytics uses booking price snapshot
    await prisma.event.update({
      where: { id: concert.id },
      data: { ticketPrice: 9999 },
    });

    return { concert, conf, pastMatch };
  }

  it('allows ADMIN and forbids USER (403) and unauthenticated requests (401)', async () => {
    const { token: userToken } = await createTestUserWithToken('USER');
    const { token: adminToken } = await createTestUserWithToken('ADMIN');

    const endpoints = [
      '/api/admin/analytics/overview',
      '/api/admin/analytics/revenue',
      '/api/admin/analytics/events',
      '/api/admin/analytics/bookings',
    ];

    for (const endpoint of endpoints) {
      const unauth = await request(app).get(endpoint);
      expect(unauth.status).toBe(401);

      const userRes = await request(app)
        .get(endpoint)
        .set('Authorization', `Bearer ${userToken}`);
      expect(userRes.status).toBe(403);

      const adminRes = await request(app)
        .get(endpoint)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(200);
    }
  });

  it('handles empty datasets gracefully across all analytics endpoints', async () => {
    const { token: adminToken } = await createTestUserWithToken('ADMIN');

    const overviewRes = await request(app)
      .get('/api/admin/analytics/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.overview).toMatchObject({
      totalEvents: 0,
      upcomingEvents: 0,
      totalTicketsSold: 0,
      grossBookingValue: 0,
      netConfirmedBookingValue: 0,
      cancelledBookingValue: 0,
      totalConfirmedBookings: 0,
      cancelledBookings: 0,
    });

    const revenueRes = await request(app)
      .get('/api/admin/analytics/revenue')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(revenueRes.status).toBe(200);
    expect(revenueRes.body).toEqual({ granularity: 'day', series: [] });

    const eventsRes = await request(app)
      .get('/api/admin/analytics/events')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(eventsRes.status).toBe(200);
    expect(eventsRes.body).toEqual({ events: [], popularEvents: [] });

    const bookingsRes = await request(app)
      .get('/api/admin/analytics/bookings')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(bookingsRes.status).toBe(200);
    expect(bookingsRes.body.bookings).toMatchObject({
      totalBookings: 0,
      confirmedBookings: 0,
      cancelledBookings: 0,
      confirmedTickets: 0,
      cancelledTickets: 0,
      grossBookingValue: 0,
      netConfirmedBookingValue: 0,
      cancelledBookingValue: 0,
      confirmationRatePercent: 0,
      cancellationRatePercent: 0,
    });
  });

  it('computes overview statistics using booking snapshots and excludes cancelled bookings from net value', async () => {
    await seedAnalyticsFixture();
    const { token: adminToken } = await createTestUserWithToken('ADMIN');

    const res = await request(app)
      .get('/api/admin/analytics/overview')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    // Confirmed tickets: 20 + 10 + 5 + 10 = 45
    // Net confirmed booking value: 20000 + 8000 + 12500 + 15000 = 55500
    // Cancelled booking value: 4000 + 3000 = 7000
    // Gross booking value: 55500 + 7000 = 62500
    expect(res.body.overview).toMatchObject({
      totalEvents: 3,
      upcomingEvents: 2,
      totalTicketsSold: 45,
      grossBookingValue: 62500,
      netConfirmedBookingValue: 55500,
      cancelledBookingValue: 7000,
      totalConfirmedBookings: 4,
      cancelledBookings: 2,
    });
    expect(res.body.overview.revenueBasisNote).toMatch(/snapshot/i);
    expect(res.body.overview.revenueBasisNote).not.toMatch(/actual collected/i);
  });

  it('returns daily and monthly revenue time series and supports date-range filtering', async () => {
    await seedAnalyticsFixture();
    const { token: adminToken } = await createTestUserWithToken('ADMIN');

    // Monthly series across all data
    const monthlyRes = await request(app)
      .get('/api/admin/analytics/revenue')
      .query({ granularity: 'month' })
      .set('Authorization', `Bearer ${adminToken}`);

    expect(monthlyRes.status).toBe(200);
    expect(monthlyRes.body.granularity).toBe('month');
    expect(monthlyRes.body.series).toEqual([
      {
        period: '2026-10',
        confirmedBookingValue: 35000,
        grossBookingValue: 38000,
        cancelledBookingValue: 3000,
        confirmedBookings: 2,
        ticketsSold: 20 + 10,
      },
      {
        period: '2026-11',
        confirmedBookingValue: 20500,
        grossBookingValue: 24500,
        cancelledBookingValue: 4000,
        confirmedBookings: 2,
        ticketsSold: 10 + 5,
      },
    ]);

    // Date-range filtered daily series (November only)
    const novDailyRes = await request(app)
      .get('/api/admin/analytics/revenue')
      .query({
        granularity: 'day',
        startDate: '2026-11-01T00:00:00.000Z',
        endDate: '2026-11-30T23:59:59.999Z',
      })
      .set('Authorization', `Bearer ${adminToken}`);

    expect(novDailyRes.status).toBe(200);
    expect(novDailyRes.body.series).toEqual([
      {
        period: '2026-11-12',
        confirmedBookingValue: 20500,
        grossBookingValue: 24500,
        cancelledBookingValue: 4000,
        confirmedBookings: 2,
        ticketsSold: 15,
      },
    ]);
  });

  it('computes per-event ticket sales, capacity utilization, and popular events ranking', async () => {
    const { concert, conf, pastMatch } = await seedAnalyticsFixture();
    const { token: adminToken } = await createTestUserWithToken('ADMIN');

    const res = await request(app)
      .get('/api/admin/analytics/events')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(3);

    const concertStats = res.body.events.find((e: { eventId: string }) => e.eventId === concert.id);
    const confStats = res.body.events.find((e: { eventId: string }) => e.eventId === conf.id);
    const matchStats = res.body.events.find((e: { eventId: string }) => e.eventId === pastMatch.id);

    expect(concertStats).toMatchObject({
      eventCode: 'MUM-JAZZ-27',
      availableSeats: 70,
      confirmedTicketsSold: 30,
      totalCapacity: 100,
      capacityUtilizationPercent: 30,
      confirmedBookingValue: 28000,
      grossBookingValue: 32000,
    });
    expect(confStats).toMatchObject({
      eventCode: 'BLR-CONF-27',
      availableSeats: 45,
      confirmedTicketsSold: 5,
      totalCapacity: 50,
      capacityUtilizationPercent: 10,
      confirmedBookingValue: 12500,
      grossBookingValue: 12500,
    });
    expect(matchStats).toMatchObject({
      eventCode: 'DEL-T20-25',
      availableSeats: 30,
      confirmedTicketsSold: 10,
      totalCapacity: 40,
      capacityUtilizationPercent: 25,
      confirmedBookingValue: 15000,
      grossBookingValue: 18000,
    });

    // Popular events ranked descending by confirmedTicketsSold
    expect(res.body.popularEvents.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'MUM-JAZZ-27',
      'DEL-T20-25',
      'BLR-CONF-27',
    ]);
  });

  it('computes booking statistics (confirmed vs cancelled) and supports date filtering', async () => {
    await seedAnalyticsFixture();
    const { token: adminToken } = await createTestUserWithToken('ADMIN');

    const res = await request(app)
      .get('/api/admin/analytics/bookings')
      .query({
        startDate: '2026-10-01T00:00:00.000Z',
        endDate: '2026-10-31T23:59:59.999Z',
      })
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    // October: 2 confirmed (20 + 10 tickets, ₹35,000), 1 cancelled (2 tickets, ₹3,000)
    expect(res.body.bookings).toMatchObject({
      totalBookings: 3,
      confirmedBookings: 2,
      cancelledBookings: 1,
      confirmedTickets: 30,
      cancelledTickets: 2,
      grossBookingValue: 38000,
      netConfirmedBookingValue: 35000,
      cancelledBookingValue: 3000,
      confirmationRatePercent: 66.67,
      cancellationRatePercent: 33.33,
    });
  });

  it('rejects invalid date filters and inverted date ranges with 400', async () => {
    const { token: adminToken } = await createTestUserWithToken('ADMIN');

    const badDate = await request(app)
      .get('/api/admin/analytics/revenue')
      .query({ startDate: 'not-a-valid-date' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badDate.status).toBe(400);

    const invertedRange = await request(app)
      .get('/api/admin/analytics/overview')
      .query({
        startDate: '2026-12-10T00:00:00.000Z',
        endDate: '2026-12-01T00:00:00.000Z',
      })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invertedRange.status).toBe(400);

    const badGranularity = await request(app)
      .get('/api/admin/analytics/revenue')
      .query({ granularity: 'hourly' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badGranularity.status).toBe(400);
  });
});
