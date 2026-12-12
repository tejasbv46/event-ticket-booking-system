import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingsApi from '../api/bookings.api';
import * as eventsApi from '../api/events.api';
import * as paymentsApi from '../api/payments.api';
import { renderAppAt } from '../test/testUtils';
import { EventItem, User } from '../types/models';

vi.mock('../api/events.api');
vi.mock('../api/bookings.api');
vi.mock('../api/payments.api');

const regularUser: User = {
  id: 'u-1',
  name: 'Alice',
  email: 'alice@example.com',
  role: 'USER',
  createdAt: new Date().toISOString(),
};

const futureDate = new Date(Date.now() + 7 * 86400000).toISOString();

const sampleEvent: EventItem = {
  id: 'e-1',
  eventCode: 'MUM-JAZZ',
  name: 'Mumbai Jazz Night',
  venue: 'NCPA Mumbai',
  category: 'concert',
  dateTime: futureDate,
  ticketPrice: 799,
  availableSeats: 20,
  createdAt: futureDate,
  updatedAt: futureDate,
};

describe('Simulated Indian Payment Checkout & Payment History Flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    vi.mocked(eventsApi.listUpcomingEvents).mockResolvedValue([sampleEvent]);
  });

  it('displays demo disclaimer, INR total, UPI QR, Card validation without leaking CVV, and Net Banking confirmation', async () => {
    const user = userEvent.setup();

    vi.mocked(paymentsApi.createPaymentAttempt).mockResolvedValue({
      id: 'pay-1',
      userId: 'u-1',
      eventId: 'e-1',
      bookingId: null,
      tickets: 2,
      amount: 1598,
      currency: 'INR',
      method: 'CARD',
      status: 'PENDING',
      transactionRef: 'TXN-DEMO-123456',
      isSimulated: true,
      failureReason: null,
      processedAt: null,
      createdAt: futureDate,
    });

    vi.mocked(paymentsApi.confirmMockPayment).mockResolvedValue({
      payment: {
        id: 'pay-1',
        userId: 'u-1',
        eventId: 'e-1',
        bookingId: 'b-1',
        tickets: 2,
        amount: 1598,
        currency: 'INR',
        method: 'CARD',
        status: 'SUCCESS',
        transactionRef: 'TXN-DEMO-123456',
        isSimulated: true,
        failureReason: null,
        processedAt: futureDate,
        createdAt: futureDate,
      },
      booking: {
        id: 'b-1',
        userId: 'u-1',
        eventId: 'e-1',
        tickets: 2,
        totalPrice: 1598,
        status: 'CONFIRMED',
        bookedAt: futureDate,
        cancelledAt: null,
        event: sampleEvent,
        issuedTickets: [
          {
            id: 'tkt-1',
            ticketCode: 'TKT-AAA111',
            status: 'ACTIVE',
            issuedAt: futureDate,
            qrToken: 'qr-secret-token-1',
          },
        ],
      },
    });

    renderAppAt(['/checkout?eventId=e-1&tickets=2'], regularUser);

    expect(await screen.findByText(/simulated \/ demo payment/i)).toBeInTheDocument();
    expect(screen.getByText('Mumbai Jazz Night')).toBeInTheDocument();
    expect(screen.getByText('₹1,598.00')).toBeInTheDocument();

    // Default UPI tab shows demo QR + warning
    expect(screen.getByText(/not a real payment qr/i)).toBeInTheDocument();
    expect(screen.getByText(/stagepass\.demo@okaxis/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /pay ₹1,598\.00 \(demo\)/i })).toBeInTheDocument();

    // Switch to Net Banking tab & verify Indian banks
    await user.click(screen.getByRole('button', { name: /net banking/i }));
    expect(screen.getByLabelText(/select indian bank/i)).toBeInTheDocument();

    // Switch to Credit/Debit Card tab & enter demo card info
    await user.click(screen.getByRole('button', { name: /credit\/debit card/i }));
    await user.type(screen.getByLabelText(/cardholder name/i), 'Alice');
    await user.type(screen.getByLabelText(/card number/i), '4242424242424242');
    await user.type(screen.getByLabelText(/expiry date/i), '12/28');
    await user.type(screen.getByLabelText(/cvv/i), '123');

    await user.click(screen.getByRole('button', { name: /pay ₹1,598\.00 \(demo\)/i }));

    await waitFor(() => {
      expect(paymentsApi.createPaymentAttempt).toHaveBeenCalledTimes(1);
    });

    const sentPayload = vi.mocked(paymentsApi.createPaymentAttempt).mock.calls[0][0];
    expect(JSON.stringify(sentPayload)).not.toContain('4242424242424242');
    expect(JSON.stringify(sentPayload)).not.toContain('"cvv"');
    expect(sentPayload.demoInput).toMatchObject({
      cardholderName: 'Alice',
      last4: '4242',
    });

    expect(await screen.findByRole('heading', { name: /booking confirmed/i })).toBeInTheDocument();
    expect(screen.getByText('TXN-DEMO-123456')).toBeInTheDocument();
  });

  it('shows failure state on declined payment and renders payment details on My Bookings', async () => {
    const user = userEvent.setup();

    vi.mocked(paymentsApi.createPaymentAttempt).mockResolvedValue({
      id: 'pay-fail',
      userId: 'u-1',
      eventId: 'e-1',
      bookingId: null,
      tickets: 1,
      amount: 799,
      currency: 'INR',
      method: 'NET_BANKING',
      status: 'PENDING',
      transactionRef: 'TXN-DEMO-FAIL99',
      isSimulated: true,
      failureReason: null,
      processedAt: null,
      createdAt: futureDate,
    });

    vi.mocked(paymentsApi.confirmMockPayment).mockResolvedValue({
      payment: {
        id: 'pay-fail',
        userId: 'u-1',
        eventId: 'e-1',
        bookingId: null,
        tickets: 1,
        amount: 799,
        currency: 'INR',
        method: 'NET_BANKING',
        status: 'FAILED',
        transactionRef: 'TXN-DEMO-FAIL99',
        isSimulated: true,
        failureReason: 'Simulated bank authorization declined.',
        processedAt: futureDate,
        createdAt: futureDate,
      },
    });

    renderAppAt(['/checkout?eventId=e-1&tickets=1'], regularUser);

    await user.click(await screen.findByRole('button', { name: /net banking/i }));
    await user.click(screen.getByRole('button', { name: /pay ₹799\.00 \(demo\)/i }));

    // Simulated Net Banking confirmation screen
    expect(await screen.findByText(/demo bank authorization/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /complete demo bank payment/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/simulated bank authorization declined/i);

    // Check My Bookings payment history display
    vi.mocked(bookingsApi.getMyBookings).mockResolvedValue([
      {
        id: 'b-99',
        userId: 'u-1',
        eventId: 'e-1',
        tickets: 2,
        totalPrice: 1598,
        status: 'CONFIRMED',
        bookedAt: futureDate,
        cancelledAt: null,
        event: sampleEvent,
        payment: {
          id: 'pay-99',
          method: 'UPI',
          status: 'SUCCESS',
          transactionRef: 'TXN-DEMO-999111',
          amount: 1598,
          isSimulated: true,
          processedAt: futureDate,
        },
      },
    ]);
    vi.mocked(paymentsApi.getMyPayments).mockResolvedValue([]);

    cleanup();
    renderAppAt(['/bookings'], regularUser);
    expect(await screen.findByText('TXN-DEMO-999111')).toBeInTheDocument();
    expect(screen.getByText('UPI')).toBeInTheDocument();
    expect(screen.getByText('SUCCESS')).toBeInTheDocument();
  });
});
