import { ArrowLeft, Calendar, CheckCircle2, Clock, Flame, MapPin, Tag, Ticket, Users } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { bookEventTickets } from '../api/bookings.api';
import { getApiErrorMessage } from '../api/client';
import { listUpcomingEvents, searchEvents } from '../api/events.api';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { TicketQuantityStepper } from '../components/TicketQuantityStepper';
import { useToast } from '../context/ToastContext';
import { BookingItem, EventItem } from '../types/models';
import { formatShortTime, getEventPosterUrl } from '../utils/eventPosters';
import { formatCurrency, formatEventDate, isEventStarted } from '../utils/format';
import { saveIssuedTicketTokens } from '../utils/ticketTokenCache';

export function EventDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const { showToast } = useToast();

  const initialEvent = (location.state as { event?: EventItem } | null)?.event ?? null;
  const [event, setEvent] = useState<EventItem | null>(initialEvent);
  const [loading, setLoading] = useState(!initialEvent);
  const [error, setError] = useState<string | null>(null);
  const [ticketsInput, setTicketsInput] = useState('1');
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingItem | null>(null);

  useEffect(() => {
    if (initialEvent || !id) return;

    let active = true;
    const loadEvent = async () => {
      setLoading(true);
      setError(null);
      try {
        const upcoming = await listUpcomingEvents();
        let found = upcoming.find((ev) => ev.id === id) ?? null;

        if (!found) {
          const allEvents = await searchEvents({
            startDate: new Date(0).toISOString(),
          });
          found = allEvents.find((ev) => ev.id === id) ?? null;
        }

        if (!active) return;
        if (!found) {
          setError('Event not found.');
        } else {
          setEvent(found);
        }
      } catch (err) {
        if (active) {
          setError(getApiErrorMessage(err, 'Unable to load event details.'));
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadEvent();
    return () => {
      active = false;
    };
  }, [id, initialEvent]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <LoadingSpinner label="Loading event details..." />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
          <p className="text-base font-semibold text-rose-800">{error ?? 'Event not found'}</p>
          <Link
            to="/events"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Events
          </Link>
        </div>
      </div>
    );
  }

  const started = isEventStarted(event.dateTime);
  const soldOut = event.availableSeats <= 0;
  const fastFilling = !started && !soldOut && event.availableSeats <= 15;
  const bookingDisabled = started || soldOut;
  const parsedTickets = Number(ticketsInput);
  const validQuantity =
    Number.isInteger(parsedTickets) && parsedTickets >= 1 && parsedTickets <= event.availableSeats;
  const posterUrl = getEventPosterUrl(event);

  const handleBook = async (e: FormEvent) => {
    e.preventDefault();
    setBookingError(null);

    if (!Number.isInteger(parsedTickets) || parsedTickets < 1) {
      setBookingError('Ticket quantity must be a whole number of at least 1.');
      return;
    }
    if (parsedTickets > event.availableSeats) {
      setBookingError(`Only ${event.availableSeats} seats are available.`);
      return;
    }

    setSubmitting(true);
    try {
      const booking = await bookEventTickets(event.id, parsedTickets);
      saveIssuedTicketTokens(booking.issuedTickets);
      setConfirmedBooking(booking);
      setEvent((prev) =>
        prev ? { ...prev, availableSeats: Math.max(0, prev.availableSeats - booking.tickets) } : prev
      );
      showToast('Booking confirmed!', 'success');
    } catch (err) {
      setBookingError(getApiErrorMessage(err, 'Failed to book tickets.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-2">
        <Link
          to="/events"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Upcoming Events
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{event.name}</h1>
          <span className="rounded-md bg-slate-100 px-3 py-1 font-mono text-xs font-semibold text-slate-700">
            {event.eventCode}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-slate-950 shadow-sm">
            <img
              src={posterUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-xl"
            />
            <img
              src={posterUrl}
              alt={event.name}
              className="relative z-10 mx-auto h-full w-full object-contain"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold capitalize text-white">
              <Tag className="h-3.5 w-3.5" />
              {event.category}
            </span>
            {soldOut ? (
              <span className="rounded-lg bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-700">
                Sold Out
              </span>
            ) : started ? (
              <span className="rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700">
                Already Started
              </span>
            ) : fastFilling ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-800">
                <Flame className="h-3.5 w-3.5" />
                Filling Fast · {event.availableSeats} seats left
              </span>
            ) : (
              <span className="rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                {event.availableSeats} seats available
              </span>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-2">
            <h2 className="text-base font-bold text-slate-900">About This Event</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Experience <strong>{event.name}</strong> live at <strong>{event.venue}</strong>. Each
              confirmed seat generates an individual cryptographically signed QR digital pass under{' '}
              <strong>My Tickets</strong> for seamless entry verification.
            </p>
          </div>
        </div>

        <aside className="space-y-4 h-fit">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3.5">
            <dl className="space-y-3 text-sm">
              <div className="flex items-center gap-3">
                <Calendar className="h-4 w-4 text-slate-500 shrink-0" />
                <dd className="font-medium text-slate-900">{formatEventDate(event.dateTime)}</dd>
              </div>
              <div className="flex items-center gap-3">
                <Clock className="h-4 w-4 text-slate-500 shrink-0" />
                <dd className="text-slate-700">{formatShortTime(event.dateTime)}</dd>
              </div>
              <div className="flex items-center gap-3">
                <Users className="h-4 w-4 text-slate-500 shrink-0" />
                <dd className="text-slate-700">{event.availableSeats} seats remaining</dd>
              </div>
              <div className="flex items-center gap-3">
                <Tag className="h-4 w-4 text-slate-500 shrink-0" />
                <dd className="capitalize text-slate-700">{event.category}</dd>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
                <dd className="text-slate-700">{event.venue}</dd>
              </div>
            </dl>

            <div className="flex items-center justify-between border-t border-slate-100 pt-3.5">
              <div>
                <p className="text-lg font-bold text-slate-900">
                  {formatCurrency(event.ticketPrice)}
                </p>
                {fastFilling ? (
                  <p className="text-xs font-semibold text-amber-600">Filling Fast</p>
                ) : (
                  <p className="text-xs text-slate-500">per ticket</p>
                )}
              </div>
              <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                Instant QR Pass
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Reserve Tickets</h2>

          {confirmedBooking ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                Booking Confirmed
              </div>
              <p className="text-xs text-emerald-800">
                Reserved <strong>{confirmedBooking.tickets}</strong> ticket
                {confirmedBooking.tickets > 1 ? 's' : ''} for{' '}
                <strong>{formatCurrency(confirmedBooking.totalPrice)}</strong>.
              </p>
              <Link
                to="/bookings"
                className="block w-full rounded-xl bg-emerald-600 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-emerald-700"
              >
                View My Bookings
              </Link>
            </div>
          ) : null}

          <form onSubmit={handleBook} className="space-y-4">
            <TicketQuantityStepper
              id="detail-tickets"
              label="Ticket Quantity"
              value={ticketsInput}
              max={event.availableSeats}
              disabled={bookingDisabled || submitting}
              onChange={setTicketsInput}
            />

            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm">
              <span className="text-slate-600">Total</span>
              <span className="text-lg font-bold text-indigo-700">
                {formatCurrency(validQuantity ? event.ticketPrice * parsedTickets : 0)}
              </span>
            </div>

            {bookingError ? (
              <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {bookingError}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={bookingDisabled || submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 transition-colors"
            >
              <Ticket className="h-4 w-4" />
              {soldOut
                ? 'Sold Out'
                : started
                  ? 'Event Already Started'
                  : submitting
                    ? 'Booking...'
                    : 'Book Tickets'}
            </button>
          </form>
          </div>
        </aside>
      </div>
    </div>
  );
}
