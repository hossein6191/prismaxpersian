// SQLite layer — uses Node's built-in `node:sqlite` (Node 22+).
// Zero native dependencies: nothing to compile, works on any host.

import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const DATA_DIR = process.env.DATA_DIR || path.resolve('data');
mkdirSync(DATA_DIR, { recursive: true });

export const db = new DatabaseSync(path.join(DATA_DIR, 'tracker.db'));
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS tweets (
    id             TEXT PRIMARY KEY,
    week_id        TEXT NOT NULL,
    author_id      TEXT,
    author_handle  TEXT NOT NULL,
    author_name    TEXT,
    author_avatar  TEXT,
    author_followers INTEGER DEFAULT 0,
    text           TEXT,
    created_at     TEXT,
    likes          INTEGER DEFAULT 0,
    replies        INTEGER DEFAULT 0,
    reposts        INTEGER DEFAULT 0,
    quotes         INTEGER DEFAULT 0,
    impressions    INTEGER DEFAULT 0,
    score          REAL    DEFAULT 0,
    is_demo        INTEGER DEFAULT 0,
    fetched_at     TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_tweets_week  ON tweets(week_id);
  CREATE INDEX IF NOT EXISTS idx_tweets_score ON tweets(week_id, score DESC);

  CREATE TABLE IF NOT EXISTS votes (
    voter_hash TEXT NOT NULL,
    week_id    TEXT NOT NULL,
    tweet_id   TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (voter_hash, week_id)
  );
  CREATE INDEX IF NOT EXISTS idx_votes_week ON votes(week_id, tweet_id);

  CREATE TABLE IF NOT EXISTS hall_of_fame (
    week_id       TEXT NOT NULL,
    category      TEXT NOT NULL,            -- 'top_voice' | 'community_pick'
    rank          INTEGER DEFAULT 1,
    author_handle TEXT,
    author_name   TEXT,
    author_avatar TEXT,
    points        REAL DEFAULT 0,
    tweet_id      TEXT,
    tweet_text    TEXT,
    votes         INTEGER DEFAULT 0,
    is_demo       INTEGER DEFAULT 0,
    PRIMARY KEY (week_id, category, rank)
  );

  CREATE TABLE IF NOT EXISTS meta (
    key   TEXT PRIMARY KEY,
    value TEXT
  );
`);

/** Run fn inside a transaction (BEGIN/COMMIT, rollback on throw). */
function transaction(fn) {
  return (...args) => {
    db.exec('BEGIN');
    try {
      const out = fn(...args);
      db.exec('COMMIT');
      return out;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  };
}

// ── meta helpers ─────────────────────────────────────────────────────
export const getMeta = (key) =>
  db.prepare('SELECT value FROM meta WHERE key = ?').get(key)?.value ?? null;

export const setMeta = (key, value) =>
  db
    .prepare(
      'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    )
    .run(key, String(value));

// ── tweets ───────────────────────────────────────────────────────────
const upsertStmt = db.prepare(`
  INSERT INTO tweets (id, week_id, author_id, author_handle, author_name,
    author_avatar, author_followers, text, created_at,
    likes, replies, reposts, quotes, impressions, score, is_demo, fetched_at)
  VALUES (@id, @week_id, @author_id, @author_handle, @author_name,
    @author_avatar, @author_followers, @text, @created_at,
    @likes, @replies, @reposts, @quotes, @impressions, @score, @is_demo, @fetched_at)
  ON CONFLICT(id) DO UPDATE SET
    likes = excluded.likes,
    replies = excluded.replies,
    reposts = excluded.reposts,
    quotes = excluded.quotes,
    impressions = excluded.impressions,
    score = excluded.score,
    author_avatar = excluded.author_avatar,
    author_followers = excluded.author_followers,
    fetched_at = excluded.fetched_at
`);

export const upsertTweets = transaction((rows) => {
  for (const r of rows) upsertStmt.run(r);
});

export const weekStats = (wid) =>
  db
    .prepare(
      `SELECT COUNT(*) AS tweets,
              COUNT(DISTINCT author_handle) AS voices,
              COALESCE(SUM(likes + replies + reposts + quotes), 0) AS engagement
       FROM tweets WHERE week_id = ?`
    )
    .get(wid);

export const leaderboard = (wid, limit = 10) =>
  db
    .prepare(
      `SELECT author_handle, MAX(author_name) AS author_name,
              MAX(author_avatar) AS author_avatar,
              MAX(author_followers) AS followers,
              COUNT(*) AS tweet_count,
              ROUND(SUM(score), 1) AS total_score,
              SUM(likes + replies + reposts + quotes) AS engagement
       FROM tweets WHERE week_id = ?
       GROUP BY author_handle
       ORDER BY total_score DESC
       LIMIT ?`
    )
    .all(wid, limit);

export const topTweets = (wid, limit = 8) =>
  db
    .prepare(
      `SELECT t.*,
              (SELECT COUNT(*) FROM votes v
                WHERE v.week_id = t.week_id AND v.tweet_id = t.id) AS vote_count
       FROM tweets t WHERE t.week_id = ?
       ORDER BY t.score DESC LIMIT ?`
    )
    .all(wid, limit);

export const recentTweets = (wid, limit = 12) =>
  db
    .prepare(
      `SELECT * FROM tweets WHERE week_id = ?
       ORDER BY datetime(created_at) DESC LIMIT ?`
    )
    .all(wid, limit);

// ── votes ────────────────────────────────────────────────────────────
export function castVote(voterHash, wid, tweetId) {
  const exists = db
    .prepare('SELECT 1 FROM tweets WHERE id = ? AND week_id = ?')
    .get(tweetId, wid);
  if (!exists) return { ok: false, error: 'unknown_tweet' };

  db.prepare(
    `INSERT INTO votes (voter_hash, week_id, tweet_id, created_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(voter_hash, week_id) DO UPDATE SET
       tweet_id = excluded.tweet_id, created_at = excluded.created_at`
  ).run(voterHash, wid, tweetId, new Date().toISOString());
  return { ok: true };
}

export const myVote = (voterHash, wid) =>
  db
    .prepare('SELECT tweet_id FROM votes WHERE voter_hash = ? AND week_id = ?')
    .get(voterHash, wid)?.tweet_id ?? null;

export const weekVoteTotal = (wid) =>
  db.prepare('SELECT COUNT(*) AS n FROM votes WHERE week_id = ?').get(wid).n;

// ── hall of fame ─────────────────────────────────────────────────────
export const hallOfFame = (limit = 8) => {
  const weeks = db
    .prepare(
      'SELECT DISTINCT week_id FROM hall_of_fame ORDER BY week_id DESC LIMIT ?'
    )
    .all(limit)
    .map((r) => r.week_id);
  return weeks.map((wid) => ({
    week_id: wid,
    entries: db
      .prepare(
        'SELECT * FROM hall_of_fame WHERE week_id = ? ORDER BY category DESC, rank ASC'
      )
      .all(wid),
  }));
};

export const insertFame = db.prepare(`
  INSERT OR REPLACE INTO hall_of_fame
    (week_id, category, rank, author_handle, author_name, author_avatar,
     points, tweet_id, tweet_text, votes, is_demo)
  VALUES (@week_id, @category, @rank, @author_handle, @author_name,
     @author_avatar, @points, @tweet_id, @tweet_text, @votes, @is_demo)
`);

export const clearDemoRows = () => {
  db.prepare('DELETE FROM tweets WHERE is_demo = 1').run();
  db.prepare('DELETE FROM hall_of_fame WHERE is_demo = 1').run();
};

export const hasRealTweets = (wid) =>
  !!db
    .prepare('SELECT 1 FROM tweets WHERE week_id = ? AND is_demo = 0 LIMIT 1')
    .get(wid);
