import { Event, Payment, PaymentMethod, PaymentStatus } from '@prisma/client';

export interface PaymentSummaryDto {
  id: string;
  method: PaymentMethod;
  status: PaymentStatus;
  transactionRef: string;
  amount: number;
  currency: string;
  isSimulated: boolean;
  processedAt: Date | null;
  displayMeta?: Record<string, unknown> | null;
}

export interface PaymentDto extends PaymentSummaryDto {
  userId: string;
  eventId: string;
  bookingId: string | null;
  tickets: number;
  failureReason: string | null;
  createdAt: Date;
  event?: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    dateTime: Date;
  };
}

export function toPaymentSummaryDto(payment: Payment): PaymentSummaryDto {
  return {
    id: payment.id,
    method: payment.method,
    status: payment.status,
    transactionRef: payment.transactionRef,
    amount: Number(payment.amount),
    currency: payment.currency,
    isSimulated: payment.isSimulated,
    processedAt: payment.processedAt,
    displayMeta: (payment.displayMeta as Record<string, unknown> | null) ?? null,
  };
}

export function toPaymentDto(payment: Payment & { event?: Event | null }): PaymentDto {
  return {
    ...toPaymentSummaryDto(payment),
    userId: payment.userId,
    eventId: payment.eventId,
    bookingId: payment.bookingId,
    tickets: payment.tickets,
    failureReason: payment.failureReason,
    createdAt: payment.createdAt,
    ...(payment.event
      ? {
          event: {
            id: payment.event.id,
            eventCode: payment.event.eventCode,
            name: payment.event.name,
            venue: payment.event.venue,
            dateTime: payment.event.dateTime,
          },
        }
      : {}),
  };
}
