import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { CreateEventInput, SearchEventsQuery, UpdateEventInput } from '../schemas/event.schema';
import { EventDto, toEventDto } from '../types/event.types';
import { ConflictError, NotFoundError } from '../utils/errors';

/**
 * Ensures no other event already uses the given event code.
 */
async function ensureUniqueEventCode(eventCode: string, excludeEventId?: string): Promise<void> {
  const existing = await prisma.event.findFirst({
    where: {
      eventCode,
      ...(excludeEventId ? { id: { not: excludeEventId } } : {}),
    },
    select: { id: true },
  });

  if (existing) {
    throw new ConflictError(`An event with event code "${eventCode}" already exists`);
  }
}

/**
 * Creates a new event after verifying the event code is unique.
 */
export async function createEvent(input: CreateEventInput): Promise<EventDto> {
  await ensureUniqueEventCode(input.eventCode);

  const created = await prisma.event.create({
    data: {
      eventCode: input.eventCode,
      name: input.name,
      venue: input.venue,
      category: input.category,
      dateTime: input.dateTime,
      ticketPrice: input.ticketPrice,
      availableSeats: input.availableSeats,
      ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
    },
  });

  return toEventDto(created);
}

/**
 * Lists all upcoming events ordered chronologically by event dateTime.
 */
export async function listUpcomingEvents(): Promise<EventDto[]> {
  const events = await prisma.event.findMany({
    where: {
      dateTime: {
        gt: new Date(),
      },
    },
    orderBy: {
      dateTime: 'asc',
    },
  });

  return events.map(toEventDto);
}

/**
 * Searches events by name, venue, category, keyword q, date range, and/or price range.
 * Defaults to upcoming events when no explicit date bounds are provided.
 */
export async function searchEvents(query: SearchEventsQuery): Promise<EventDto[]> {
  const where: Prisma.EventWhereInput = {};

  if (query.q) {
    where.OR = [
      { name: { contains: query.q, mode: 'insensitive' } },
      { venue: { contains: query.q, mode: 'insensitive' } },
      { category: { contains: query.q, mode: 'insensitive' } },
      { eventCode: { contains: query.q, mode: 'insensitive' } },
    ];
  }

  if (query.name) {
    where.name = { contains: query.name, mode: 'insensitive' };
  }
  if (query.venue) {
    where.venue = { contains: query.venue, mode: 'insensitive' };
  }
  if (query.category) {
    where.category = { equals: query.category, mode: 'insensitive' };
  }

  if (query.startDate || query.endDate) {
    where.dateTime = {
      ...(query.startDate ? { gte: query.startDate } : {}),
      ...(query.endDate ? { lte: query.endDate } : {}),
    };
  } else {
    where.dateTime = { gt: new Date() };
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    where.ticketPrice = {
      ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
      ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
    };
  }

  const events = await prisma.event.findMany({
    where,
    orderBy: { dateTime: 'asc' },
  });

  return events.map(toEventDto);
}

/**
 * Updates an existing event while enforcing unique event codes across other events.
 */
export async function updateEvent(id: string, input: UpdateEventInput): Promise<EventDto> {
  const existing = await prisma.event.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) {
    throw new NotFoundError('Event not found');
  }

  if (input.eventCode) {
    await ensureUniqueEventCode(input.eventCode, id);
  }

  const updated = await prisma.event.update({
    where: { id },
    data: input,
  });

  return toEventDto(updated);
}

/**
 * Deletes an event if it exists and has no associated bookings.
 */
export async function deleteEvent(id: string): Promise<void> {
  const existing = await prisma.event.findUnique({
    where: { id },
    select: {
      id: true,
      _count: { select: { bookings: true } },
    },
  });

  if (!existing) {
    throw new NotFoundError('Event not found');
  }

  if (existing._count.bookings > 0) {
    throw new ConflictError('Cannot delete event with existing bookings');
  }

  try {
    await prisma.event.delete({ where: { id } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
      throw new ConflictError('Cannot delete event with existing bookings');
    }
    throw err;
  }
}

/**
 * Atomically increments available seats for an event so concurrent seat additions never lose updates.
 */
export async function addSeatsToEvent(id: string, seats: number): Promise<EventDto> {
  try {
    const updated = await prisma.event.update({
      where: { id },
      data: {
        availableSeats: {
          increment: seats,
        },
      },
    });

    return toEventDto(updated);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
      throw new NotFoundError('Event not found');
    }
    throw err;
  }
}
