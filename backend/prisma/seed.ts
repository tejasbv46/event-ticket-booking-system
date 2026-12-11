import { z } from 'zod';
import { env } from '../src/config/env';
import { prisma } from '../src/config/prisma';
import { SAFE_USER_SELECT } from '../src/types/auth.types';
import { hashPassword } from '../src/utils/password';

const adminSeedSchema = z.object({
  name: z.string().trim().min(1, 'ADMIN_NAME is required'),
  email: z.string().trim().toLowerCase().email('Valid ADMIN_EMAIL is required'),
  password: z.string().min(8, 'ADMIN_PASSWORD must be at least 8 characters'),
});

export interface AdminSeedInput {
  name?: string;
  email?: string;
  password?: string;
}

/**
 * Creates or updates the initial ADMIN user from environment variables.
 * Safe to rerun multiple times (idempotent upsert).
 */
export async function seedAdmin(input?: AdminSeedInput) {
  const candidate = {
    name: input?.name ?? env.ADMIN_NAME ?? 'Event Admin',
    email: input?.email ?? env.ADMIN_EMAIL,
    password: input?.password ?? env.ADMIN_PASSWORD,
  };

  const parsed = adminSeedSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new Error(
      'Missing or invalid ADMIN_NAME, ADMIN_EMAIL, or ADMIN_PASSWORD environment variables for seeding'
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);

  return prisma.user.upsert({
    where: { email: parsed.data.email },
    update: {
      name: parsed.data.name,
      passwordHash,
      role: 'ADMIN',
    },
    create: {
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      role: 'ADMIN',
    },
    select: SAFE_USER_SELECT,
  });
}

/**
 * Seeds realistic India-focused sample events with INR ticket prices if not already present.
 * Idempotent via eventCode upsert.
 */
export async function seedSampleEvents(): Promise<number> {
  const dayMs = 24 * 60 * 60 * 1000;
  const now = Date.now();

  const samples = [
    {
      eventCode: 'MUM-JAZZ-2027',
      name: 'Mumbai Midnight Jazz Festival',
      venue: 'NCPA Tata Theatre, Mumbai',
      category: 'concert',
      dateTime: new Date(now + 10 * dayMs),
      ticketPrice: 799,
      availableSeats: 60,
      imageUrl: '/posters/mumbai-jazz.jpg',
    },
    {
      eventCode: 'BLR-TECH-2027',
      name: 'Bengaluru Full-Stack Summit',
      venue: 'BIEC Convention Centre, Bengaluru',
      category: 'conference',
      dateTime: new Date(now + 18 * dayMs),
      ticketPrice: 1499,
      availableSeats: 150,
      imageUrl: '/posters/bengaluru-tech.jpg',
    },
    {
      eventCode: 'DEL-CRIC-2027',
      name: 'Delhi Premier T20 Clash',
      venue: 'Arun Jaitley Stadium, New Delhi',
      category: 'sports',
      dateTime: new Date(now + 25 * dayMs),
      ticketPrice: 999,
      availableSeats: 200,
      imageUrl: '/posters/delhi-cricket.jpg',
    },
    {
      eventCode: 'CHN-THET-2027',
      name: 'The Glass Orchestra Premiere',
      venue: 'Music Academy Auditorium, Chennai',
      category: 'theatre',
      dateTime: new Date(now + 32 * dayMs),
      ticketPrice: 599,
      availableSeats: 40,
      imageUrl: '/posters/chennai-orchestra.jpg',
    },
    {
      eventCode: 'BLR-NYE-2027',
      name: 'New Year Unlimited 31',
      venue: 'Nandi Link Grounds, Bengaluru',
      category: 'party',
      dateTime: new Date(now + 12 * dayMs),
      ticketPrice: 699,
      availableSeats: 180,
      imageUrl: '/posters/nye-unlimited.jpg',
    },
    {
      eventCode: 'BLR-ROOF-2027',
      name: "Bangalore's Highest Rooftop NYE Gala",
      venue: 'High Ultra Lounge, Bengaluru',
      category: 'party',
      dateTime: new Date(now + 15 * dayMs),
      ticketPrice: 3999,
      availableSeats: 14,
      imageUrl: '/posters/rooftop-gala.jpg',
    },
    {
      eventCode: 'BLR-CMDY-2027',
      name: 'Stand-Up Comedy Special Live',
      venue: 'Pops of Pastel, Bengaluru',
      category: 'comedy',
      dateTime: new Date(now + 6 * dayMs),
      ticketPrice: 399,
      availableSeats: 12,
      imageUrl: '/posters/comedy-special.jpg',
    },
    {
      eventCode: 'BLR-WKLY-2027',
      name: 'Basavanagudi Comedy Weekly Night',
      venue: 'The Underground Comedy Club, Bengaluru',
      category: 'comedy',
      dateTime: new Date(now + 8 * dayMs),
      ticketPrice: 299,
      availableSeats: 45,
      imageUrl: '/posters/comedy-weekly.jpg',
    },
    {
      eventCode: 'BLR-DNCE-2027',
      name: 'Contemporary & Belly Dance Showcase',
      venue: 'Rajdiv Dance Studio, Bengaluru',
      category: 'workshop',
      dateTime: new Date(now + 9 * dayMs),
      ticketPrice: 1000,
      availableSeats: 28,
      imageUrl: '/posters/dance-showcase.jpg',
    },
    {
      eventCode: 'BLR-INDIE-2027',
      name: 'Indie Acoustic India Tour - Bengaluru',
      venue: 'Phoenix Market City, Whitefield: Bengaluru',
      category: 'concert',
      dateTime: new Date(now + 20 * dayMs),
      ticketPrice: 1999,
      availableSeats: 10,
      imageUrl: '/posters/indie-acoustic.jpg',
    },
    {
      eventCode: 'MUM-SUNB-2027',
      name: 'Sunburn Neon Electronic Festival 2027',
      venue: 'NICE Grounds, Bengaluru',
      category: 'concert',
      dateTime: new Date(now + 28 * dayMs),
      ticketPrice: 2500,
      availableSeats: 320,
      imageUrl: '/posters/sunburn-neon.jpg',
    },
    {
      eventCode: 'MUM-CARN-2027',
      name: 'India Indie Music & Arts Carnival',
      venue: 'Mahalaxmi Race Course, Mumbai',
      category: 'concert',
      dateTime: new Date(now + 35 * dayMs),
      ticketPrice: 4499,
      availableSeats: 250,
      imageUrl: '/posters/music-carnival.jpg',
    },
  ];

  for (const event of samples) {
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: { imageUrl: event.imageUrl },
      create: event,
    });
  }

  return samples.length;
}

async function runCliSeed() {
  try {
    const admin = await seedAdmin();
    console.log(`Seeded ADMIN account: ${admin.email} (${admin.id})`);
    const eventCount = await seedSampleEvents();
    console.log(`Ensured ${eventCount} INR sample events are seeded.`);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  runCliSeed().catch((err) => {
    console.error('Admin seeding failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
