# SignalReach

AI lead-generation desk with a **6-stage agent pipeline** for a software services company. It finds companies that look ready to buy outside help with **test automation / QA**, **SDLC / DevOps / process**, or **software development**, researches them, finds decision makers, scores leads, drafts email + LinkedIn outreach, and tracks approvals/replies.

This repository is a **single self-contained Next.js app** (no monorepo). Zip the folder and hand it to the client.

## Pipeline stages

1. **Lead Discovery** — JSearch + Freelancer + inbound form; tags each lead with segment(s)
2. **Company Research** — SSRF-safe website fetch, services, headcount range, hiring activity + LLM summary
3. **Decision Maker Finder** — Hunter.io (+ optional Apollo.io); primary + multiple contacts
4. **AI Qualification** — service categories + 0–100 score with reasons
5. **AI Outreach** — personalized email + LinkedIn connection note (≤300) + LinkedIn follow-up (**drafts only**, never auto-sent)
6. **Approval & Follow-up** — human approval queue, SMTP send, IMAP reply detection, reporting

## Quick start (Docker + Postgres — recommended)

```bash
cp .env.example .env
# set ADMIN_EMAIL, ADMIN_PASSWORD or ADMIN_PASSWORD_HASH, SESSION_SECRET, CRON_SECRET
docker compose up --build
```

Open http://localhost:3847/login  
Default local login when unset: `admin@example.com` / `changeme`

Demo mode is on by default (`DEMO_MODE=true`). Seeded **Sample data** covers all six stages and all three segments.

### Local without Docker

1. Run PostgreSQL and set `DATABASE_URL` in `.env.local` (see `.env.example`)
2. `npm install`
3. `npm run db:seed`
4. `npm run dev` → http://127.0.0.1:3847

## Production keys

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD_HASH` | Dashboard login |
| `SESSION_SECRET` | Cookie encryption (≥32 chars) |
| `CRON_SECRET` | Required for scheduler routes (fail closed) |
| `RAPIDAPI_KEY` | JSearch |
| `HUNTER_API_KEY` | Contact enrichment |
| `APOLLO_API_KEY` | Optional people search |
| `GEMINI_API_KEY` / `OPENAI_API_KEY` | LLM scoring & drafts |
| `LLM_DAILY_CAP` | Live LLM call budget (default 200/day) |
| `SMTP_*` / `IMAP_*` | Outbound mail + reply polling |
| `UNSUBSCRIBE_SECRET` | HMAC for unsubscribe links |

Full list: `.env.example`. Deploy guide: [DEPLOY.md](./DEPLOY.md).

## Dashboard actions

- **Pipeline cards** — run each stage or **Run full pipeline**
- **Approval queue** — edit/approve emails; copy LinkedIn drafts; mark LinkedIn sent manually
- **Reporting** — funnel, segments, reply rate, meetings, score distribution + CSV
- **Inbound form** — `/inbound` (rate-limited, honeypot, LLM daily cap)

## Stack

- Next.js (App Router) + TypeScript + Tailwind
- PostgreSQL + Drizzle (`src/lib/db/`, migrations `0001_init.sql`, `0002_pipeline.sql`)
- Docker Compose / Coolify-ready Dockerfile
- Admin session login (no Cursor auth required for self-host)

## Security notes

- Unsubscribe links are HMAC-signed; HTML is escaped + CSP
- Cron endpoints refuse to run if `CRON_SECRET` is unset
- Company research fetches are http/https only with DNS/IP blocks, timeouts, and size limits
- Untrusted form/job text is delimited in LLM prompts; outputs are clamped
- CSV export escapes leading `= + - @`

## Scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
npm run db:seed
npm run db:hash-password -- 'your-password'
```
