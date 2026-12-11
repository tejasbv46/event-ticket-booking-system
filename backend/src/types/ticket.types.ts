import { BookingStatus, TicketStatus } from '@prisma/client';

export interface IssuedTicketDto {
  id: string;
  ticketCode: string;
  status: TicketStatus;
  issuedAt: Date;
  qrToken: string;
}

export interface TicketEventSummaryDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
}

export interface TicketBookingSummaryDto {
  id: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: Date;
}

export interface DigitalTicketDto {
  id: string;
  ticketCode: string;
  bookingId: string;
  eventId: string;
  status: TicketStatus;
  issuedAt: Date;
  usedAt: Date | null;
  event?: TicketEventSummaryDto;
  booking?: TicketBookingSummaryDto;
}

export interface ReissuedTicketDto extends DigitalTicketDto {
  qrToken: string;
}

export type TicketVerificationStatus =
  | 'SUCCESS'
  | 'ALREADY_USED'
  | 'CANCELLED'
  | 'OUTSIDE_CHECKIN_WINDOW'
  | 'NOT_FOUND'
  | 'INVALID';

export interface VerifiedTicketSummaryDto {
  id: string;
  ticketCode: string;
  status: TicketStatus;
  issuedAt: Date;
  usedAt: Date | null;
  event?: TicketEventSummaryDto;
}

export interface TicketVerificationResponseDto {
  status: TicketVerificationStatus;
  message: string;
  ticket?: VerifiedTicketSummaryDto;
}

export interface TicketHistoryItemDto {
  id: string;
  ticketCode: string;
  status: TicketStatus;
  issuedAt: Date;
  usedAt: Date | null;
  event: TicketEventSummaryDto;
  holder: {
    id: string;
    name: string;
    email: string;
  };
  checkedInBy: {
    id: string;
    name: string;
    email: string;
  } | null;
}
