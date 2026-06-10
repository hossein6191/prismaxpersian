// Demo data — keeps the site alive until the real X API key is plugged
// in. The first successful real sync wipes all demo rows automatically.

import { db, upsertTweets, insertFame, getMeta, setMeta } from './db.js';
import { scoreTweet } from './scoring.js';
import { weekId, weekStart, prevWeekId } from './week.js';

const AUTHORS = [
  { handle: 'kimia_onchain', name: 'Kimia', followers: 4210 },
  { handle: 'robo_drv', name: 'Robo Driver', followers: 12800 },
  { handle: 'amir_builds', name: 'Amir', followers: 2390 },
  { handle: 'TelemetryTay', name: 'Tay', followers: 8900 },
  { handle: 'physAI_nour', name: 'Nour', followers: 6100 },
  { handle: 'gripper_gg', name: 'GG', followers: 1500 },
  { handle: 'datapilot_x', name: 'Data Pilot', followers: 3300 },
];

const TEXTS = [
  'Just finished my first teleop session on PrismaX. Controlling a real robot arm from my laptop still feels unreal. The latency handling is genuinely impressive.',
  'PrismaX flywheel in one line: teleoperation generates visual data, data trains better models, better models make teleop smoother. Repeat.',
  'Wrote a deep-dive on why robotics is data-starved compared to text AI, and how PrismaX Amplifiers fill that gap. Link below.',
  'Daily pick-and-place run done. Every session adds real training data for physical AI. Prisma Points stacking up too.',
  'The most underrated part of PrismaX: a uniform teleoperation standard. Robotics teams stop rebuilding the same stack over and over.',
  'Watched a friend operate a tabletop arm in SF from another continent through PrismaX. This is what a future labor market looks like.',
  'Thread: 7 things I learned after a week as a PrismaX Amplifier. Number 4 surprised me the most.',
  'Visual data is the bottleneck of physical AI. PrismaX is building the rails to collect it at scale, with the community in the loop.',
  'My teleop accuracy went from sloppy to clean in five sessions. The skill curve is real and it is fun.',
  'Quick explainer for newcomers: what PrismaX is, what Amplifiers do, and why daily sessions matter. Bookmark this one.',
  'a16z-backed, $11M raised, live teleop platform. PrismaX is not a whitepaper project, the arm literally moves when you tell it to.',
  'Recorded my full pick-and-place session today. Watching the gripper follow my inputs in real time never gets old.',
  'Hot take: teleoperation experience will be a resume line within five years. Early PrismaX Amplifiers are ahead of the curve.',
  'Comparing notes with other operators in the community call. Everyone is optimizing grip timing differently. Collective learning at work.',
  'New task dropped on the tabletop arms. More diversity in scenarios means stronger datasets for the models.',
  'If you can play a video game, you can teleoperate. The PrismaX onboarding proves it.',
];

const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

function makeTweet(i, wid, weekStartMs) {
  const a = AUTHORS[i % AUTHORS.length];
  const ageMs = rand(2, 5 * 24) * 3600e3; // 2h … 5d into the week
  const created = new Date(
    Math.min(weekStartMs + ageMs, Date.now() - 3600e3)
  ).toISOString();
  const m = {
    like_count: rand(8, 420),
    reply_count: rand(0, 60),
    retweet_count: rand(1, 90),
    quote_count: rand(0, 25),
    impression_count: rand(800, 60000),
  };
  return {
    id: `demo-${wid}-${i}`,
    week_id: wid,
    author_id: `demo-a${i % AUTHORS.length}`,
    author_handle: a.handle,
    author_name: a.name,
    author_avatar: null,
    author_followers: a.followers,
    text: TEXTS[i % TEXTS.length],
    created_at: created,
    likes: m.like_count,
    replies: m.reply_count,
    reposts: m.retweet_count,
    quotes: m.quote_count,
    impressions: m.impression_count,
    score: scoreTweet(m),
    is_demo: 1,
    fetched_at: new Date().toISOString(),
  };
}

/** Make sure the *current* week has demo rows (only in demo mode). */
export function ensureDemoData() {
  const wid = weekId();
  const have = db
    .prepare('SELECT COUNT(*) AS n FROM tweets WHERE week_id = ?')
    .get(wid).n;

  if (have === 0) {
    const ws = weekStart().getTime();
    upsertTweets(
      Array.from({ length: 16 }, (_, i) => makeTweet(i, wid, ws))
    );
    setMeta('last_fetch_at', new Date().toISOString());
    setMeta('demo_mode', '1');
  }

  // One archived week so Hall of Fame isn't empty on first run.
  if (!getMeta('demo_fame_seeded')) {
    const pwid = prevWeekId();
    const podium = [AUTHORS[1], AUTHORS[3], AUTHORS[0]];
    podium.forEach((a, idx) =>
      insertFame.run({
        week_id: pwid,
        category: 'top_voice',
        rank: idx + 1,
        author_handle: a.handle,
        author_name: a.name,
        author_avatar: null,
        points: [1840.5, 1212.0, 980.5][idx],
        tweet_id: null,
        tweet_text: null,
        votes: 0,
        is_demo: 1,
      })
    );
    insertFame.run({
      week_id: pwid,
      category: 'community_pick',
      rank: 1,
      author_handle: AUTHORS[4].handle,
      author_name: AUTHORS[4].name,
      author_avatar: null,
      points: 1490,
      tweet_id: null,
      tweet_text: TEXTS[1],
      votes: 57,
      is_demo: 1,
    });
    setMeta('demo_fame_seeded', '1');
  }
}
