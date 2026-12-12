import { Ticket, X } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookingItem, EventItem } from '../types/models';
import { formatCurrency, formatEventDate } from '../utils/format';
import { TicketQuantityStepper } from './TicketQuantityStepper';

interface BookingModalProps {
  event: EventItem | null;
  onClose: () => void;
  onBooked?: (booking: BookingItem) => void;
}

export function BookingModal({ event, onClose }: BookingModalProps) {
  const navigate = useNavigate();
  const [ticketsInput, setTicketsInput] = useState('1');
  const [error, setError] = useState<string | null>(null);

  if (!event) return null;

  const parsedTickets = Number(ticketsInput);
  const isValidCount =
    Number.isInteger(parsedTickets) && parsedTickets >= 1 && parsedTickets <= event.availableSeats;
  const totalPreview = isValidCount ? event.ticketPrice * parsedTickets : 0;

  const handleSubmit = (e: FormEvent) => {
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

    onClose();
    navigate(`/checkout?eventId=${event.id}&tickets=${parsedTickets}`, {
      state: { event, tickets: parsedTickets },
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#E7E2DA] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#C83E2B]">
              {event.eventCode}
            </span>
            <h3 id="booking-modal-title" className="mt-1 text-xl font-bold text-[#141416]">
              Book Tickets
            </h3>
            <p className="mt-0.5 text-sm text-[#57534E]">{event.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="rounded-lg p-1.5 text-[#78716C] hover:bg-[#FAF8F5] hover:text-[#141416]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-3.5 text-xs text-[#57534E] space-y-1">
          <p>
            <span className="font-semibold text-[#141416]">Date:</span>{' '}
            {formatEventDate(event.dateTime)}
          </p>
          <p>
            <span className="font-semibold text-[#141416]">Venue:</span> {event.venue}
          </p>
          <p>
            <span className="font-semibold text-[#141416]">Available Seats:</span>{' '}
            {event.availableSeats}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <TicketQuantityStepper
            id="modal-tickets"
            label="Number of Tickets"
            value={ticketsInput}
            max={event.availableSeats}
            onChange={setTicketsInput}
          />

          <div className="flex items-center justify-between rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-4 py-3">
            <span className="text-sm font-medium text-[#57534E]">Total Price</span>
            <span className="text-lg font-bold tabular-nums text-[#141416]">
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
              className="rounded-lg border border-[#D6CFC4] bg-white px-4 py-2.5 text-sm font-medium text-[#141416] hover:border-[#141416]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C83E2B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#AE3221] transition-colors"
            >
              <Ticket className="h-4 w-4" />
              Proceed to Checkout
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
