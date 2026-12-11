import { Event } from '@prisma/client';

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  availableSeats: number;
  imageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Maps a Prisma Event model to a plain JSON-friendly DTO with numeric ticketPrice.
 */
export function toEventDto(event: Event): EventDto {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime,
    ticketPrice: Number(event.ticketPrice),
    availableSeats: event.availableSeats,
    imageUrl: event.imageUrl ?? null,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}
