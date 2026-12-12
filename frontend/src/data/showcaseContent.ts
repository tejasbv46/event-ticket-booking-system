import { EventItem } from '../types/models';

const futureIso = (daysAhead: number) =>
  new Date(Date.now() + daysAhead * 86_400_000).toISOString();

/**
 * Sample showcase events displayed ONLY when an unauthenticated visitor browses `/`.
 * Authenticated sessions always replace this with live PostgreSQL data via GET /api/events.
 */
export const SAMPLE_SHOWCASE_EVENTS: EventItem[] = [
  {
    id: 'sample-sunburn-neon',
    eventCode: 'BLR-EDM-01',
    name: 'Sunburn Neon Electronic Night',
    venue: 'NICE Grounds, Bengaluru',
    category: 'concert',
    dateTime: futureIso(6),
    ticketPrice: 1500,
    availableSeats: 14,
    imageUrl: '/posters/sunburn-neon.jpg',
    createdAt: futureIso(0),
    updatedAt: futureIso(0),
  },
  {
    id: 'sample-comedy-special',
    eventCode: 'BLR-CMDY-02',
    name: 'Stand-Up Comedy Special Live',
    venue: 'Pops of Pastel, Bengaluru',
    category: 'comedy',
    dateTime: futureIso(8),
    ticketPrice: 399,
    availableSeats: 9,
    imageUrl: '/posters/comedy-special.jpg',
    createdAt: futureIso(0),
    updatedAt: futureIso(0),
  },
  {
    id: 'sample-mumbai-jazz',
    eventCode: 'MUM-JAZZ-03',
    name: 'Mumbai Midnight Jazz Festival',
    venue: 'NCPA Tata Theatre, Mumbai',
    category: 'concert',
    dateTime: futureIso(10),
    ticketPrice: 999,
    availableSeats: 38,
    imageUrl: '/posters/mumbai-jazz.jpg',
    createdAt: futureIso(0),
    updatedAt: futureIso(0),
  },
  {
    id: 'sample-bengaluru-tech',
    eventCode: 'BLR-TECH-04',
    name: 'Bengaluru Cloud & AI Summit',
    venue: 'KTPO Convention Center, Whitefield',
    category: 'conference',
    dateTime: futureIso(12),
    ticketPrice: 2499,
    availableSeats: 64,
    imageUrl: '/posters/bengaluru-tech.jpg',
    createdAt: futureIso(0),
    updatedAt: futureIso(0),
  },
  {
    id: 'sample-delhi-cricket',
    eventCode: 'DEL-CRK-05',
    name: 'T20 Floodlight Clash — Pavilion Pass',
    venue: 'Arun Jaitley Stadium, New Delhi',
    category: 'sports',
    dateTime: futureIso(15),
    ticketPrice: 1799,
    availableSeats: 11,
    imageUrl: '/posters/delhi-cricket.jpg',
    createdAt: futureIso(0),
    updatedAt: futureIso(0),
  },
  {
    id: 'sample-chennai-orchestra',
    eventCode: 'CHN-SYMP-06',
    name: 'Chennai Philharmonic & Theatre Gala',
    venue: 'Music Academy, Chennai',
    category: 'theatre',
    dateTime: futureIso(18),
    ticketPrice: 1299,
    availableSeats: 42,
    imageUrl: '/posters/chennai-orchestra.jpg',
    createdAt: futureIso(0),
    updatedAt: futureIso(0),
  },
];

export const CATEGORY_TILES = [
  {
    key: 'concert',
    label: 'Concerts',
    subtitle: 'Electronic arenas, jazz & indie nights',
    image: '/posters/indie-acoustic.jpg',
  },
  {
    key: 'comedy',
    label: 'Comedy Shows',
    subtitle: 'Club specials & regional stand-up tours',
    image: '/posters/comedy-weekly.jpg',
  },
  {
    key: 'party',
    label: 'NYE & Parties',
    subtitle: 'Rooftop countdowns & DJ showcases',
    image: '/posters/rooftop-gala.jpg',
  },
  {
    key: 'conference',
    label: 'Conferences',
    subtitle: 'Developer summits & founder forums',
    image: '/posters/bengaluru-tech.jpg',
  },
  {
    key: 'sports',
    label: 'Sports',
    subtitle: 'Floodlight matches & stadium hospitality',
    image: '/posters/delhi-cricket.jpg',
  },
  {
    key: 'theatre',
    label: 'Theatre',
    subtitle: 'Classical orchestras & stage productions',
    image: '/posters/chennai-orchestra.jpg',
  },
  {
    key: 'workshop',
    label: 'Workshops',
    subtitle: 'Dance intensives & hands-on studios',
    image: '/posters/dance-showcase.jpg',
  },
] as const;

export const SAMPLE_TESTIMONIALS = [
  {
    quote:
      'Booked four comedy passes from Bengaluru in under a minute—each ticket generated its own scannable QR pass right away.',
    author: 'Ananya Rao',
    role: 'Attendee · Sample Review',
    city: 'Bengaluru',
  },
  {
    quote:
      'Gate check-ins during rush hour caught a duplicate screenshot immediately while live analytics tracked net confirmed revenue in INR.',
    author: 'Rohan Deshmukh',
    role: 'Event Organizer · Sample Review',
    city: 'Mumbai',
  },
  {
    quote:
      'Transparent ₹ pricing without hidden surprises, and reissuing my QR pass after switching phones took a single click.',
    author: 'Karthik Nair',
    role: 'Attendee · Sample Review',
    city: 'Chennai',
  },
] as const;

export const HOMEPAGE_FAQS = [
  {
    question: 'Are real payments charged when using UPI, Card, or Net Banking?',
    answer:
      'No. StagePass is an educational and portfolio project featuring a clearly labeled Simulated Indian Checkout. Raw card numbers, CVVs, expiries, UPI PINs, and bank passwords are never collected or persisted by the backend.',
  },
  {
    question: 'How does StagePass prevent double-booking on popular shows?',
    answer:
      'Every booking and payment confirmation runs inside a PostgreSQL transaction using SELECT ... FOR UPDATE row-level locking on the event inventory row, guaranteeing zero overselling under concurrent requests.',
  },
  {
    question: 'How do Digital QR Tickets and reissues work?',
    answer:
      'Confirmed bookings issue one unique ticket per seat. Only SHA-256 token hashes are saved in PostgreSQL. If you lose a pass before check-in, owners can atomically reissue a fresh QR token, immediately invalidating the previous token.',
  },
  {
    question: 'Can I cancel a booking and restore my seats?',
    answer:
      'Yes. Booking owners can cancel confirmed bookings before the event start time as long as none of its digital tickets have already been checked in (USED). Cancelled records are preserved and seats are restored atomically.',
  },
  {
    question: 'When can venue organizers scan QR tickets at the gate?',
    answer:
      'Check-in verification opens 6 hours before an event starts and closes 24 hours afterward (configurable via backend environment variables). Concurrent scans at two gates are serialized with row locks so a pass can only be redeemed once.',
  },
] as const;
