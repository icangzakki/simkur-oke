#!/usr/bin/env bash
set -euo pipefail
bash scripts/siapkan-db-uji.sh
export DATABASE_URL="postgresql://${PGUSER:-simkur}@${PGHOST:-localhost}:${PGPORT:-5433}/simkur_test?schema=public"
npx vitest run "$@"
