// Scheduled jobs:
//   1. Daily sync   — pulls fresh tweets from the X API (once per day).
//   2. Weekly reset — Monday 00:01 UTC: archives last week's winners
//                     into the Hall of Fame. The live board resets by
//                     definition (queries are scoped to the new week_id).

import cron from 'node-cron';
import {
  db, getMeta, setMeta, upsertTweets, leaderboard, topTweets,
  insertFame, clearDemoRows, hasRealTweets,
} from './db.js';
import { fetchRecentTweets } from './twitter.js';
import { ensureDemoData } from './seed.js';
import { weekId, weekStart, prevWeekId } from './week.js';

const MIN_GAP_HOURS = 20; // safety: never sync more than ~once/day

export async function runDailySync({ force = false } = {}) {
  const token = process.env.TWITTER_BEARER_TOKEN?.trim();

  if (!token) {
    ensureDemoData();
    return { ok: true, demo: true, message: 'No API key — demo data active' };
  }

  const last = getMeta('last_real_fetch_at');
  if (!force && last) {
    const hours = (Date.now() - new Date(last).getTime()) / 3600e3;
    if (hours < MIN_GAP_HOURS) {
      return {
        ok: true,
        skipped: true,
        message: `Synced ${hours.toFixed(1)}h ago — daily cap respected`,
      };
    }
  }

  const sinceISO = weekStart().toISOString();
  const rows = await fetchRecentTweets({
    token,
    query: process.env.TWITTER_QUERY || '("PrismaX" OR @PrismaXai) -is:retweet',
    sinceISO,
    maxPages: Number(process.env.TWITTER_MAX_PAGES || 2),
  });

  const currentWid = weekId();
  const weekRows = rows.filter((r) => r.week_id === currentWid);
  upsertTweets(weekRows);

  // First real data → retire the demo rows.
  if (weekRows.length && getMeta('demo_mode') === '1') {
    clearDemoRows();
    setMeta('demo_mode', '0');
  }

  const now = new Date().toISOString();
  setMeta('last_fetch_at', now);
  setMeta('last_real_fetch_at', now);

  return { ok: true, fetched: weekRows.length };
}

/** Archive any finished week that hasn't been archived yet. */
export function archiveFinishedWeeks() {
  const pwid = prevWeekId();
  const done = db
    .prepare('SELECT 1 FROM hall_of_fame WHERE week_id = ? LIMIT 1')
    .get(pwid);
  if (done) return { archived: false };

  const rowsExist = db
    .prepare('SELECT 1 FROM tweets WHERE week_id = ? LIMIT 1')
    .get(pwid);
  if (!rowsExist) return { archived: false };

  const isDemo = hasRealTweets(pwid) ? 0 : 1;

  // Top 3 voices by total score
  leaderboard(pwid, 3).forEach((a, idx) =>
    insertFame.run({
      week_id: pwid,
      category: 'top_voice',
      rank: idx + 1,
      author_handle: a.author_handle,
      author_name: a.author_name,
      author_avatar: a.author_avatar,
      points: a.total_score,
      tweet_id: null,
      tweet_text: null,
      votes: 0,
      is_demo: isDemo,
    })
  );

  // Community pick = most-voted tweet (ties → higher score)
  const pick = db
    .prepare(
      `SELECT t.*, COUNT(v.tweet_id) AS vote_count
       FROM tweets t
       LEFT JOIN votes v ON v.tweet_id = t.id AND v.week_id = t.week_id
       WHERE t.week_id = ?
       GROUP BY t.id
       ORDER BY vote_count DESC, t.score DESC
       LIMIT 1`
    )
    .get(pwid);

  if (pick) {
    insertFame.run({
      week_id: pwid,
      category: 'community_pick',
      rank: 1,
      author_handle: pick.author_handle,
      author_name: pick.author_name,
      author_avatar: pick.author_avatar,
      points: pick.score,
      tweet_id: pick.id,
      tweet_text: (pick.text || '').slice(0, 280),
      votes: pick.vote_count,
      is_demo: isDemo,
    });
  }

  console.log(`[jobs] archived week ${pwid}`);
  return { archived: true, week: pwid };
}

export function startSchedulers() {
  const fetchCron = process.env.FETCH_CRON || '0 12 * * *';
  const resetCron = process.env.RESET_CRON || '1 0 * * 1';

  cron.schedule(fetchCron, () => {
    runDailySync().catch((e) => console.error('[jobs] daily sync failed:', e.message));
  }, { timezone: 'UTC' });

  cron.schedule(resetCron, () => {
    try { archiveFinishedWeeks(); } catch (e) { console.error('[jobs] archive failed:', e.message); }
  }, { timezone: 'UTC' });

  console.log(`[jobs] daily sync "${fetchCron}" · weekly reset "${resetCron}" (UTC)`);
}
