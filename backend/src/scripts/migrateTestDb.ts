import { execSync } from 'node:child_process';
import { env } from '../config/env';

if (!env.TEST_DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL must be set in backend/.env to migrate the test database');
}

console.log('Applying Prisma migrations to TEST_DATABASE_URL...');
execSync('npx prisma migrate deploy', {
  stdio: 'inherit',
  env: {
    ...process.env,
    DATABASE_URL: env.TEST_DATABASE_URL,
  },
});
console.log('Test database migrations applied successfully.');
