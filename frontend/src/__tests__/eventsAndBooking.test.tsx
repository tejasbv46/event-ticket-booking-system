import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingsApi from '../api/bookings.api';
import * as eventsApi from '../api/events.api';
import * as paymentsApi from '../api/payments.api';
import { renderAppAt } from '../test/testUtils';
import { BookingItem, EventItem, User } from '../types/models';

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
const pastDate = new Date(Date.now() - 86400000).toISOString();

const sampleEvents: EventItem[] = [
  {
    id: 'e-1',
    eventCode: 'JAZZ-01',
    name: 'Midnight Jazz Night',
    venue: 'Blue Hall',
    category: 'concert',
    dateTime: futureDate,
    ticketPrice: 799,
    availableSeats: 20,
    createdAt: futureDate,
    updatedAt: futureDate,
  },
  {
    id: 'e-2',
    eventCode: 'SOLD-02',
    name: 'Sold Out Symphony',
    venue: 'Grand Hall',
    category: 'concert',
    dateTime: futureDate,
    ticketPrice: 1499,
    availableSeats: 0,
    createdAt: futureDate,
    updatedAt: futureDate,
  },
  {
    id: 'e-3',
    eventCode: 'PAST-03',
    name: 'Started Expo',
    venue: 'Expo Center',
    category: 'conference',
    dateTime: pastDate,
    ticketPrice: 499,
    availableSeats: 15,
    createdAt: pastDate,
    updatedAt: pastDate,
  },
];

describe('Events Dashboard, Search, Booking & My Bookings Flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(paymentsApi.getMyPayments).mockResolvedValue([]);
  });

  it('displays upcoming events and disables Book on sold-out and already-started events', async () => {
    vi.mocked(eventsApi.listUpcomingEvents).mockResolvedValue(sampleEvents);

    renderAppAt(['/events'], regularUser);

    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();
    expect(screen.getByText('Sold Out Symphony')).toBeInTheDocument();
    expect(screen.getByText('Started Expo')).toBeInTheDocument();

    const jazzCard = screen.getByText('Midnight Jazz Night').closest('article')!;
    const soldCard = screen.getByText('Sold Out Symphony').closest('article')!;
    const pastCard = screen.getByText('Started Expo').closest('article')!;

    expect(within(jazzCard).getByText('₹799.00')).toBeInTheDocument();
    expect(within(soldCard).getByText('₹1,499.00')).toBeInTheDocument();
    expect(within(jazzCard).getByRole('button', { name: /^book$/i })).toBeEnabled();
    expect(within(soldCard).getByRole('button', { name: /sold out/i })).toBeDisabled();
    expect(within(pastCard).getByRole('button', { name: /started/i })).toBeDisabled();
  });

  it('searches events by name, category, and price filters in INR', async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.listUpcomingEvents).mockResolvedValue(sampleEvents);
    vi.mocked(eventsApi.searchEvents).mockResolvedValue([sampleEvents[0]]);

    renderAppAt(['/events'], regularUser);
    await screen.findByText('Midnight Jazz Night');

    await user.click(screen.getByRole('button', { name: /^filters$/i }));
    expect(screen.getByLabelText(/min price \(₹\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/max price \(₹\)/i)).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText(/search by event name/i), 'Jazz');
    await user.selectOptions(screen.getByLabelText(/filter by category/i), 'concert');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(eventsApi.searchEvents).toHaveBeenCalledWith({
        name: 'Jazz',
        category: 'concert',
      });
    });

    expect(screen.queryByText('Sold Out Symphony')).not.toBeInTheDocument();
    expect(screen.getByText('Midnight Jazz Night')).toBeInTheDocument();
  });

  it('proceeds from EventCard BookingModal into simulated checkout and confirms booking', async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.listUpcomingEvents).mockResolvedValue([sampleEvents[0]]);
    vi.mocked(paymentsApi.createPaymentAttempt).mockResolvedValue({
      id: 'pay-modal-1',
      userId: regularUser.id,
      eventId: 'e-1',
      bookingId: null,
      tickets: 3,
      amount: 2397,
      currency: 'INR',
      method: 'UPI',
      status: 'PENDING',
      transactionRef: 'TXN-DEMO-MOD001',
      isSimulated: true,
      failureReason: null,
      processedAt: null,
      createdAt: new Date().toISOString(),
    });
    vi.mocked(paymentsApi.confirmMockPayment).mockResolvedValue({
      payment: {
        id: 'pay-modal-1',
        userId: regularUser.id,
        eventId: 'e-1',
        bookingId: 'b-1',
        tickets: 3,
        amount: 2397,
        currency: 'INR',
        method: 'UPI',
        status: 'SUCCESS',
        transactionRef: 'TXN-DEMO-MOD001',
        isSimulated: true,
        failureReason: null,
        processedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      },
      booking: {
        id: 'b-1',
        userId: regularUser.id,
        eventId: 'e-1',
        tickets: 3,
        totalPrice: 2397,
        status: 'CONFIRMED',
        bookedAt: new Date().toISOString(),
        cancelledAt: null,
        event: sampleEvents[0],
      },
    });

    renderAppAt(['/events'], regularUser);
    await screen.findByText('Midnight Jazz Night');

    await user.click(screen.getByRole('button', { name: /^book$/i }));

    const dialog = await screen.findByRole('dialog');
    const qtyInput = within(dialog).getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '3');

    expect(within(dialog).getByText('₹2,397.00')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /proceed to checkout/i }));

    expect(await screen.findByRole('heading', { name: /simulated indian checkout/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /pay ₹2,397\.00 \(demo\)/i }));

    await waitFor(() => {
      expect(paymentsApi.confirmMockPayment).toHaveBeenCalledWith('pay-modal-1', 'AUTO');
    });

    expect(await screen.findByRole('heading', { name: /booking confirmed!/i })).toBeInTheDocument();
  });

  it('lists user bookings and allows cancelling an eligible booking', async () => {
    const user = userEvent.setup();
    const confirmedBooking: BookingItem = {
      id: 'b-10',
      userId: regularUser.id,
      eventId: 'e-1',
      tickets: 2,
      totalPrice: 1598,
      status: 'CONFIRMED',
      bookedAt: new Date().toISOString(),
      cancelledAt: null,
      event: sampleEvents[0],
    };
    const cancelledBooking: BookingItem = {
      ...confirmedBooking,
      status: 'CANCELLED',
      cancelledAt: new Date().toISOString(),
    };

    vi.mocked(bookingsApi.getMyBookings).mockResolvedValue([confirmedBooking]);
    vi.mocked(bookingsApi.cancelBooking).mockResolvedValue(cancelledBooking);

    renderAppAt(['/bookings'], regularUser);

    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();
    expect(screen.getByText('₹1,598.00')).toBeInTheDocument();
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /cancel booking/i }));

    const confirmDialog = await screen.findByRole('dialog');
    await user.click(within(confirmDialog).getByRole('button', { name: /cancel booking/i }));

    await waitFor(() => {
      expect(bookingsApi.cancelBooking).toHaveBeenCalledWith('b-10');
    });

    expect(await screen.findByText('CANCELLED')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
  });

  it('loads EventDetailsPage by ID and lets user proceed to simulated checkout', async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.listUpcomingEvents).mockResolvedValue([sampleEvents[0]]);
    vi.mocked(paymentsApi.createPaymentAttempt).mockResolvedValue({
      id: 'pay-det-1',
      userId: regularUser.id,
      eventId: 'e-1',
      bookingId: null,
      tickets: 2,
      amount: 1598,
      currency: 'INR',
      method: 'UPI',
      status: 'PENDING',
      transactionRef: 'TXN-DEMO-DET001',
      isSimulated: true,
      failureReason: null,
      processedAt: null,
      createdAt: new Date().toISOString(),
    });
    vi.mocked(paymentsApi.confirmMockPayment).mockResolvedValue({
      payment: {
        id: 'pay-det-1',
        userId: regularUser.id,
        eventId: 'e-1',
        bookingId: 'b-20',
        tickets: 2,
        amount: 1598,
        currency: 'INR',
        method: 'UPI',
        status: 'SUCCESS',
        transactionRef: 'TXN-DEMO-DET001',
        isSimulated: true,
        failureReason: null,
        processedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      },
      booking: {
        id: 'b-20',
        userId: regularUser.id,
        eventId: 'e-1',
        tickets: 2,
        totalPrice: 1598,
        status: 'CONFIRMED',
        bookedAt: new Date().toISOString(),
        cancelledAt: null,
        event: sampleEvents[0],
      },
    });

    renderAppAt(['/events/e-1'], regularUser);

    expect(await screen.findByRole('heading', { name: 'Midnight Jazz Night' })).toBeInTheDocument();
    expect(screen.getAllByText('₹799.00').length).toBeGreaterThanOrEqual(1);
    await user.click(screen.getByRole('button', { name: /increase seats/i }));
    await user.click(screen.getByRole('button', { name: /increase seats/i }));
    await user.click(screen.getByRole('button', { name: /decrease seats/i }));
    expect(screen.getByLabelText(/ticket quantity/i)).toHaveValue('2');
    expect(screen.getByText('₹1,598.00')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /proceed to checkout/i }));

    expect(await screen.findByRole('heading', { name: /simulated indian checkout/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /pay ₹1,598\.00 \(demo\)/i }));

    await waitFor(() => {
      expect(paymentsApi.confirmMockPayment).toHaveBeenCalledWith('pay-det-1', 'AUTO');
    });
    expect(await screen.findByRole('link', { name: /view payment & booking history/i })).toBeInTheDocument();
  });

  it('renders event posters, filters by quick category pills, and opens EventDetailsPage with poster banner', async () => {
    const user = userEvent.setup();
    const concertWithPoster: EventItem = {
      ...sampleEvents[0],
      imageUrl: '/posters/indie-acoustic.jpg',
    };
    vi.mocked(eventsApi.listUpcomingEvents).mockResolvedValue([concertWithPoster]);
    vi.mocked(eventsApi.searchEvents).mockResolvedValue([concertWithPoster]);

    renderAppAt(['/events'], regularUser);

    const cardImg = await screen.findByRole('img', { name: 'Midnight Jazz Night' });
    expect(cardImg).toHaveAttribute('src', '/posters/indie-acoustic.jpg');

    await user.click(screen.getByRole('button', { name: /^comedy shows$/i }));
    await waitFor(() => {
      expect(eventsApi.searchEvents).toHaveBeenCalledWith({ category: 'comedy' });
    });

    await user.click(screen.getByRole('heading', { name: 'Midnight Jazz Night' }));
    expect(await screen.findByText(/about this event/i)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Midnight Jazz Night' })).toHaveAttribute(
      'src',
      '/posters/indie-acoustic.jpg'
    );
  });
});
