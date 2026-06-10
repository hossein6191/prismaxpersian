// Week math — everything runs on UTC, weeks start Monday 00:00 UTC.

/** Monday 00:00:00 UTC of the week containing `d`. */
export function weekStart(d = new Date()) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = (t.getUTCDay() + 6) % 7; // Mon=0 … Sun=6
  t.setUTCDate(t.getUTCDate() - day);
  t.setUTCHours(0, 0, 0, 0);
  return t;
}

/** Next Monday 00:00:00 UTC — the moment the leaderboard resets. */
export function nextReset(d = new Date()) {
  const s = weekStart(d);
  return new Date(s.getTime() + 7 * 864e5);
}

/** ISO-8601 week id like "2026-W24". */
export function weekId(d = new Date()) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - dayNum + 3); // shift to Thursday
  const isoYear = t.getUTCFullYear();
  const firstThu = new Date(Date.UTC(isoYear, 0, 4));
  const fDay = (firstThu.getUTCDay() + 6) % 7;
  firstThu.setUTCDate(firstThu.getUTCDate() - fDay + 3);
  const week = 1 + Math.round((t - firstThu) / (7 * 864e5));
  return `${isoYear}-W${String(week).padStart(2, '0')}`;
}

/** Week id of the week *before* the one containing `d`. */
export function prevWeekId(d = new Date()) {
  return weekId(new Date(weekStart(d).getTime() - 864e5));
}
