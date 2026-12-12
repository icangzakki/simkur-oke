#!/usr/bin/env bash
# Membuat ulang database uji terpisah (simkur_test) agar tes tidak mencemari data dev.
# Menggunakan Postgres dari DATABASE_URL_ADMIN atau default lokal (port 5433).
set -euo pipefail
export PATH="/opt/homebrew/opt/postgresql@17/bin:$PATH"
HOST="${PGHOST:-localhost}"; PORT="${PGPORT:-5433}"; USER_DB="${PGUSER:-simkur}"
dropdb -h "$HOST" -p "$PORT" -U "$USER_DB" --if-exists simkur_test
createdb -h "$HOST" -p "$PORT" -U "$USER_DB" simkur_test
export DATABASE_URL="postgresql://$USER_DB@$HOST:$PORT/simkur_test?schema=public"
npx prisma migrate deploy >/dev/null
SEED_PASSWORD="${SEED_PASSWORD:-Contoh12345}" npx tsx prisma/seed.ts >/dev/null
echo "Database uji siap: $DATABASE_URL"
