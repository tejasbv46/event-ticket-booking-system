import { prisma } from '../../src/config/prisma';

/**
 * Truncates all domain tables in the isolated test database.
 * Guards against accidentally running against a non-test database.
 */
export async function resetTestDatabase(): Promise<void> {
  const dbUrl = process.env.DATABASE_URL ?? '';
  if (process.env.NODE_ENV !== 'test' || !dbUrl.includes('test')) {
    throw new Error('Refusing to reset database outside isolated test environment');
  }

  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "audit_logs", "tickets", "payments", "bookings", "events", "users" RESTART IDENTITY CASCADE'
  );
}
