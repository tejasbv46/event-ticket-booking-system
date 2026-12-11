import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { createTestUserWithToken } from '../helpers/auth';
import { resetTestDatabase } from '../helpers/db';

const app = createApp();

describe('GET /api/events', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns only upcoming events ordered chronologically for authenticated USER', async () => {
    const { token } = await createTestUserWithToken('USER');
    const now = Date.now();

    await prisma.event.createMany({
      data: [
        {
          eventCode: 'PAST-1',
          name: 'Past Concert',
          venue: 'Old Hall',
          category: 'concert',
          dateTime: new Date(now - 24 * 60 * 60 * 1000),
          ticketPrice: 499,
          availableSeats: 50,
        },
        {
          eventCode: 'FUT-2',
          name: 'Later Conference',
          venue: 'Expo Center',
          category: 'conference',
          dateTime: new Date(now + 10 * 24 * 60 * 60 * 1000),
          ticketPrice: 1499,
          availableSeats: 80,
        },
        {
          eventCode: 'FUT-1',
          name: 'Sooner Match',
          venue: 'National Stadium',
          category: 'sports',
          dateTime: new Date(now + 2 * 24 * 60 * 60 * 1000),
          ticketPrice: 799.5,
          availableSeats: 120,
        },
      ],
    });

    const res = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(2);
    expect(res.body.events[0]).toMatchObject({
      eventCode: 'FUT-1',
      name: 'Sooner Match',
      ticketPrice: 799.5,
    });
    expect(res.body.events[1]).toMatchObject({
      eventCode: 'FUT-2',
      name: 'Later Conference',
      ticketPrice: 1499,
    });
  });

  it('returns an empty list when no upcoming events exist', async () => {
    const { token } = await createTestUserWithToken('ADMIN');

    const res = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.events).toEqual([]);
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/events');
    expect(res.status).toBe(401);
  });
});
