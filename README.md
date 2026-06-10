# PrismaX Weekly Tweet Tracker

Community-built weekly tracker for PrismaX content on X (Twitter).
Tracks tweets, scores them, shows a weekly leaderboard, lets the community
vote for the best content of the week, and archives winners into a Hall of Fame.
Leaderboard resets every Monday 00:00 UTC. The X API is called **once per day**.

> Not an official PrismaX product.

## Stack

- **Backend:** Node.js 20+, Express 5 (ESM), better-sqlite3, node-cron
- **Frontend:** No-build ES modules + importmap, Three.js (CDN), vanilla JS
- **Languages:** English + Farsi (full RTL support)
- **DB:** SQLite (single file, zero config)

## Quick start

```bash
npm install
cp .env.example .env     # then edit .env
npm start                # http://localhost:3000
```

With no `TWITTER_BEARER_TOKEN` set, the site runs in **DEMO MODE** with seeded
fake tweets so you can see every section working. The first successful real
fetch automatically wipes demo data.

## Environment variables (.env)

| Var | What it is | Default |
|---|---|---|
| `TWITTER_BEARER_TOKEN` | X API v2 Bearer token. **Paste yours here.** | _(empty = demo mode)_ |
| `TWITTER_QUERY` | Recent-search query | `("PrismaX" OR @PrismaXai) -is:retweet` |
| `TWITTER_MAX_PAGES` | Pages per daily fetch (100 tweets/page) | `2` |
| `FETCH_CRON` | Daily sync schedule (UTC) | `0 12 * * *` |
| `RESET_CRON` | Weekly archive schedule (UTC) | `1 0 * * 1` |
| `ADMIN_KEY` | Secret for manual fetch endpoint | _(empty = disabled)_ |
| `DATA_DIR` | Where SQLite file lives | `./data` |
| `PORT` | Server port | `3000` |

## Where to plug in your stuff

| What you'll give later | Where it goes |
|---|---|
| **X API key** | `.env` → `TWITTER_BEARER_TOKEN` |
| **Official PrismaX handle** | `.env` → `TWITTER_QUERY` (confirm `@PrismaXai`) |
| **Real logo** | Replace `public/assets/logo-placeholder.svg` (same filename = zero code changes) |
| **Images / OG banner** | Drop into `public/assets/`, reference in `public/index.html` |
| **Wording / translations** | `public/js/i18n.js` (EN + FA dictionaries) |
| **Score weights** | `server/scoring.js` |

## API

| Method | Route | Notes |
|---|---|---|
| GET | `/api/summary` | Week id, stats, next reset time, demo flag |
| GET | `/api/leaderboard` | Top voices this week |
| GET | `/api/top-content?voter=ID` | Vote candidates + your vote |
| GET | `/api/tweets?limit=12` | Latest tracked tweets |
| GET | `/api/hall-of-fame` | Archived past weeks |
| POST | `/api/vote` | `{ tweetId, voter }` — 1 vote/person/week (changeable) |
| POST | `/api/admin/fetch` | Manual sync. Header: `x-admin-key` |
| GET | `/api/health` | Uptime check |

## Deploy on Railway

1. Push this folder to a GitHub repo → Railway → **New Project → Deploy from GitHub**.
2. Add a **Volume**, mount it at `/data`.
3. Set env vars: `DATA_DIR=/data`, `TWITTER_BEARER_TOKEN=...`, `ADMIN_KEY=...`.
4. Done — Railway runs `npm start` automatically.

## How scoring works

`score = likes×1 + replies×2 + quotes×2.5 + reposts×3 + impressions/1000`

Weekly cycle: tweets collected Mon→Sun (UTC). Every Monday 00:01 UTC the top-3
voices and the most-voted tweet ("Community Pick") are archived to the Hall of
Fame and the board starts fresh.
