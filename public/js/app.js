// App logic — loads API data, renders dynamic sections, handles voting
// and the reset countdown. Re-renders on language switch.

(function () {
  const $ = (s) => document.querySelector(s);

  // Stable anonymous voter id (paired with IP server-side)
  const voterId =
    localStorage.getItem('px_voter') ||
    (() => {
      const id = crypto.randomUUID();
      localStorage.setItem('px_voter', id);
      return id;
    })();

  const state = { summary: null, board: null, top: null, feed: null, fame: null };
  let clockOffset = 0; // serverNow - clientNow

  // ── utils ───────────────────────────────────────────────────────────
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
    );

  const nf = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
  const fmt = (n) => nf.format(Number(n) || 0);

  const initials = (name) => esc((name || '?').trim().slice(0, 2).toUpperCase());

  const avatar = (url, name, cls) =>
    url
      ? `<span class="${cls}"><img src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.textContent='${initials(name)}'"></span>`
      : `<span class="${cls}">${initials(name)}</span>`;

  const tweetUrl = (tw) =>
    tw.is_demo ? '#' : `https://x.com/${encodeURIComponent(tw.author_handle)}/status/${encodeURIComponent(tw.id)}`;

  const shortTime = (iso) => {
    try {
      return new Intl.DateTimeFormat('en-GB', {
        weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
      }).format(new Date(iso));
    } catch { return ''; }
  };

  function toast(msg) {
    let el = $('#toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.style.cssText =
        'position:fixed;bottom:24px;inset-inline-start:50%;transform:translateX(-50%);' +
        'background:#DFD8D0;color:#161616;padding:10px 18px;font-weight:700;font-size:13px;' +
        'z-index:99;transition:opacity .3s;border-radius:2px';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.opacity = '1';
    clearTimeout(el._t);
    el._t = setTimeout(() => (el.style.opacity = '0'), 2200);
  }

  // ── data loading ─────────────────────────────────────────────────────
  async function getJSON(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url} → ${r.status}`);
    return r.json();
  }

  async function loadAll() {
    try {
      const [summary, board, top, feed, fame] = await Promise.all([
        getJSON('/api/summary'),
        getJSON('/api/leaderboard'),
        getJSON(`/api/top-content?voter=${encodeURIComponent(voterId)}`),
        getJSON('/api/tweets?limit=12'),
        getJSON('/api/hall-of-fame'),
      ]);
      Object.assign(state, { summary, board, top, feed, fame });
      clockOffset = new Date(summary.now).getTime() - Date.now();
      renderAll();
    } catch (e) {
      console.error('load failed', e);
    }
  }

  function renderAll() {
    renderSummary();
    renderBoard();
    renderVotes();
    renderFeed();
    renderFame();
  }

  // ── summary / telemetry / countdown ──────────────────────────────────
  function renderSummary() {
    const s = state.summary;
    if (!s) return;
    $('#weekChip').textContent = s.weekId;
    $('#stTweets').textContent = fmt(s.stats.tweets);
    $('#stVoices').textContent = fmt(s.stats.voices);
    $('#stEngage').textContent = fmt(s.stats.engagement);
    $('#stVotes').textContent = fmt(s.stats.votes);
    $('#stSync').textContent = s.lastFetch ? shortTime(s.lastFetch) + ' UTC' : '—';
    $('#demoFlag').hidden = !s.demoMode;
  }

  function tickCountdown() {
    const s = state.summary;
    if (!s) return;
    let ms = new Date(s.nextReset).getTime() - (Date.now() + clockOffset);
    if (ms < 0) { loadAll(); return; }     // week rolled over → refresh
    const d = Math.floor(ms / 864e5); ms -= d * 864e5;
    const h = Math.floor(ms / 36e5); ms -= h * 36e5;
    const m = Math.floor(ms / 6e4); ms -= m * 6e4;
    const sec = Math.floor(ms / 1e3);
    const pad = (n) => String(n).padStart(2, '0');
    $('#cdD').textContent = pad(d);
    $('#cdH').textContent = pad(h);
    $('#cdM').textContent = pad(m);
    $('#cdS').textContent = pad(sec);
  }

  // ── leaderboard ──────────────────────────────────────────────────────
  function renderBoard() {
    const list = $('#boardList');
    const entries = state.board?.entries ?? [];
    if (!entries.length) {
      list.innerHTML = `<li class="board-empty">${esc(t('feed.empty'))}</li>`;
      return;
    }
    const max = Math.max(...entries.map((e) => e.total_score), 1);
    list.innerHTML = entries
      .map(
        (e, i) => `
      <li class="board-row ${i === 0 ? 'is-first' : ''}">
        <span class="board-rank">${String(i + 1).padStart(2, '0')}</span>
        ${avatar(e.author_avatar, e.author_name, 'board-avatar')}
        <span class="board-id">
          <span class="board-name">${esc(e.author_name)}</span><br>
          <span class="board-handle">@${esc(e.author_handle)}</span>
        </span>
        <span class="board-count num">${fmt(e.tweet_count)} ${esc(t('lb.posts'))}</span>
        <span class="board-barwrap"><span class="board-bar" style="width:${(e.total_score / max) * 100}%"></span></span>
        <span class="board-score num">${fmt(e.total_score)}</span>
      </li>`
      )
      .join('');
  }

  // ── voting ───────────────────────────────────────────────────────────
  function renderVotes() {
    const grid = $('#voteGrid');
    const data = state.top;
    const entries = data?.entries ?? [];
    if (!entries.length) {
      grid.innerHTML = `<p class="board-empty">${esc(t('vote.empty'))}</p>`;
      return;
    }
    const total = Math.max(data.totalVotes, 1);
    grid.innerHTML = entries
      .map((tw) => {
        const mine = data.myVote === tw.id;
        const pct = Math.round((tw.vote_count / total) * 100);
        return `
      <article class="vote-card ${mine ? 'is-mine' : ''}">
        <div class="vc-author">
          ${avatar(tw.author_avatar, tw.author_name, 'vc-avatar')}
          <div><div class="vc-name">${esc(tw.author_name)}</div>
          <div class="vc-handle">@${esc(tw.author_handle)}</div></div>
        </div>
        <p class="vc-text">${esc(tw.text)}</p>
        <div class="vc-metrics num">
          <span>♡ ${fmt(tw.likes)}</span><span>↺ ${fmt(tw.reposts)}</span>
          <span>✎ ${fmt(tw.replies)}</span><span>SCORE ${fmt(tw.score)}</span>
        </div>
        <div class="vc-votebar"><span style="width:${pct}%"></span></div>
        <div class="vc-foot">
          <span class="vc-count num">${fmt(tw.vote_count)} ${esc(t('vote.votesWord'))} · ${pct}%</span>
          <button class="vote-btn ${mine ? 'is-voted' : ''}" data-id="${esc(tw.id)}">
            ${esc(mine ? t('vote.btnVoted') : t('vote.btn'))}
          </button>
        </div>
      </article>`;
      })
      .join('');

    grid.querySelectorAll('.vote-btn').forEach((b) =>
      b.addEventListener('click', () => vote(b.dataset.id, b))
    );
  }

  async function vote(tweetId, btn) {
    btn.disabled = true;
    try {
      const r = await fetch('/api/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tweetId, voter: voterId }),
      });
      if (!r.ok) throw new Error('vote failed');
      toast(t('toast.voteOk'));
      state.top = await getJSON(`/api/top-content?voter=${encodeURIComponent(voterId)}`);
      state.summary = await getJSON('/api/summary');
      renderVotes();
      renderSummary();
    } catch {
      toast(t('toast.voteFail'));
      btn.disabled = false;
    }
  }

  // ── feed ─────────────────────────────────────────────────────────────
  function renderFeed() {
    const grid = $('#feedGrid');
    const entries = state.feed?.entries ?? [];
    if (!entries.length) {
      grid.innerHTML = `<p class="board-empty">${esc(t('feed.empty'))}</p>`;
      return;
    }
    grid.innerHTML = entries
      .map(
        (tw) => `
      <a class="feed-item" href="${tweetUrl(tw)}" ${tw.is_demo ? '' : 'target="_blank" rel="noopener"'}>
        <div class="fi-top">
          <span class="fi-who">
            <span class="fi-name">${esc(tw.author_name)}</span>
            <span class="fi-handle">@${esc(tw.author_handle)}</span>
          </span>
          <span class="fi-time num">${shortTime(tw.created_at)}</span>
        </div>
        <p class="fi-text">${esc(tw.text)}</p>
        <span class="fi-score num">♡ ${fmt(tw.likes)} · ↺ ${fmt(tw.reposts)} · SCORE ${fmt(tw.score)}</span>
      </a>`
      )
      .join('');
  }

  // ── hall of fame ─────────────────────────────────────────────────────
  function renderFame() {
    const wrap = $('#fameRows');
    const weeks = state.fame?.weeks ?? [];
    if (!weeks.length) {
      wrap.innerHTML = `<p class="fame-empty">${esc(t('fame.empty'))}</p>`;
      return;
    }
    wrap.innerHTML = weeks
      .map((w) => {
        const voices = w.entries.filter((e) => e.category === 'top_voice');
        const pick = w.entries.find((e) => e.category === 'community_pick');
        return `
      <div class="fame-week">
        <div class="fame-week-head">
          <span class="num">${esc(w.week_id)}</span>
          <span>${esc(t('fame.topVoices'))} · ${esc(t('fame.communityPick'))}</span>
        </div>
        <div class="fame-body">
          <div class="fame-podium">
            ${voices
              .map(
                (v) => `
              <div class="fame-entry">
                <span class="fame-rank">${String(v.rank).padStart(2, '0')}</span>
                ${avatar(v.author_avatar, v.author_name, 'fame-av')}
                <span><span class="fame-nm">${esc(v.author_name)}</span><br>
                <span class="fame-hd">@${esc(v.author_handle)}</span></span>
                <span class="fame-pt num">${fmt(v.points)}</span>
              </div>`
              )
              .join('')}
          </div>
          <div class="fame-pick">
            <span class="fame-pick-tag">${esc(t('fame.communityPick'))}</span>
            ${
              pick
                ? `<p class="fame-pick-text">${esc(pick.tweet_text || '')}</p>
                   <span class="fame-pick-meta num">@${esc(pick.author_handle)} · ${fmt(pick.votes)} ${esc(t('fame.votesWord'))}</span>`
                : `<p class="fame-pick-text">—</p>`
            }
          </div>
        </div>
      </div>`;
      })
      .join('');
  }

  // ── boot ─────────────────────────────────────────────────────────────
  window.addEventListener('langchange', renderAll);
  document.addEventListener('DOMContentLoaded', () => {
    loadAll();
    setInterval(tickCountdown, 1000);
    setInterval(loadAll, 5 * 60e3); // soft refresh every 5 min
  });
})();
