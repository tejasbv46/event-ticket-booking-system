import { Ticket, X } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { bookEventTickets } from '../api/bookings.api';
import { getApiErrorMessage } from '../api/client';
import { BookingItem, EventItem } from '../types/models';
import { formatCurrency, formatEventDate } from '../utils/format';

interface BookingModalProps {
  event: EventItem | null;
  onClose: () => void;
  onBooked: (booking: BookingItem) => void;
}

export function BookingModal({ event, onClose, onBooked }: BookingModalProps) {
  const [ticketsInput, setTicketsInput] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!event) return null;

  const parsedTickets = Number(ticketsInput);
  const isValidCount =
    Number.isInteger(parsedTickets) && parsedTickets >= 1 && parsedTickets <= event.availableSeats;
  const totalPreview = isValidCount ? event.ticketPrice * parsedTickets : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!Number.isInteger(parsedTickets) || parsedTickets < 1) {
      setError('Please enter a whole number of at least 1 ticket.');
      return;
    }
    if (parsedTickets > event.availableSeats) {
      setError(`Only ${event.availableSeats} seats are available.`);
      return;
    }

    setSubmitting(true);
    try {
      const booking = await bookEventTickets(event.id, parsedTickets);
      onBooked(booking);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not complete booking.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              {event.eventCode}
            </span>
            <h3 id="booking-modal-title" className="mt-1 text-xl font-bold text-slate-900">
              Book Tickets
            </h3>
            <p className="mt-0.5 text-sm text-slate-600">{event.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600 space-y-1">
          <p>
            <span className="font-semibold text-slate-800">Date:</span>{' '}
            {formatEventDate(event.dateTime)}
          </p>
          <p>
            <span className="font-semibold text-slate-800">Venue:</span> {event.venue}
          </p>
          <p>
            <span className="font-semibold text-slate-800">Available Seats:</span>{' '}
            {event.availableSeats}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="modal-tickets" className="block text-sm font-medium text-slate-700">
              Number of Tickets
            </label>
            <input
              id="modal-tickets"
              type="number"
              min={1}
              max={event.availableSeats}
              step={1}
              value={ticketsInput}
              onChange={(e) => setTicketsInput(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3">
            <span className="text-sm font-medium text-indigo-900">Total Price</span>
            <span className="text-lg font-bold text-indigo-700">
              {formatCurrency(totalPreview)}
            </span>
          </div>

          {error ? (
            <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Ticket className="h-4 w-4" />
              {submitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
