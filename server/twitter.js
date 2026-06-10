// X (Twitter) API v2 — recent search. The recent-search endpoint covers
// the last 7 days, which matches the weekly window perfectly.
// Docs: https://developer.x.com/en/docs/x-api/tweets/search/api-reference/get-tweets-search-recent

import { scoreTweet } from './scoring.js';
import { weekId } from './week.js';

const API = 'https://api.x.com/2/tweets/search/recent';

/**
 * Pull tweets matching TWITTER_QUERY since `sinceISO`.
 * Returns rows ready for db.upsertTweets(), or throws on hard failure.
 */
export async function fetchRecentTweets({ token, query, sinceISO, maxPages = 2 }) {
  const rows = [];
  let nextToken = null;
  let pages = 0;

  do {
    const url = new URL(API);
    url.searchParams.set('query', query);
    url.searchParams.set('max_results', '100');
    url.searchParams.set('start_time', sinceISO);
    url.searchParams.set(
      'tweet.fields',
      'public_metrics,created_at,author_id,lang'
    );
    url.searchParams.set('expansions', 'author_id');
    url.searchParams.set(
      'user.fields',
      'username,name,profile_image_url,public_metrics'
    );
    if (nextToken) url.searchParams.set('next_token', nextToken);

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (res.status === 429) {
      // Rate-limited: keep whatever we already collected.
      console.warn('[twitter] 429 rate limit — stopping pagination');
      break;
    }
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`X API ${res.status}: ${body.slice(0, 300)}`);
    }

    const json = await res.json();
    const users = new Map(
      (json.includes?.users ?? []).map((u) => [u.id, u])
    );

    for (const t of json.data ?? []) {
      const u = users.get(t.author_id) ?? {};
      const m = t.public_metrics ?? {};
      const created = t.created_at ?? new Date().toISOString();
      rows.push({
        id: t.id,
        week_id: weekId(new Date(created)),
        author_id: t.author_id ?? null,
        author_handle: u.username ?? 'unknown',
        author_name: u.name ?? u.username ?? 'Unknown',
        author_avatar:
          (u.profile_image_url ?? '').replace('_normal', '_200x200') || null,
        author_followers: u.public_metrics?.followers_count ?? 0,
        text: t.text ?? '',
        created_at: created,
        likes: m.like_count ?? 0,
        replies: m.reply_count ?? 0,
        reposts: m.retweet_count ?? 0,
        quotes: m.quote_count ?? 0,
        impressions: m.impression_count ?? 0,
        score: scoreTweet(m),
        is_demo: 0,
        fetched_at: new Date().toISOString(),
      });
    }

    nextToken = json.meta?.next_token ?? null;
    pages += 1;
  } while (nextToken && pages < maxPages);

  return rows;
}
