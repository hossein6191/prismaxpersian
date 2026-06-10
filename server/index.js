import './env.js';
import express from 'express';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import {
  weekStats, leaderboard, topTweets, recentTweets,
  castVote, myVote, weekVoteTotal, hallOfFame, getMeta,
} from './db.js';
import { weekId, weekStart, nextReset } from './week.js';
import { runDailySync, archiveFinishedWeeks, startSchedulers } from './jobs.js';
import { WEIGHTS } from './scoring.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: '32kb' }));
app.disable('x-powered-by');

// Minimal hardening
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ── tiny in-memory rate limiter for write endpoints ──────────────────
const hits = new Map();
function limited(ip, max = 30, windowMs = 60e3) {
  const now = Date.now();
  const rec = hits.get(ip) ?? { n: 0, t: now };
  if (now - rec.t > windowMs) { rec.n = 0; rec.t = now; }
  rec.n += 1;
  hits.set(ip, rec);
  return rec.n > max;
}

const clientIp = (req) =>
  (req.headers['x-forwarded-for']?.split(',')[0] ?? req.socket.remoteAddress ?? '')
    .trim();

// ── API ───────────────────────────────────────────────────────────────
app.get('/api/summary', (req, res) => {
  const wid = weekId();
  res.json({
    weekId: wid,
    weekStart: weekStart().toISOString(),
    nextReset: nextReset().toISOString(),
    now: new Date().toISOString(),
    demoMode: getMeta('demo_mode') === '1',
    lastFetch: getMeta('last_fetch_at'),
    weights: WEIGHTS,
    stats: { ...weekStats(wid), votes: weekVoteTotal(wid) },
  });
});

app.get('/api/leaderboard', (req, res) => {
  res.json({ weekId: weekId(), entries: leaderboard(weekId(), 10) });
});

app.get('/api/top-content', (req, res) => {
  const wid = weekId();
  const voter = String(req.query.voter ?? '');
  const voterHash = voter
    ? createHash('sha256').update(`${voter}|${clientIp(req)}`).digest('hex')
    : null;
  res.json({
    weekId: wid,
    totalVotes: weekVoteTotal(wid),
    myVote: voterHash ? myVote(voterHash, wid) : null,
    entries: topTweets(wid, 8),
  });
});

app.get('/api/tweets', (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 12, 50);
  res.json({ weekId: weekId(), entries: recentTweets(weekId(), limit) });
});

app.get('/api/hall-of-fame', (req, res) => {
  res.json({ weeks: hallOfFame(8) });
});

app.post('/api/vote', (req, res) => {
  const ip = clientIp(req);
  if (limited(ip)) return res.status(429).json({ ok: false, error: 'rate_limited' });

  const { tweetId, voter } = req.body ?? {};
  if (!tweetId || !voter || String(voter).length > 64) {
    return res.status(400).json({ ok: false, error: 'bad_request' });
  }
  const voterHash = createHash('sha256').update(`${voter}|${ip}`).digest('hex');
  const result = castVote(voterHash, weekId(), String(tweetId));
  if (!result.ok) return res.status(400).json(result);

  res.json({ ok: true, totalVotes: weekVoteTotal(weekId()) });
});

// Manual sync (protected). Useful right after you add the API key.
app.post('/api/admin/fetch', async (req, res) => {
  const key = process.env.ADMIN_KEY;
  if (!key || req.headers['x-admin-key'] !== key) {
    return res.status(401).json({ ok: false, error: 'unauthorized' });
  }
  try {
    const out = await runDailySync({ force: true });
    res.json(out);
  } catch (e) {
    res.status(502).json({ ok: false, error: e.message });
  }
});

app.get('/api/health', (req, res) => res.json({ ok: true }));

// ── static frontend ───────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: '1h', index: 'index.html' }));

// ── boot ──────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  console.log(`[server] listening on :${PORT}`);
  try {
    archiveFinishedWeeks();           // catch up if the cron was missed
    await runDailySync();             // demo seed or daily-capped sync
  } catch (e) {
    console.error('[server] startup sync failed:', e.message);
  }
  startSchedulers();
});
