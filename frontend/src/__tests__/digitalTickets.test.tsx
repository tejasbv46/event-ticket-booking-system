import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as eventsApi from '../api/events.api';
import * as paymentsApi from '../api/payments.api';
import * as ticketsApi from '../api/tickets.api';
import { renderAppAt } from '../test/testUtils';
import { DigitalTicketItem, EventItem, User } from '../types/models';

vi.mock('../api/events.api');
vi.mock('../api/payments.api');
vi.mock('../api/tickets.api');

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
  name: 'Mumbai Midnight Jazz',
  venue: 'NCPA Mumbai',
  category: 'concert',
  dateTime: futureDate,
  ticketPrice: 799,
  availableSeats: 20,
  createdAt: futureDate,
  updatedAt: futureDate,
};

const sampleTickets: DigitalTicketItem[] = [
  {
    id: 'tkt-1',
    ticketCode: 'TKT-1111AAAA',
    bookingId: 'b-1',
    eventId: 'e-1',
    status: 'ACTIVE',
    issuedAt: futureDate,
    usedAt: null,
    event: {
      id: 'e-1',
      eventCode: 'MUM-JAZZ',
      name: 'Mumbai Midnight Jazz',
      venue: 'NCPA Mumbai',
      category: 'concert',
      dateTime: futureDate,
    },
    booking: {
      id: 'b-1',
      tickets: 2,
      totalPrice: 1598,
      status: 'CONFIRMED',
      bookedAt: futureDate,
    },
  },
  {
    id: 'tkt-2',
    ticketCode: 'TKT-2222BBBB',
    bookingId: 'b-1',
    eventId: 'e-1',
    status: 'USED',
    issuedAt: futureDate,
    usedAt: futureDate,
    event: {
      id: 'e-1',
      eventCode: 'MUM-JAZZ',
      name: 'Mumbai Midnight Jazz',
      venue: 'NCPA Mumbai',
      category: 'concert',
      dateTime: futureDate,
    },
    booking: {
      id: 'b-1',
      tickets: 2,
      totalPrice: 1598,
      status: 'CONFIRMED',
      bookedAt: futureDate,
    },
  },
];

describe('My Digital Tickets & QR Code Flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  it('displays individual ticket cards with event details, status, booking ref, and allows reissuing QR pass for ACTIVE tickets', async () => {
    const user = userEvent.setup();
    vi.mocked(ticketsApi.getMyTickets).mockResolvedValue(sampleTickets);
    vi.mocked(ticketsApi.reissueTicketToken).mockResolvedValue({
      ...sampleTickets[0],
      qrToken: 'fresh-secure-random-token-32chars-xyz',
    });

    renderAppAt(['/tickets'], regularUser);

    expect(await screen.findByText('TKT-1111AAAA')).toBeInTheDocument();
    expect(screen.getByText('TKT-2222BBBB')).toBeInTheDocument();
    expect(screen.getAllByText('Mumbai Midnight Jazz')).toHaveLength(2);
    expect(screen.getAllByText('NCPA Mumbai')).toHaveLength(2);
    expect(screen.getAllByText(/b-1/)).toHaveLength(2);

    const activeCard = screen.getByText('TKT-1111AAAA').closest('article')!;
    const usedCard = screen.getByText('TKT-2222BBBB').closest('article')!;

    expect(within(activeCard).getByText('ACTIVE')).toBeInTheDocument();
    expect(within(usedCard).getByText('USED')).toBeInTheDocument();
    expect(within(usedCard).queryByRole('button', { name: /reissue qr pass/i })).not.toBeInTheDocument();

    await user.click(within(activeCard).getByRole('button', { name: /reissue qr pass/i }));

    await waitFor(() => {
      expect(ticketsApi.reissueTicketToken).toHaveBeenCalledWith('tkt-1');
    });

    expect(await within(activeCard).findByLabelText(/qr code for tkt-1111aaaa/i)).toBeInTheDocument();
  });

  it('caches issued QR tokens from checkout so navigating to /tickets renders QR codes immediately', async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.listUpcomingEvents).mockResolvedValue([sampleEvent]);
    vi.mocked(paymentsApi.createPaymentAttempt).mockResolvedValue({
      id: 'pay-new',
      userId: 'u-1',
      eventId: 'e-1',
      bookingId: null,
      tickets: 2,
      amount: 1598,
      currency: 'INR',
      method: 'UPI',
      status: 'PENDING',
      transactionRef: 'TXN-DEMO-QR01',
      isSimulated: true,
      failureReason: null,
      processedAt: null,
      createdAt: futureDate,
    });
    vi.mocked(paymentsApi.confirmMockPayment).mockResolvedValue({
      payment: {
        id: 'pay-new',
        userId: 'u-1',
        eventId: 'e-1',
        bookingId: 'b-new',
        tickets: 2,
        amount: 1598,
        currency: 'INR',
        method: 'UPI',
        status: 'SUCCESS',
        transactionRef: 'TXN-DEMO-QR01',
        isSimulated: true,
        failureReason: null,
        processedAt: futureDate,
        createdAt: futureDate,
      },
      booking: {
        id: 'b-new',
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
            id: 'tkt-new-1',
            ticketCode: 'TKT-NEW-001',
            status: 'ACTIVE',
            issuedAt: futureDate,
            qrToken: 'secure-token-one-1234567890abcdef',
          },
          {
            id: 'tkt-new-2',
            ticketCode: 'TKT-NEW-002',
            status: 'ACTIVE',
            issuedAt: futureDate,
            qrToken: 'secure-token-two-1234567890abcdef',
          },
        ],
      },
    });
    vi.mocked(ticketsApi.getMyTickets).mockResolvedValue([
      {
        ...sampleTickets[0],
        id: 'tkt-new-1',
        ticketCode: 'TKT-NEW-001',
        bookingId: 'b-new',
      },
      {
        ...sampleTickets[0],
        id: 'tkt-new-2',
        ticketCode: 'TKT-NEW-002',
        bookingId: 'b-new',
      },
    ]);

    renderAppAt(['/events'], regularUser);

    await user.click(await screen.findByRole('button', { name: /^book$/i }));
    const dialog = await screen.findByRole('dialog');
    const qtyInput = within(dialog).getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '2');
    await user.click(within(dialog).getByRole('button', { name: /proceed to checkout/i }));

    expect(await screen.findByRole('heading', { name: /simulated indian checkout/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /pay ₹1,598\.00 \(demo\)/i }));

    await waitFor(() => {
      expect(paymentsApi.confirmMockPayment).toHaveBeenCalledWith('pay-new', 'AUTO');
    });

    await user.click(await screen.findByRole('link', { name: /view digital qr tickets/i }));

    expect(await screen.findByLabelText(/qr code for tkt-new-001/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/qr code for tkt-new-002/i)).toBeInTheDocument();
  });
});
