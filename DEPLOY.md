# Deploying SignalReach (self-hosted)

SignalReach is a single Next.js app + PostgreSQL. It is designed for open-source, self-hostable deploy — **Coolify** on any VPS is the recommended path. No Cursor account is required at runtime; access control is a simple admin login.

## Prerequisites

- Docker + Docker Compose **or** a Coolify instance on a VPS
- A domain pointed at your VPS (for HTTPS)

## Local run with Docker

```bash
cp .env.example .env
# edit ADMIN_EMAIL, ADMIN_PASSWORD / ADMIN_PASSWORD_HASH, SESSION_SECRET, CRON_SECRET
docker compose up --build
```

- App: http://localhost:3847  
- Login: `ADMIN_EMAIL` / `ADMIN_PASSWORD` (default `admin@example.com` / `changeme`)  
- Postgres volume: `signalreach_pg`  
- Cron sidecar hits sourcing (every 6h) and campaign (every 15m) with `CRON_SECRET`

Without Docker (dev machine with local Postgres):

```bash
# Create DB matching DATABASE_URL in .env.local
cp .env.example .env.local
npm install
npm run db:seed
npm run dev
```

## Coolify deploy (VPS)

1. **Install Coolify** on your VPS (official docs: https://coolify.io). Open the Coolify UI and connect your server.
2. **New Resource → Docker Compose** (or Dockerfile). Point it at this repository.
3. Prefer `docker-compose.coolify.yml` if Coolify will own HTTPS and you will add scheduled tasks there. Otherwise use full `docker-compose.yml` (includes cron sidecar).
4. **Set environment variables** in Coolify (at minimum):

| Variable | Notes |
| --- | --- |
| `POSTGRES_PASSWORD` | Strong password |
| `DATABASE_URL` | `postgres://signalreach:<password>@db:5432/signalreach` (Compose service name `db`) |
| `SESSION_SECRET` | ≥32 random chars |
| `ADMIN_EMAIL` | Your login email |
| `ADMIN_PASSWORD_HASH` | From `npx tsx scripts/hash-password.ts '…'` |
| `CRON_SECRET` | Random; required or cron routes return 503 |
| `UNSUBSCRIBE_SECRET` | Random HMAC secret |
| `UNSUBSCRIBE_URL_BASE` | `https://your.domain/api/unsubscribe` |
| `DEMO_MODE` | `false` when live keys are set |
| API / SMTP / IMAP keys | As needed (see `.env.example`) |

5. **Domain + HTTPS**: In Coolify, attach your domain to the `app` service (port `3847`). Coolify provisions Let’s Encrypt certificates.
6. **Healthcheck**: `/api/health` is already defined in the Dockerfile/Compose.
7. **Scheduled tasks** (if not using the cron sidecar):

```bash
# Full 6-stage pipeline — every 6 hours
curl -X POST -H "Authorization: Bearer $CRON_SECRET" -H "Content-Type: application/json" \
  -d '{}' https://your.domain/api/pipeline/process

# Approval / SMTP send + IMAP reply poll — every 15 minutes
curl -X POST -H "Authorization: Bearer $CRON_SECRET" -H "Content-Type: application/json" \
  -d '{"stage":"approval"}' https://your.domain/api/pipeline/process
```

Add these as Coolify scheduled tasks (or system cron on the VPS). The Compose cron sidecar already runs this schedule.

8. **Deploy**, open `https://your.domain/login`, sign in, confirm demo/sample data or turn off demo mode and run sourcing.

## Postgres backups

Compose volume name: `signalreach_pg`.

```bash
# Backup
docker compose exec -T db pg_dump -U signalreach signalreach | gzip > signalreach-$(date +%F).sql.gz

# Restore
gunzip -c signalreach-YYYY-MM-DD.sql.gz | docker compose exec -T db psql -U signalreach signalreach
```

In Coolify, enable volume backups for the Postgres volume or schedule the dump above via a Coolify scheduled task writing to object storage.

## Security checklist

- Set `ADMIN_PASSWORD_HASH` (not plain `ADMIN_PASSWORD`) in production
- Set strong `SESSION_SECRET`, `CRON_SECRET`, `UNSUBSCRIBE_SECRET`
- Keep `CRON_SECRET` set — scheduler routes refuse to run if it is missing
- Restrict VPS firewall to 80/443 (and SSH); do not expose Postgres publicly

## Updating

```bash
git pull
docker compose up --build -d
```

Migrations run automatically on app boot (`src/lib/db/migrations/0001_init.sql`).
