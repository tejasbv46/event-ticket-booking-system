import { env } from '../config/env';
import { prisma } from '../config/prisma';

async function verifyDatabase() {
  console.log(`Checking PostgreSQL connection (${env.NODE_ENV})...`);
  try {
    const result = await prisma.$queryRaw<Array<{ current_database: string; version: string }>>`
      SELECT current_database(), version()
    `;
    console.log('Connected successfully:', result[0]);
  } finally {
    await prisma.$disconnect();
  }
}

verifyDatabase().catch((error) => {
  console.error('Database verification failed:', error);
  process.exit(1);
});
