#!/bin/sh
set -e

if [ "$NODE_ENV" = "production" ]; then
  secret="${NEXTAUTH_SECRET:-}"
  if [ -z "$secret" ] || [ "${#secret}" -lt 32 ]; then
    echo "NEXTAUTH_SECRET must be a random string of at least 32 characters" >&2
    exit 1
  fi
  case "$secret" in
    word-catch-dev-secret-change-me|change-me-in-production|secret|changeme)
      echo "NEXTAUTH_SECRET is a known default value; generate a new secret before starting" >&2
      exit 1
      ;;
  esac
fi

npx prisma migrate deploy
npx tsx prisma/seed.ts || true
exec npx next start -H 0.0.0.0 -p 3000
