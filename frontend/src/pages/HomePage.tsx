import {
  ArrowRight,
  Calendar,
  ChevronDown,
  Flame,
  Lock,
  MapPin,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Ticket,
  TrendingUp,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getApiErrorMessage } from '../api/client';
import { listUpcomingEvents, searchEvents } from '../api/events.api';
import { BookingModal } from '../components/BookingModal';
import { EmptyState } from '../components/EmptyState';
import { EventCard } from '../components/EventCard';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  CATEGORY_TILES,
  HOMEPAGE_FAQS,
  SAMPLE_SHOWCASE_EVENTS,
  SAMPLE_TESTIMONIALS,
} from '../data/showcaseContent';
import { BookingItem, EventItem } from '../types/models';
import { formatShortPosterDate, getEventPosterUrl } from '../utils/eventPosters';
import { formatCurrency } from '../utils/format';

export function HomePage() {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [events, setEvents] = useState<EventItem[]>(
    isAuthenticated ? [] : SAMPLE_SHOWCASE_EVENTS
  );
  const [loading, setLoading] = useState(isAuthenticated);
  const [error, setError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  // Hero search state
  const [keyword, setKeyword] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('');
  const [isFiltered, setIsFiltered] = useState(false);

  // FAQ accordion state
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const loadEvents = useCallback(async () => {
    if (!isAuthenticated) {
      setEvents(SAMPLE_SHOWCASE_EVENTS);
      setLoading(false);
      setError(null);
      setIsFiltered(false);
      return;
    }

    setLoading(true);
    setError(null);
    setIsFiltered(false);
    try {
      const liveEvents = await listUpcomingEvents();
      setEvents(liveEvents);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load upcoming live events.'));
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const handleHeroSearch = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedKeyword = keyword.trim();
    const trimmedVenue = venue.trim();

    if (!isAuthenticated) {
      const filteredSamples = SAMPLE_SHOWCASE_EVENTS.filter((ev) => {
        const matchKw =
          !trimmedKeyword ||
          ev.name.toLowerCase().includes(trimmedKeyword.toLowerCase()) ||
          ev.venue.toLowerCase().includes(trimmedKeyword.toLowerCase());
        const matchVenue =
          !trimmedVenue || ev.venue.toLowerCase().includes(trimmedVenue.toLowerCase());
        const matchCat = !category || ev.category.toLowerCase() === category;
        return matchKw && matchVenue && matchCat;
      });
      setEvents(filteredSamples);
      setIsFiltered(Boolean(trimmedKeyword || trimmedVenue || category));
      document.getElementById('featured')?.scrollIntoView?.({ behavior: 'smooth' });
      return;
    }

    setLoading(true);
    setError(null);
    setIsFiltered(Boolean(trimmedKeyword || trimmedVenue || category));
    try {
      if (!trimmedKeyword && !trimmedVenue && !category) {
        const all = await listUpcomingEvents();
        setEvents(all);
      } else {
        const results = await searchEvents({
          q: trimmedKeyword || undefined,
          venue: trimmedVenue || undefined,
          category: category || undefined,
        });
        setEvents(results);
      }
      document.getElementById('featured')?.scrollIntoView?.({ behavior: 'smooth' });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to filter live events.'));
    } finally {
      setLoading(false);
    }
  };

  const handleCategoryClick = (catKey: string) => {
    setCategory(catKey);
    if (!isAuthenticated) {
      setEvents(
        SAMPLE_SHOWCASE_EVENTS.filter((ev) => ev.category.toLowerCase() === catKey)
      );
      setIsFiltered(true);
      document.getElementById('featured')?.scrollIntoView?.({ behavior: 'smooth' });
      return;
    }

    navigate(`/events?category=${encodeURIComponent(catKey)}`);
  };

  const handleBookClick = (event: EventItem) => {
    if (!isAuthenticated) {
      showToast('Sign in to reserve seats and unlock live checkout.');
      navigate('/login', { state: { from: { pathname: '/events' } } });
      return;
    }
    setSelectedEvent(event);
  };

  const handleBooked = (booking: BookingItem) => {
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === booking.eventId
          ? { ...ev, availableSeats: Math.max(0, ev.availableSeats - booking.tickets) }
          : ev
      )
    );
    setSelectedEvent(null);
  };

  const resetFilters = () => {
    setKeyword('');
    setVenue('');
    setCategory('');
    void loadEvents();
  };

  const trendingEvents = [...events]
    .filter((ev) => ev.availableSeats > 0)
    .sort((a, b) => a.availableSeats - b.availableSeats)
    .slice(0, 3);

  const featuredList = events.slice(0, 8);

  return (
    <div className="animate-stage-enter">
      {/* 3. Large Photographic Hero with Integrated Event Search */}
      <section className="relative overflow-hidden bg-[#121113] text-[#FAF8F5]">
        <img
          src="/posters/sunburn-neon.jpg"
          alt="Live concert stage atmosphere"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div
          className="absolute inset-0 bg-gradient-to-b from-[#121113]/85 via-[#121113]/80 to-[#121113]"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="max-w-3xl space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F5EFE6]">
              <Sparkles className="h-3.5 w-3.5 text-[#E05A47]" />
              Bengaluru · Mumbai · New Delhi · Chennai
            </div>

            <h1 className="text-3xl font-bold tracking-tight leading-[1.08] text-white sm:text-5xl lg:text-[54px]">
              Unforgettable live nights, booked in seconds.
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-[#D6CFC4] sm:text-base">
              Discover curated concerts, stand-up comedy specials, theatre, and tech conferences
              across India with locked seat inventory, transparent INR pricing, and cryptographic
              QR passes.
            </p>
          </div>

          {/* Search Form */}
          <form
            onSubmit={handleHeroSearch}
            className="mt-8 grid grid-cols-1 gap-2.5 rounded-xl border border-white/15 bg-white p-2.5 shadow-2xl sm:grid-cols-12"
            aria-label="Hero event search"
          >
            <div className="sm:col-span-5 flex items-center gap-2.5 rounded-lg border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 py-2.5">
              <Search className="h-4 w-4 shrink-0 text-[#57534E]" />
              <label htmlFor="hero-keyword" className="sr-only">
                Search events
              </label>
              <input
                id="hero-keyword"
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Search artist, show, or conference..."
                className="w-full bg-transparent text-sm text-[#141416] placeholder:text-[#78716C] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3 flex items-center gap-2.5 rounded-lg border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 py-2.5">
              <MapPin className="h-4 w-4 shrink-0 text-[#57534E]" />
              <label htmlFor="hero-venue" className="sr-only">
                City or venue
              </label>
              <input
                id="hero-venue"
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="City or venue..."
                className="w-full bg-transparent text-sm text-[#141416] placeholder:text-[#78716C] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 flex items-center rounded-lg border border-[#E7E2DA] bg-[#FAF8F5] px-3 py-2.5">
              <label htmlFor="hero-category" className="sr-only">
                Event category
              </label>
              <select
                id="hero-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-transparent text-sm text-[#141416] focus:outline-none"
              >
                <option value="">All Categories</option>
                {CATEGORY_TILES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="sm:col-span-2 inline-flex items-center justify-center gap-2 rounded-lg bg-[#C83E2B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#AE3221] transition-colors"
            >
              Find Events
            </button>
          </form>

          {/* Metrics strip */}
          <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-[#D6CFC4]">
            <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
              <span>
                <strong className="font-semibold text-white tabular-nums">
                  {events.length} Upcoming
                </strong>{' '}
                {isAuthenticated ? 'Live Shows' : 'Sample Showcase Shows'}
              </span>
              <span>
                <strong className="font-semibold text-white">INR (₹)</strong> Snapshot Pricing
              </span>
              <span>
                <strong className="font-semibold text-white">SHA-256</strong> Individual QR Passes
              </span>
            </div>
            <Link
              to="/events"
              className="inline-flex items-center gap-1.5 font-semibold text-white hover:text-[#E05A47] transition-colors"
            >
              {isAuthenticated ? 'Open Full Discovery Filter' : 'Sign in for Live Catalog'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 4. Featured Upcoming Events */}
      <section id="featured" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col gap-4 border-b border-[#E7E2DA] pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C83E2B]">
                Featured Upcoming Events
              </p>
              {!isAuthenticated ? (
                <span className="rounded-md border border-[#E7E2DA] bg-white px-2 py-0.5 text-[11px] font-medium text-[#57534E]">
                  Sample Preview · Sign in for live seat inventory
                </span>
              ) : null}
            </div>
            <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#141416]">
              Curated shows across India
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isFiltered ? (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg border border-[#D6CFC4] bg-white px-3.5 py-2 text-xs font-semibold text-[#141416] hover:border-[#141416] transition-colors"
              >
                Reset Filter
              </button>
            ) : null}
            <Link
              to="/events"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#121113] px-4 py-2 text-xs font-semibold text-white hover:bg-[#292524] transition-colors"
            >
              Explore All Events
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading live upcoming events..." />
        ) : error ? (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center">
            <p className="text-sm font-medium text-rose-800">{error}</p>
            <button
              type="button"
              onClick={loadEvents}
              className="mt-3 rounded-lg bg-[#C83E2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#AE3221]"
            >
              Try Again
            </button>
          </div>
        ) : featuredList.length === 0 ? (
          <EmptyState
            title="No events match your current search"
            description="Clear your search filters or browse another category below."
            action={
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg bg-[#C83E2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#AE3221]"
              >
                Show Featured Events
              </button>
            }
          />
        ) : isAuthenticated ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featuredList.map((event) => (
              <EventCard key={event.id} event={event} onBookClick={handleBookClick} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featuredList.map((event) => (
              <article
                key={event.id}
                className="group flex flex-col justify-between overflow-hidden rounded-xl border border-[#E7E2DA] bg-white transition-all hover:border-[#141416] hover:shadow-md"
              >
                <div>
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#121113]">
                    <img
                      src={getEventPosterUrl(event)}
                      alt={event.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#121113]/90 via-transparent to-transparent" />
                    <span className="absolute top-3 left-3 rounded-md bg-[#121113]/80 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-white backdrop-blur-xs">
                      {event.category}
                    </span>
                    <span className="absolute top-3 right-3 rounded-md bg-white/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#141416]">
                      Sample
                    </span>
                    <p className="absolute bottom-3 left-3 text-xs font-semibold text-white">
                      {formatShortPosterDate(event.dateTime)}
                    </p>
                  </div>

                  <div className="p-5 space-y-2">
                    <span className="font-mono text-[11px] font-medium text-[#57534E]">
                      {event.eventCode}
                    </span>
                    <h3 className="text-lg font-bold text-[#141416] leading-snug">{event.name}</h3>
                    <p className="flex items-center gap-1.5 text-xs text-[#57534E]">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{event.venue}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[#F0ECE4] px-5 py-3.5">
                  <div>
                    <span className="block text-[11px] text-[#57534E]">Sample Price</span>
                    <span className="text-base font-bold tabular-nums text-[#141416]">
                      {formatCurrency(event.ticketPrice)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleBookClick(event)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#C83E2B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#AE3221] transition-colors"
                  >
                    <Ticket className="h-3.5 w-3.5" />
                    Sign In to Book
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 5. Event Categories */}
      <section id="categories" className="border-y border-[#E7E2DA] bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C83E2B]">
                Browse By Format
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#141416]">
                Event categories
              </h2>
            </div>
            <p className="text-sm text-[#57534E]">
              Jump directly to live concerts, comedy clubs, tech summits, and stadium sports.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-7">
            {CATEGORY_TILES.map((tile) => (
              <button
                key={tile.key}
                type="button"
                onClick={() => handleCategoryClick(tile.key)}
                className="group relative overflow-hidden rounded-xl border border-[#E7E2DA] bg-[#121113] text-left aspect-[4/5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83E2B]"
              >
                <img
                  src={tile.image}
                  alt={tile.label}
                  loading="lazy"
                  className="h-full w-full object-cover opacity-75 transition-transform duration-300 group-hover:scale-105 group-hover:opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#121113] via-[#121113]/40 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-3.5">
                  <h3 className="text-sm font-bold text-white">{tile.label}</h3>
                  <p className="mt-0.5 text-[11px] text-[#D6CFC4] line-clamp-2">{tile.subtitle}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Trending and Popular Events */}
      <section id="trending" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#B45309]">
              <Flame className="h-3.5 w-3.5" />
              Trending &amp; Filling Fast
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#141416]">
              Most popular right now
            </h2>
          </div>
          {!isAuthenticated ? (
            <span className="text-xs font-medium text-[#57534E]">
              Sample ranking shown — sign in for real-time demand
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {trendingEvents.map((ev, idx) => (
            <div
              key={ev.id}
              className="flex items-center gap-4 rounded-xl border border-[#E7E2DA] bg-white p-4 transition-colors hover:border-[#141416]"
            >
              <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-[#121113]">
                <img
                  src={getEventPosterUrl(ev)}
                  alt={ev.name}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                <span className="absolute top-1.5 left-1.5 flex h-5 w-5 items-center justify-center rounded bg-[#121113]/90 text-[11px] font-bold text-white tabular-nums">
                  {idx + 1}
                </span>
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
                  {ev.availableSeats <= 15
                    ? `Only ${ev.availableSeats} seats left`
                    : `${ev.availableSeats} seats remaining`}
                </span>
                <h3 className="truncate text-base font-bold text-[#141416]">{ev.name}</h3>
                <p className="truncate text-xs text-[#57534E]">{ev.venue}</p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-sm font-bold tabular-nums text-[#141416]">
                    {formatCurrency(ev.ticketPrice)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleBookClick(ev)}
                    className="text-xs font-semibold text-[#C83E2B] hover:text-[#AE3221] inline-flex items-center gap-1"
                  >
                    Reserve
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 7. How Booking Works & 8. Platform Benefits */}
      <section id="how-it-works" className="border-y border-[#E7E2DA] bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-14">
          <div className="space-y-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C83E2B]">
                Three Clear Steps
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#141416]">
                How booking works
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-6 space-y-3">
                <span className="font-mono text-xs font-bold text-[#C83E2B]">01 / SELECT</span>
                <h3 className="text-lg font-bold text-[#141416]">Choose show &amp; seats</h3>
                <p className="text-sm leading-relaxed text-[#57534E]">
                  Pick your event, verify live remaining capacity, and choose ticket quantities with
                  instant INR totals formatted cleanly in <code className="font-mono text-xs">en-IN</code>.
                </p>
              </div>
              <div className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-6 space-y-3">
                <span className="font-mono text-xs font-bold text-[#C83E2B]">02 / CHECKOUT</span>
                <h3 className="text-lg font-bold text-[#141416]">Simulated Indian Checkout</h3>
                <p className="text-sm leading-relaxed text-[#57534E]">
                  Pay via demo UPI QR, Card, or Net Banking. Server-side row locks verify seats again
                  before confirming—failed payments never lock inventory.
                </p>
              </div>
              <div className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-6 space-y-3">
                <span className="font-mono text-xs font-bold text-[#C83E2B]">03 / GATE ENTRY</span>
                <h3 className="text-lg font-bold text-[#141416]">Instant QR digital passes</h3>
                <p className="text-sm leading-relaxed text-[#57534E]">
                  Receive one unique scannable QR ticket per seat under My Tickets, ready for live
                  camera verification at the venue gate.
                </p>
              </div>
            </div>
          </div>

          {/* 8. Platform Benefits */}
          <div className="grid grid-cols-1 gap-6 border-t border-[#E7E2DA] pt-12 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Lock className="h-5 w-5 text-[#C83E2B]" />
              <h3 className="text-base font-bold text-[#141416]">Zero Double-Booking</h3>
              <p className="text-xs leading-relaxed text-[#57534E]">
                PostgreSQL <code className="font-mono">SELECT ... FOR UPDATE</code> locks prevent
                overselling even during simultaneous seat checkouts.
              </p>
            </div>
            <div className="space-y-2">
              <QrCode className="h-5 w-5 text-[#C83E2B]" />
              <h3 className="text-base font-bold text-[#141416]">SHA-256 QR Security</h3>
              <p className="text-xs leading-relaxed text-[#57534E]">
                Only cryptographic token hashes are stored on the server, with atomic owner pass
                reissue if you switch devices.
              </p>
            </div>
            <div className="space-y-2">
              <Calendar className="h-5 w-5 text-[#C83E2B]" />
              <h3 className="text-base font-bold text-[#141416]">Instant Cancellation</h3>
              <p className="text-xs leading-relaxed text-[#57534E]">
                Cancel unused bookings prior to showtime to invalidate tickets and return seats to
                public inventory immediately.
              </p>
            </div>
            <div className="space-y-2">
              <TrendingUp className="h-5 w-5 text-[#C83E2B]" />
              <h3 className="text-base font-bold text-[#141416]">Organizer Analytics</h3>
              <p className="text-xs leading-relaxed text-[#57534E]">
                Admins track confirmed revenue snapshots, daily trends, capacity utilization, and
                gate check-in history in real time.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Testimonials (Clearly Labeled Sample Content) */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-6">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C83E2B]">
            Community Voices · Sample Demo Content
          </p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#141416]">
            Trusted across cities
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {SAMPLE_TESTIMONIALS.map((item) => (
            <blockquote
              key={item.author}
              className="flex flex-col justify-between rounded-xl border border-[#E7E2DA] bg-white p-6 space-y-4"
            >
              <p className="text-sm leading-relaxed text-[#141416]">“{item.quote}”</p>
              <footer className="border-t border-[#F0ECE4] pt-3 text-xs">
                <p className="font-bold text-[#141416]">{item.author}</p>
                <p className="text-[#57534E]">
                  {item.role} · {item.city}
                </p>
              </footer>
            </blockquote>
          ))}
        </div>
      </section>

      {/* 10. FAQ Accordion */}
      <section id="faq" className="border-t border-[#E7E2DA] bg-white py-14">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C83E2B]">
                Frequently Asked Questions
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#141416]">
                Everything you need to know
              </h2>
            </div>
            <ShieldCheck className="hidden sm:block h-7 w-7 text-[#0F766E]" />
          </div>

          <div className="divide-y divide-[#E7E2DA] rounded-xl border border-[#E7E2DA] bg-[#FAF8F5]">
            {HOMEPAGE_FAQS.map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div key={faq.question}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[#141416] hover:bg-white/60 transition-colors"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#57534E] transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#C83E2B]' : ''
                      }`}
                    />
                  </button>
                  {isOpen ? (
                    <div className="px-5 pb-4 text-sm leading-relaxed text-[#57534E]">
                      {faq.answer}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <BookingModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onBooked={handleBooked}
      />
    </div>
  );
}
