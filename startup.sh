#!/bin/sh

# Source .env file if it exists
if [ -f "/app/.env" ]; then
    echo "Loading environment from /app/.env"
    set -a
    . /app/.env
    set +a
else
    echo "No .env file found. Using environment variables from container runtime."
fi

# Set default environment variables if not provided
export NEXT_PUBLIC_CINESOLVE_WATCH_URL=${NEXT_PUBLIC_CINESOLVE_WATCH_URL:-"http://localhost:2356"}
# Set CINESOLVE_WATCH_URL to match NEXT_PUBLIC_CINESOLVE_WATCH_URL
export CINESOLVE_WATCH_URL=${NEXT_PUBLIC_CINESOLVE_WATCH_URL}
export DATABASE_URL="file:/app/cinesolve-watch/prisma/database/dev.db"

# Ensure NODE_ENV is set to production
export NODE_ENV=production

# Turnstile configuration
export NEXT_PUBLIC_TURNSTILE_SITE_KEY=${NEXT_PUBLIC_TURNSTILE_SITE_KEY:?"NEXT_PUBLIC_TURNSTILE_SITE_KEY is required"}
export TURNSTILE_SECRET_KEY=${TURNSTILE_SECRET_KEY:?"TURNSTILE_SECRET_KEY is required"}

# Debug: Print Turnstile configuration
echo "Debug: Turnstile configuration"
echo "NEXT_PUBLIC_TURNSTILE_SITE_KEY is set to: $NEXT_PUBLIC_TURNSTILE_SITE_KEY"
echo "TURNSTILE_SECRET_KEY is set: $([ ! -z "$TURNSTILE_SECRET_KEY" ] && echo 'yes' || echo 'no')"

# Newsletter app configuration
export NOTION_DATABASE_ID=${NOTION_DATABASE_ID:?"NOTION_DATABASE_ID is required"}
export NOTION_API_KEY=${NOTION_API_KEY:?"NOTION_API_KEY is required"}
export NEWSLETTER_API_KEY=${NEWSLETTER_API_KEY:?"NEWSLETTER_API_KEY is required"}

# Listmonk configuration
export LISTMONK_API_URL=${LISTMONK_API_URL:-"http://localhost:9100/api"}
export LISTMONK_API_USER=${LISTMONK_API_USER:?"LISTMONK_API_USER is required"}
export LISTMONK_API_KEY=${LISTMONK_API_KEY:?"LISTMONK_API_KEY is required"}
export LISTMONK_LIST_ID=${LISTMONK_LIST_ID:?"LISTMONK_LIST_ID is required"}
export LISTMONK_FROM_EMAIL=${LISTMONK_FROM_EMAIL:?"LISTMONK_FROM_EMAIL is required"}

# CineSolve Watch app configuration
export MOVIE_OF_NIGHT_API_HOST=${MOVIE_OF_NIGHT_API_HOST:-"streaming-availability.p.rapidapi.com"}
export MOVIE_OF_NIGHT_API_KEY=${MOVIE_OF_NIGHT_API_KEY:?"MOVIE_OF_NIGHT_API_KEY is required"}
export PORT=${PORT:-"2356"}
export SETUP_TOKEN=${SETUP_TOKEN:?"SETUP_TOKEN is required"}

# Create SQLite database directory if it doesn't exist
mkdir -p /app/cinesolve-watch/prisma/database

cd /app/cinesolve-watch

# Run Prisma migrations
echo "Running database migrations..."
prisma migrate deploy

# Generate Prisma client
echo "Generating Prisma client..."
prisma generate

cd /app

# Debug: Print environment variables
echo "Debug: Environment variables"
echo "NEXT_PUBLIC_CINESOLVE_WATCH_URL: $NEXT_PUBLIC_CINESOLVE_WATCH_URL"
echo "CINESOLVE_WATCH_URL: $CINESOLVE_WATCH_URL"
echo "NEWSLETTER_API_KEY is set: $([ ! -z "$NEWSLETTER_API_KEY" ] && echo 'yes' || echo 'no')"

# Start the applications with PM2
echo "Starting applications..."
exec pm2-runtime start ecosystem.config.js 