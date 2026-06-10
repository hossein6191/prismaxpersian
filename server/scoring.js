// Engagement scoring — one number per tweet, summed per author for the
// weekly leaderboard. Weights favor actions that take effort (reposts,
// quotes, replies) over passive likes. Tweak freely.

export const WEIGHTS = {
  like: 1,
  reply: 2,
  quote: 2.5,
  repost: 3,
  impressionsPerPoint: 1000, // every 1 000 views = +1 point
};

export function scoreTweet(m) {
  const likes = m.like_count ?? m.likes ?? 0;
  const replies = m.reply_count ?? m.replies ?? 0;
  const quotes = m.quote_count ?? m.quotes ?? 0;
  const reposts = m.retweet_count ?? m.reposts ?? 0;
  const impressions = m.impression_count ?? m.impressions ?? 0;

  const score =
    likes * WEIGHTS.like +
    replies * WEIGHTS.reply +
    quotes * WEIGHTS.quote +
    reposts * WEIGHTS.repost +
    impressions / WEIGHTS.impressionsPerPoint;

  return Math.round(score * 10) / 10;
}
