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
    },
    {
      eventCode: 'BLR-TECH-2027',
      name: 'Bengaluru Full-Stack Summit',
      venue: 'BIEC Convention Centre, Bengaluru',
      category: 'conference',
      dateTime: new Date(now + 18 * dayMs),
      ticketPrice: 1499,
      availableSeats: 150,
    },
    {
      eventCode: 'DEL-CRIC-2027',
      name: 'Delhi Premier T20 Clash',
      venue: 'Arun Jaitley Stadium, New Delhi',
      category: 'sports',
      dateTime: new Date(now + 25 * dayMs),
      ticketPrice: 999,
      availableSeats: 200,
    },
    {
      eventCode: 'CHN-THET-2027',
      name: 'The Glass Orchestra Premiere',
      venue: 'Music Academy Auditorium, Chennai',
      category: 'theatre',
      dateTime: new Date(now + 32 * dayMs),
      ticketPrice: 599,
      availableSeats: 40,
    },
  ];

  for (const event of samples) {
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: {},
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
