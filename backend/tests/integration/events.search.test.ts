import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { createTestUserWithToken } from '../helpers/auth';
import { resetTestDatabase } from '../helpers/db';

const app = createApp();

describe('GET /api/events/search', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function seedSampleEvents() {
    const day = 24 * 60 * 60 * 1000;
    const now = Date.now();

    await prisma.event.createMany({
      data: [
        {
          eventCode: 'CON-1',
          name: 'Midnight Jazz Concert',
          venue: 'Blue Note Hall',
          category: 'concert',
          dateTime: new Date(now + 3 * day),
          ticketPrice: 799,
          availableSeats: 100,
        },
        {
          eventCode: 'TECH-1',
          name: 'TypeScript Summit',
          venue: 'Grand Convention Center',
          category: 'conference',
          dateTime: new Date(now + 10 * day),
          ticketPrice: 1899,
          availableSeats: 200,
        },
        {
          eventCode: 'SPT-1',
          name: 'City Derby Finals',
          venue: 'Grand Stadium',
          category: 'sports',
          dateTime: new Date(now + 20 * day),
          ticketPrice: 999,
          availableSeats: 500,
        },
        {
          eventCode: 'PAST-1',
          name: 'Expired Jazz Night',
          venue: 'Blue Note Hall',
          category: 'concert',
          dateTime: new Date(now - 2 * day),
          ticketPrice: 399,
          availableSeats: 20,
        },
      ],
    });
  }

  it('filters events by name, venue, and category case-insensitively', async () => {
    await seedSampleEvents();
    const { token } = await createTestUserWithToken('USER');

    const byName = await request(app)
      .get('/api/events/search')
      .query({ name: 'jazz' })
      .set('Authorization', `Bearer ${token}`);
    expect(byName.status).toBe(200);
    expect(byName.body.events).toHaveLength(1);
    expect(byName.body.events[0].eventCode).toBe('CON-1');

    const byVenue = await request(app)
      .get('/api/events/search')
      .query({ venue: 'grand' })
      .set('Authorization', `Bearer ${token}`);
    expect(byVenue.status).toBe(200);
    expect(byVenue.body.events).toHaveLength(2);

    const byCategory = await request(app)
      .get('/api/events/search')
      .query({ category: 'CONFERENCE' })
      .set('Authorization', `Bearer ${token}`);
    expect(byCategory.status).toBe(200);
    expect(byCategory.body.events).toHaveLength(1);
    expect(byCategory.body.events[0].eventCode).toBe('TECH-1');
  });

  it('filters events by date range and price range', async () => {
    await seedSampleEvents();
    const { token } = await createTestUserWithToken('USER');
    const day = 24 * 60 * 60 * 1000;
    const now = Date.now();

    const byDateRange = await request(app)
      .get('/api/events/search')
      .query({
        startDate: new Date(now + 5 * day).toISOString(),
        endDate: new Date(now + 15 * day).toISOString(),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(byDateRange.status).toBe(200);
    expect(byDateRange.body.events).toHaveLength(1);
    expect(byDateRange.body.events[0].eventCode).toBe('TECH-1');

    const byPriceRange = await request(app)
      .get('/api/events/search')
      .query({ minPrice: '500', maxPrice: '1200' })
      .set('Authorization', `Bearer ${token}`);
    expect(byPriceRange.status).toBe(200);
    expect(byPriceRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'CON-1',
      'SPT-1',
    ]);
  });

  it('supports combined filters and general q search', async () => {
    await seedSampleEvents();
    const { token } = await createTestUserWithToken('USER');

    const res = await request(app)
      .get('/api/events/search')
      .query({ q: 'grand', maxPrice: '1200' })
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(1);
    expect(res.body.events[0].eventCode).toBe('SPT-1');
  });

  it('rejects invalid search query parameters with 400', async () => {
    const { token } = await createTestUserWithToken('USER');
    const now = Date.now();

    const badQueries = [
      { minPrice: '-10' },
      { minPrice: '200', maxPrice: '100' },
      { startDate: 'not-a-date' },
      {
        startDate: new Date(now + 10 * 86400000).toISOString(),
        endDate: new Date(now + 2 * 86400000).toISOString(),
      },
    ];

    for (const query of badQueries) {
      const res = await request(app)
        .get('/api/events/search')
        .query(query)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(400);
    }
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/events/search').query({ name: 'jazz' });
    expect(res.status).toBe(401);
  });
});
