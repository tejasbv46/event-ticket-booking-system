import { Booking, BookingStatus, Event } from '@prisma/client';
import { EventDto, toEventDto } from './event.types';
import { IssuedTicketDto } from './ticket.types';

export interface BookingDto {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  event?: EventDto;
  issuedTickets?: IssuedTicketDto[];
}

export function toBookingDto(
  booking: Booking & { event?: Event },
  issuedTickets?: IssuedTicketDto[]
): BookingDto {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    totalPrice: Number(booking.totalPrice),
    status: booking.status,
    bookedAt: booking.bookedAt,
    cancelledAt: booking.cancelledAt,
    ...(booking.event ? { event: toEventDto(booking.event) } : {}),
    ...(issuedTickets ? { issuedTickets } : {}),
  };
}
