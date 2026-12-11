import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { createTestUserWithToken } from '../helpers/auth';
import { resetTestDatabase } from '../helpers/db';

const app = createApp();

const futureIso = () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

describe('POST /api/events', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('allows ADMIN to create a new event and returns 201', async () => {
    const { token } = await createTestUserWithToken('ADMIN');
    const dateTime = futureIso();

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventCode: 'ROCK-2026',
        name: 'Summer Rock Fest',
        venue: 'City Arena',
        category: 'concert',
        dateTime,
        ticketPrice: 799.5,
        availableSeats: 200,
      });

    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({
      eventCode: 'ROCK-2026',
      name: 'Summer Rock Fest',
      venue: 'City Arena',
      category: 'concert',
      ticketPrice: 799.5,
      availableSeats: 200,
    });
    expect(res.body.event.id).toBeTypeOf('string');
  });

  it('rejects regular USER with 403 Forbidden', async () => {
    const { token } = await createTestUserWithToken('USER');

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventCode: 'CONF-2026',
        name: 'Tech Summit',
        venue: 'Convention Center',
        category: 'conference',
        dateTime: futureIso(),
        ticketPrice: 120,
        availableSeats: 100,
      });

    expect(res.status).toBe(403);
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).post('/api/events').send({
      eventCode: 'CONF-2026',
      name: 'Tech Summit',
      venue: 'Convention Center',
      category: 'conference',
      dateTime: futureIso(),
      ticketPrice: 120,
      availableSeats: 100,
    });

    expect(res.status).toBe(401);
  });

  it('rejects duplicate eventCode with 409 Conflict', async () => {
    const { token } = await createTestUserWithToken('ADMIN');
    const payload = {
      eventCode: 'CONF-2026',
      name: 'Tech Summit',
      venue: 'Convention Center',
      category: 'conference',
      dateTime: futureIso(),
      ticketPrice: 120,
      availableSeats: 100,
    };

    const first = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);
    expect(first.status).toBe(201);

    const duplicate = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...payload, eventCode: ' conf-2026 ', name: 'Another Event' });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.message).toMatch(/event code/i);
  });

  it('rejects invalid event payloads with 400', async () => {
    const { token } = await createTestUserWithToken('ADMIN');

    const invalidPayloads = [
      {},
      {
        eventCode: '',
        name: 'Test',
        venue: 'Arena',
        category: 'sports',
        dateTime: futureIso(),
        ticketPrice: 10,
        availableSeats: 10,
      },
      {
        eventCode: 'EV-1',
        name: 'Test',
        venue: 'Arena',
        category: 'sports',
        dateTime: 'not-a-date',
        ticketPrice: 10,
        availableSeats: 10,
      },
      {
        eventCode: 'EV-2',
        name: 'Test',
        venue: 'Arena',
        category: 'sports',
        dateTime: futureIso(),
        ticketPrice: -5,
        availableSeats: 10,
      },
      {
        eventCode: 'EV-3',
        name: 'Test',
        venue: 'Arena',
        category: 'sports',
        dateTime: futureIso(),
        ticketPrice: 10,
        availableSeats: -1,
      },
      {
        eventCode: 'EV-4',
        name: 'Test',
        venue: 'Arena',
        category: 'sports',
        dateTime: futureIso(),
        ticketPrice: 10,
        availableSeats: 10.5,
      },
    ];

    for (const payload of invalidPayloads) {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send(payload);
      expect(res.status).toBe(400);
    }
  });

  it('persists optional event poster imageUrl and rejects invalid imageUrl formats', async () => {
    const { token } = await createTestUserWithToken('ADMIN');

    const okRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventCode: 'POSTER-01',
        name: 'Indie Concert Night',
        venue: 'Whitefield Arena',
        category: 'concert',
        dateTime: futureIso(),
        ticketPrice: 1499,
        availableSeats: 50,
        imageUrl: '/posters/indie-acoustic.jpg',
      });
    expect(okRes.status).toBe(201);
    expect(okRes.body.event.imageUrl).toBe('/posters/indie-acoustic.jpg');

    const badRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventCode: 'POSTER-02',
        name: 'Bad Poster Event',
        venue: 'Arena',
        category: 'concert',
        dateTime: futureIso(),
        ticketPrice: 999,
        availableSeats: 50,
        imageUrl: 'javascript:alert(1)',
      });
    expect(badRes.status).toBe(400);
  });
});
