#!/usr/bin/env bash
set -euo pipefail

cd backend
npm install --include=dev
npx prisma generate
DATABASE_URL="${DATABASE_URL_UNPOOLED:-$DATABASE_URL}" npx prisma migrate deploy
npx tsx prisma/seed.ts
npm run build

cd ../frontend
npm install --include=dev
npm run build
