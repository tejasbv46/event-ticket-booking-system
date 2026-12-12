#!/bin/sh
set -e

echo "Applying PostgreSQL migrations..."
npx prisma migrate deploy

if [ "${SEED_ON_BOOT}" = "true" ]; then
  echo "Running idempotent database seed..."
  npm run prisma:seed
fi

exec node dist/server.js
