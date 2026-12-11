import { MapPin, Ticket, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EventItem } from '../types/models';
import { formatShortPosterDate, getEventPosterUrl } from '../utils/eventPosters';
import { formatCurrency, formatEventDate, isEventStarted } from '../utils/format';

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

export function EventCard({ event, onBookClick }: EventCardProps) {
  const started = isEventStarted(event.dateTime);
  const soldOut = event.availableSeats <= 0;
  const fastFilling = !started && !soldOut && event.availableSeats <= 15;
  const bookingDisabled = started || soldOut;
  const posterUrl = getEventPosterUrl(event);

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all hover:border-indigo-200 hover:shadow-md">
      <div>
        <Link
          to={`/events/${event.id}`}
          state={{ event }}
          className="relative block aspect-[3/4] w-full overflow-hidden bg-slate-900"
        >
          <img
            src={posterUrl}
            alt={event.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />

          <div className="absolute top-3 left-3 flex items-center gap-1.5">
            <span className="rounded-full bg-slate-950/75 px-2.5 py-1 text-[11px] font-semibold capitalize text-white backdrop-blur-xs">
              {event.category}
            </span>
          </div>

          {soldOut ? (
            <span className="absolute top-3 right-3 rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-xs">
              Sold Out
            </span>
          ) : fastFilling ? (
            <span className="absolute top-3 right-3 rounded-md bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-xs">
              Fast Filling
            </span>
          ) : null}

          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 via-slate-950/85 to-transparent px-3.5 pb-2.5 pt-6">
            <p className="text-xs font-semibold text-white">
              {formatShortPosterDate(event.dateTime)}
            </p>
          </div>
        </Link>

        <div className="p-4 pb-2 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
              {event.eventCode}
            </span>
            <span className="text-[11px] text-slate-500">{formatEventDate(event.dateTime)}</span>
          </div>

          <Link to={`/events/${event.id}`} state={{ event }} className="block">
            <h2 className="text-base font-bold text-slate-900 group-hover:text-indigo-700 transition-colors line-clamp-2">
              {event.name}
            </h2>
          </Link>

          <dl className="space-y-1 text-xs text-slate-600">
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <dd className="truncate">{event.venue}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 shrink-0 text-slate-400" />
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
      </div>

      <div className="mt-2 flex items-center justify-between border-t border-slate-100 px-4 py-3 gap-2">
        <div>
          <p className="text-[11px] font-medium text-slate-500">Price</p>
          <p className="text-lg font-bold text-slate-900">{formatCurrency(event.ticketPrice)}</p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={`/events/${event.id}`}
            state={{ event }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Details
          </Link>
          <button
            type="button"
            disabled={bookingDisabled}
            onClick={() => onBookClick(event)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 transition-colors"
          >
            <Ticket className="h-3.5 w-3.5" />
            {soldOut ? 'Sold Out' : started ? 'Started' : 'Book'}
          </button>
        </div>
      </div>
    </article>
  );
}
