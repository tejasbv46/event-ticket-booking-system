import { Calendar, MapPin, Ticket, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EventItem } from '../types/models';
import { formatCurrency, formatEventDate, isEventStarted } from '../utils/format';

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

export function EventCard({ event, onBookClick }: EventCardProps) {
  const started = isEventStarted(event.dateTime);
  const soldOut = event.availableSeats <= 0;
  const bookingDisabled = started || soldOut;

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-indigo-200 hover:shadow-md">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold capitalize text-indigo-700">
            {event.category}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
            {event.eventCode}
          </span>
        </div>

        <Link to={`/events/${event.id}`} state={{ event }} className="mt-3 block">
          <h2 className="text-lg font-bold text-slate-900 group-hover:text-indigo-700 transition-colors line-clamp-2">
            {event.name}
          </h2>
        </Link>

        <dl className="mt-4 space-y-2 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <dd>{formatEventDate(event.dateTime)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
            <dd className="truncate">{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-slate-400" />
            <dd>
              {soldOut ? (
                <span className="font-semibold text-rose-600">Sold Out</span>
              ) : started ? (
                <span className="font-semibold text-slate-500">Event Started</span>
              ) : event.availableSeats <= 10 ? (
                <span className="font-semibold text-amber-600">
                  Only {event.availableSeats} seats left
                </span>
              ) : (
                <span className="font-medium text-emerald-700">
                  {event.availableSeats} seats available
                </span>
              )}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">Ticket Price</p>
          <p className="text-xl font-bold text-slate-900">{formatCurrency(event.ticketPrice)}</p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={`/events/${event.id}`}
            state={{ event }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Details
          </Link>
          <button
            type="button"
            disabled={bookingDisabled}
            onClick={() => onBookClick(event)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 transition-colors"
          >
            <Ticket className="h-4 w-4" />
            {soldOut ? 'Sold Out' : started ? 'Started' : 'Book'}
          </button>
        </div>
      </div>
    </article>
  );
}
