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
    <article className="group flex flex-col justify-between overflow-hidden rounded-xl border border-[#E7E2DA] bg-white transition-all hover:border-[#141416] hover:shadow-md">
      <div>
        <Link
          to={`/events/${event.id}`}
          state={{ event }}
          className="relative block aspect-[3/4] w-full overflow-hidden bg-[#121113]"
        >
          <img
            src={posterUrl}
            alt={event.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />

          <div className="absolute top-3 left-3 flex items-center gap-1.5">
            <span className="rounded-md bg-[#121113]/85 px-2.5 py-1 text-[11px] font-semibold capitalize text-white backdrop-blur-xs">
              {event.category}
            </span>
          </div>

          {soldOut ? (
            <span className="absolute top-3 right-3 rounded-md bg-rose-700 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              Sold Out
            </span>
          ) : fastFilling ? (
            <span className="absolute top-3 right-3 rounded-md bg-amber-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              Fast Filling
            </span>
          ) : null}

          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#121113] via-[#121113]/85 to-transparent px-3.5 pb-2.5 pt-8">
            <p className="text-xs font-semibold text-white">
              {formatShortPosterDate(event.dateTime)}
            </p>
          </div>
        </Link>

        <div className="p-4 pb-2 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded bg-[#FAF8F5] border border-[#E7E2DA] px-2 py-0.5 font-mono text-[11px] font-medium text-[#57534E]">
              {event.eventCode}
            </span>
            <span className="text-[11px] text-[#57534E]">{formatEventDate(event.dateTime)}</span>
          </div>

          <Link to={`/events/${event.id}`} state={{ event }} className="block">
            <h2 className="text-base font-bold text-[#141416] group-hover:text-[#C83E2B] transition-colors line-clamp-2">
              {event.name}
            </h2>
          </Link>

          <dl className="space-y-1 text-xs text-[#57534E]">
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#78716C]" />
              <dd className="truncate">{event.venue}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 shrink-0 text-[#78716C]" />
              <dd>
                {soldOut ? (
                  <span className="font-semibold text-rose-700">Sold Out</span>
                ) : started ? (
                  <span className="font-semibold text-[#57534E]">Event Started</span>
                ) : event.availableSeats <= 10 ? (
                  <span className="font-semibold text-amber-700">
                    Only {event.availableSeats} seats left
                  </span>
                ) : (
                  <span className="font-medium text-[#0F766E]">
                    {event.availableSeats} seats available
                  </span>
                )}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between border-t border-[#F0ECE4] px-4 py-3 gap-2">
        <div>
          <p className="text-[11px] font-medium text-[#57534E]">Price</p>
          <p className="text-lg font-bold tabular-nums text-[#141416]">
            {formatCurrency(event.ticketPrice)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={`/events/${event.id}`}
            state={{ event }}
            className="rounded-lg border border-[#D6CFC4] bg-white px-3 py-2 text-xs font-semibold text-[#141416] hover:border-[#141416] transition-colors"
          >
            Details
          </Link>
          <button
            type="button"
            disabled={bookingDisabled}
            onClick={() => onBookClick(event)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C83E2B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#AE3221] disabled:cursor-not-allowed disabled:bg-[#E7E2DA] disabled:text-[#78716C] transition-colors"
          >
            <Ticket className="h-3.5 w-3.5" />
            {soldOut ? 'Sold Out' : started ? 'Started' : 'Book'}
          </button>
        </div>
      </div>
    </article>
  );
}
