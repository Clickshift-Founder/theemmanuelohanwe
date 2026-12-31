// Kora control room (kora.theemmanuelohanwe.com). Vanilla JS, no build. Every value from the API is escaped before it is shown.
(() => {
  const app = document.getElementById('app'), toastEl = document.getElementById('toast');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PLATFORMS = ['linkedin', 'x', 'facebook', 'instagram', 'tiktok', 'youtube'];
  const PNAME = { linkedin: 'LinkedIn', x: 'X', facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube' };
  // Koko (2026-12-31): the same page at koko.kobocent.com is Kobocent's agent: its own series, name, mark and colours.
  const KOKO = location.hostname.startsWith('koko.');
  const SNAME = KOKO ? { explainers: 'Money in 60 seconds', industry: 'Where money is heading', news: 'Same-day takes', product: 'Kobocent in use', numbers: 'Kobocent in numbers', build_notes: 'Build notes', memes: 'Fintech Friday', stories: 'Real people', other: 'Other' } : { bitya: 'ClickThinking with Bitya', from2045: 'From 2045', build_notes: 'Build notes', money_truths: 'Money truths', nations: 'Letters to nations', global: 'Global councils', sunday: 'Sunday', better: 'Better every day', work: 'The future of work', other: 'Other' };
  if (KOKO) {
    // Every word the page writes says Kora; on Koko's address it says Koko, with the Kobocent mark (no separate copy of the UI).
    document.documentElement.classList.add('koko'); document.title = 'Koko · control room';
    const fix = (root) => {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) if (n.nodeValue.includes('Kora')) n.nodeValue = n.nodeValue.replace(/Kora/g, 'Koko');
      root.querySelectorAll?.('img[src="/images/eo-monogram.png"]').forEach((im) => { im.src = '/images/kobocent-mark.png'; });
      root.querySelectorAll?.('[placeholder*="Kora"],[aria-label*="Kora"]').forEach((el) => { for (const a of ['placeholder', 'aria-label']) { const v = el.getAttribute(a); if (v) el.setAttribute(a, v.replace(/Kora/g, 'Koko')); } });
    };
    new MutationObserver((ms) => ms.forEach((m) => { m.addedNodes.forEach((x) => (x.nodeType === 3 ? (x.nodeValue.includes('Kora') && (x.nodeValue = x.nodeValue.replace(/Kora/g, 'Koko'))) : x.nodeType === 1 && fix(x))); if (m.type === 'characterData' && m.target.nodeValue.includes('Kora')) m.target.nodeValue = m.target.nodeValue.replace(/Kora/g, 'Koko'); }))
      .observe(document.body, { childList: true, subtree: true, characterData: true });
    const ic = document.querySelector('link[rel="icon"]'); if (ic) ic.href = '/images/kobocent-mark.png';
  }
  const fmtT = (ms) => ms ? new Date(Number(ms)).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
  const ago = (ms) => { if (!ms) return 'never'; const s = (Date.now() - Number(ms)) / 1000; if (s < 90) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago'; return Math.round(s / 86400) + ' days ago'; };
  const num = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US'));
  let toastT; const toast = (msg, bad) => { toastEl.textContent = msg; toastEl.className = 'on' + (bad ? ' bad' : ''); clearTimeout(toastT); toastT = setTimeout(() => (toastEl.className = ''), 3200); };

  async function api(path, opts = {}) {
    const r = await fetch('/api/kora/' + path, { method: opts.method || 'GET', headers: { 'Content-Type': 'application/json', 'X-Kora': '1' }, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: 'same-origin' });
    let j = {}; try { j = await r.json(); } catch { /* empty */ }
    if (r.status === 401 && j.signedOut) { boot(); throw new Error('Signed out'); }
    if (!r.ok) { const e = new Error(j.error || 'Something went wrong'); e.data = j; throw e; }
    return j;
  }

  // ── sign-in / first setup
  async function boot() {
    let s; try { s = await api('state'); } catch (e) { app.innerHTML = `<div class="gate"><form><h1>Kora</h1><p class="err">${esc(e.message)}</p><p class="muted small">If this says the database is not set, add KORA_DATABASE_URL in Vercel and redeploy.</p></form></div>`; return; }
    if (s.authed) return shell();
    const setup = s.setup;
    app.innerHTML = `<div class="gate"><form novalidate>
      <div class="mark"><img src="/images/eo-monogram.png" alt=""><div><h1>Kora</h1><span class="muted small">Control room</span></div></div>
      ${setup ? (s.setupAllowed ? `<p class="muted small">First visit. Enter the setup code you saved in Vercel as KORA_SETUP_CODE, then choose a password of at least 12 characters.</p>
        <label>Setup code<input name="code" type="password" autocomplete="off" required></label>
        <label>New password<input name="password" type="password" autocomplete="new-password" minlength="12" required></label>` : `<p class="err">Not set up yet. Add KORA_SETUP_CODE in Vercel (any long phrase only you know), redeploy, then come back.</p>`)
      : `<label>Password<input name="password" type="password" autocomplete="current-password" required></label>
        <label class="codebox" ${s.totp ? '' : 'hidden'}>Code from your authenticator app<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>`}
      <p class="err" id="gerr"></p>
      ${setup && !s.setupAllowed ? '' : `<button class="btn fill" type="submit">${setup ? 'Set password and enter' : 'Sign in'}</button>`}
    </form></div>`;
    const f = app.querySelector('form');
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const d = Object.fromEntries(new FormData(f)); const err = f.querySelector('#gerr'); err.textContent = '';
      try { await api(setup ? 'setup' : 'login', { method: 'POST', body: d }); shell(); }
      catch (x) { err.textContent = x.message; if (x.data?.needCode) { const c = f.querySelector('.codebox'); c.hidden = false; c.querySelector('input').focus(); } }
    });
    f.querySelector('input')?.focus();
  }

  // ── shell
  // [key, label, on the phone's bottom bar?]. Phones: 4 main sections + More. Laptops: everything in the side menu.
  const TABS = [['today', 'Today', 1], ['queue', 'Approve', 1], ['calendar', 'Calendar', 1], ['replies', 'Replies', 1], ['published', 'Published'], ['results', 'Results'], ['learning', 'Learning'], ['ideas', 'Ideas'], ['controls', 'Controls'], ['accounts', 'Accounts'], ['logs', 'Logs'], ['security', 'Security']];
  const svg = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON = {
    today: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    queue: svg('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'),
    published: svg('<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>'),
    results: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
    ideas: svg('<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z"/>'),
    controls: svg('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'),
    accounts: svg('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'),
    logs: svg('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
    security: svg('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    calendar: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h2M14 14h2M8 18h2"/>'),
    replies: svg('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14.5h4"/>'),
    learning: svg('<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6"/>'),
    more: svg('<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>'),
  };
  const tabBtn = ([k, l, p]) => `<button type="button" data-tab="${k}" class="${p ? 'p' : 's'}"><span class="ic">${ICON[k]}</span><span class="lb">${l}</span>${k === 'queue' ? '<span class="count" hidden></span>' : ''}</button>`;
  let tab = (location.hash.slice(1) || 'today'); let drafts = 0;
  // Show / hide on every password field, wherever it is drawn.
  const eyes = (root) => root.querySelectorAll('input[type="password"]:not([data-eye])').forEach((inp) => {
    inp.dataset.eye = '1'; const wrap = document.createElement('span'); wrap.className = 'pwwrap'; inp.replaceWith(wrap); wrap.append(inp);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'eye'; b.setAttribute('aria-label', 'Show password'); b.textContent = 'Show';
    b.addEventListener('click', () => { const show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; b.textContent = show ? 'Hide' : 'Show'; b.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); inp.focus({ preventScroll: true }); });
    wrap.append(b);
  });
  new MutationObserver(() => eyes(document)).observe(document.getElementById('app'), { childList: true, subtree: true });

  // Back from TikTok's consent page: hand the one-time code to the worker (it swaps it for tokens with the secret).
  async function tiktokCallback() {
    if (location.pathname !== '/tiktok/callback') return;
    const p = new URLSearchParams(location.search); const want = sessionStorage.getItem('kora_tt_state');
    history.replaceState(null, '', '/'); sessionStorage.removeItem('kora_tt_state');
    if (p.get('error')) return toast('TikTok said: ' + (p.get('error_description') || p.get('error')), true);
    if (!p.get('code') || !want || p.get('state') !== want) return toast('That TikTok sign-in did not match. Press Connect TikTok again.', true);
    try { await api('command', { method: 'POST', body: { command: 'tiktok_connect', args: { code: p.get('code') } } }); toast('TikTok approved. Kora finishes connecting within a minute (see Recent commands).'); }
    catch (e) { toast(e.message, true); }
  }

  function shell() {
    tiktokCallback();
    app.innerHTML = `<header class="top"><div class="bar"><div class="brand"><img src="/images/eo-monogram.png" alt=""><b>Kora</b></div><h1 class="ptitle" id="ptitle"></h1><span class="pulse" id="pulse"><span class="dot"></span>Checking…</span></div></header>
      <nav class="tabs" aria-label="Sections"><div class="brand side-brand"><img src="/images/eo-monogram.png" alt=""><b>Kora</b></div>${TABS.map(tabBtn).join('')}
        <button type="button" class="more" id="more" aria-expanded="false" aria-controls="sheet"><span class="ic">${ICON.more}</span><span class="lb">More</span></button></nav>
      <div class="sheet" id="sheet" hidden><div class="sheet-in">${TABS.filter((x) => !x[2]).map(tabBtn).join('')}</div></div>
      <main id="view"></main>`;
    app.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => go(b.dataset.tab)));
    const more = app.querySelector('#more'), sheet = app.querySelector('#sheet');
    more.addEventListener('click', () => { const open = sheet.hidden; sheet.hidden = !open; more.setAttribute('aria-expanded', String(open)); });
    sheet.addEventListener('click', (e) => { if (e.target === sheet) { sheet.hidden = true; more.setAttribute('aria-expanded', 'false'); } });
    go(TABS.some(([k]) => k === tab) ? tab : 'today');
    api('overview').then((o) => { setPulse(o.heartbeat, o.settings.paused); setCount(o.counts.draft || 0); }).catch(() => {});
  }
  function go(t) {
    tab = t; history.replaceState(null, '', '#' + t);
    app.querySelectorAll('[data-tab]').forEach((b) => { if (b.dataset.tab === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    const secondary = !TABS.find((x) => x[0] === t)?.[2]; const more = app.querySelector('#more'); if (more) { more.classList.toggle('on', secondary); more.setAttribute('aria-expanded', 'false'); }
    const sheet = app.querySelector('#sheet'); if (sheet) sheet.hidden = true;
    const pt = document.getElementById('ptitle'); if (pt) pt.textContent = TABS.find((x) => x[0] === t)?.[1] || '';
    window.scrollTo(0, 0);
    const v = document.getElementById('view'); v.innerHTML = '<p class="empty">Loading…</p>';
    VIEWS[t](v).catch((e) => { if (e.message !== 'Signed out') v.innerHTML = `<div class="card"><p class="err">${esc(e.message)}</p></div>`; });
  }
  function setPulse(hb, paused) {
    const el = document.getElementById('pulse'); if (!el) return;
    const last = hb?.[0]?.at; const age = last ? Date.now() - Number(last) : Infinity;
    const [cls, txt] = paused ? ['warn', 'Paused'] : age < 5 * 60e3 ? ['ok', 'Kora is running'] : age < 60 * 60e3 ? ['warn', 'Last seen ' + ago(last)] : last ? ['bad', 'Offline since ' + ago(last)] : ['bad', 'Worker not connected'];
    el.innerHTML = `<span class="dot ${cls}"></span>${esc(txt)}`;
  }
  const setCount = (n) => { drafts = n; document.querySelectorAll('.tabs .count').forEach((c) => { c.hidden = !n; c.textContent = n; }); };

  // ── views
  const VIEWS = {};

  VIEWS.today = async (v) => {
    const o = await api('overview'); setPulse(o.heartbeat, o.settings.paused); setCount(o.counts.draft || 0);
    const hb = o.heartbeat[0];
    v.innerHTML = `
      ${!hb ? `<div class="card dark"><h2>Kora’s worker isn’t connected yet</h2><p class="muted">This control room is ready. The worker runs on the agents droplet and calls in here every minute. Until it does, you can still write drafts, approve them and keep ideas here. Set-up steps are in Security → Worker token.</p></div>` : ''}
      <div class="kpis">
        <div><b>${num(o.counts.draft || 0)}</b><span>waiting for your approval</span></div>
        <div><b>${num(o.counts.approved || 0)}</b><span>approved and scheduled</span></div>
        <div><b>${num(o.publishedThisWeek)}</b><span>published in 7 days</span></div>
        <div><b>${num(o.counts.failed || 0)}</b><span>failed, needs a look</span></div>
      </div>
      <div class="grid2">
        <div class="card"><div class="bigpause"><div><h2>${o.settings.paused ? 'Kora is paused' : 'Kora is on'}</h2><p class="muted small">${o.settings.paused ? 'Nothing is drafted or posted until you resume.' : 'Drafts arrive for approval; only approved posts go out.'}</p></div>
          <button class="btn ${o.settings.paused ? 'terra' : 'danger'}" id="pz">${o.settings.paused ? 'Resume' : 'Pause all'}</button></div></div>
        <div class="card"><h2>Do something now</h2><div class="row">
          <button class="btn ghost" data-cmd="draft_now">Draft now</button><button class="btn ghost" data-cmd="refresh_metrics">Refresh numbers</button>
          <button class="btn ghost" data-cmd="check_accounts">Check accounts</button><button class="btn ghost" data-cmd="telegram_test">Test Telegram</button><button class="btn ghost" data-cmd="send_drafts">Send drafts to Telegram</button><button class="btn ghost" data-cmd="check_comments">Check Facebook comments</button></div>
          <p class="muted small" style="margin:10px 0 0">The worker picks these up on its next check-in.</p></div>
      </div>
      <div class="card"><h2>Draft one now</h2><p class="small muted" style="margin-top:0">One post for one channel, outside the plan, ready in a few minutes (Telegram too). TikTok and YouTube are always a video with a voice-over script.</p>
        <div class="row"><select id="d1p" style="max-width:170px">${PLATFORMS.map((x) => `<option value="${x}" ${x === 'tiktok' ? 'selected' : ''}>${PNAME[x]}</option>`).join('')}</select>
          <select id="d1f" style="max-width:150px">${['video', 'image', 'carousel', 'text'].map((x) => `<option value="${x}">${x[0].toUpperCase() + x.slice(1)}</option>`).join('')}</select></div>
        <input id="d1n" placeholder="What about? (optional) e.g. why a stablecoin moves in seconds" style="margin-top:10px">
        <div class="row" style="margin-top:10px"><button class="btn terra" id="d1go">Draft it now</button></div></div>
      <div class="grid2">
        <div class="card"><h2>Coming up</h2>${o.next.length ? `<ul class="list">${o.next.map((p) => `<li class="li"><div class="row"><span class="pill">${esc(PNAME[p.platform] || p.platform)}</span><span class="pill">${esc(SNAME[p.series] || p.series)}</span><span class="small muted">${p.status === 'posting' ? 'posting now' : fmtT(p.scheduled_for)}</span></div><span class="small">${esc(p.body)}…</span></li>`).join('')}</ul>` : '<p class="muted">Nothing scheduled. Approve a draft and it gets the next free time.</p>'}</div>
        <div class="card"><h2>Needs attention</h2>${o.errors.length ? `<ul class="list">${o.errors.map((e) => `<li class="li"><span class="small muted">${fmtT(e.at)} · ${esc(e.scope)}</span><span class="small">${esc(e.message)}</span></li>`).join('')}</ul>` : '<p class="muted">No errors in the last 24 hours.</p>'}
          ${o.accounts.filter((a) => a.token_expires_at && Number(a.token_expires_at) - Date.now() < 10 * 86400e3).map((a) => `<p class="err">${esc(PNAME[a.platform])} access expires ${fmtT(a.token_expires_at)}. Renew it on the droplet.</p>`).join('')}</div>
      </div>
      <div class="card"><h2>Recent commands</h2>${o.commands.length ? `<ul class="list">${o.commands.map((c) => `<li class="li"><div class="row"><b class="small">${esc(c.command.replace(/_/g, ' '))}</b><span class="pill ${c.status === 'done' ? 'ok' : c.status === 'failed' ? 'bad' : ''}">${esc(c.status)}</span><span class="small muted">${ago(c.created_at)}</span></div>${c.result ? `<span class="small muted">${esc(c.result)}</span>` : ''}</li>`).join('')}</ul>` : '<p class="muted">None yet.</p>'}</div>`;
    v.querySelector('#pz').addEventListener('click', async () => { const s = o.settings; s.paused = !s.paused; await api('settings', { method: 'PUT', body: { settings: s } }); toast(s.paused ? 'Kora paused' : 'Kora resumed'); go('today'); });
    v.querySelectorAll('[data-cmd]').forEach((b) => b.addEventListener('click', async () => { b.disabled = true; try { await api('command', { method: 'POST', body: { command: b.dataset.cmd } }); toast('Queued for the worker'); } catch (e) { toast(e.message, true); } b.disabled = false; }));
    const d1p = v.querySelector('#d1p'), d1f = v.querySelector('#d1f');
    const lock = () => { const vid = ['tiktok', 'youtube'].includes(d1p.value); if (vid) d1f.value = 'video'; d1f.disabled = vid; if (d1p.value === 'x' && !['text', 'image'].includes(d1f.value)) d1f.value = 'image'; };
    d1p.addEventListener('change', lock); lock();
    v.querySelector('#d1go').addEventListener('click', async (e) => {
      e.currentTarget.disabled = true;
      try { await api('command', { method: 'POST', body: { command: 'draft_now', args: { platform: d1p.value, format: d1f.value, note: v.querySelector('#d1n').value.trim() || undefined } } }); toast(`Kora is drafting a ${PNAME[d1p.value]} ${d1f.value}. It lands in Approve and on Telegram in a few minutes.`); }
      catch (x) { toast(x.message, true); }
      e.currentTarget.disabled = false;
    });
  };

  function postCard(p, mode) {
    const media = (Array.isArray(p.media) ? p.media : []).filter((m) => m && (/^https:\/\//.test(m.url || '') || /^\/api\/kora\/media\?id=\d+$/.test(m.url || '')));
    const s = p.status;
    return `<article class="card post" data-id="${p.id}">
      <div class="meta"><span class="pill terra">${esc(PNAME[p.platform] || p.platform)}</span><span class="pill">${esc(SNAME[p.series] || p.series)}</span><span class="pill">${esc(p.format)}</span>
        <span class="small muted">#${p.id} · ${p.source === 'admin' ? 'written by you' : 'by Kora'} · ${ago(p.created_at)}</span></div>
      ${p.title ? `<h3>${esc(p.title)}</h3>` : ''}
      <div class="text" data-text>${esc(p.body)}</div>
      ${!media.length && ['draft', 'approved', 'failed'].includes(s) && p.platform !== 'x' ? `<div class="media empty" data-visual-slot><span>No picture or video yet. Tap <b>Add a visual</b> and Kora makes one for this post.</span></div>` : ''}
      ${media.length ? `<div class="media" data-visual-slot>${media.map((m) => (m.kind === 'video' || /\.(mp4|webm)(\?|$)/i.test(m.url)) ? `<video src="${esc(m.url)}" controls preload="none"></video>` : `<a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer"><img src="${esc(m.url)}" alt="${esc(m.alt || '')}" loading="lazy"></a>`).join('')}</div>` : ''}
      ${p.note ? `<p class="note">Kora’s note: ${esc(p.note)}</p>` : ''}
      ${p.error ? `<p class="error">${esc(p.error)}</p>` : ''}
      ${s === 'approved' ? `<p class="small muted">Goes out ${p.scheduled_for ? fmtT(p.scheduled_for) : 'at the next free time'}${p.platform !== 'linkedin' ? ' (if this platform is set to post on its own; otherwise post it by hand and mark it posted)' : ''}.</p>` : ''}
      ${s === 'published' ? `<p class="small">Published ${fmtT(p.published_at)}${p.external_url ? ` · <a href="${esc(p.external_url)}" target="_blank" rel="noopener noreferrer">open</a>` : ''}</p>
        <div class="nums">${['impressions', 'reactions', 'comments', 'shares', 'clicks', 'saves', 'video_views'].map((k) => `<label>${k.replace('_', ' ')}<input inputmode="numeric" name="${k}" value="${p[k] ?? ''}" placeholder="—"></label>`).join('')}</div>
        <div class="row"><button class="btn ghost" data-act="numbers">Save numbers</button><span class="small muted">${p.metrics_at ? 'Last numbers ' + ago(p.metrics_at) + (p.metrics_source === 'admin' ? ', typed in' : ', from the platform') : 'No numbers yet'}</span></div>
        <div class="row"><button class="btn ghost" data-act="comments">${p.comment_rows ? `Comments (${p.comment_rows})` : 'Reply to a comment on this post'}</button></div>
        <label class="small helped">What helped this post? (optional)<input data-helped maxlength="500" value="${esc(p.helped || '')}" placeholder="e.g. I tagged CBN Nigeria after posting"></label>
        <div class="row"><button class="btn ghost sm" data-act="helped">Save what helped</button><span class="small muted">So Kora learns the tactic, not only the topic.</span></div>` : ''}
      <div class="row">
        ${['draft', 'failed'].includes(s) ? `<button class="btn terra" data-act="approve">Approve</button>` : ''}
        ${['draft', 'approved', 'failed'].includes(s) ? `<button class="btn ghost" data-act="edit">Edit</button><button class="btn ghost" data-act="when">Pick a time</button><button class="btn ghost" data-act="post_now">Post now</button>` : ''}
        ${s === 'approved' ? `<button class="btn ghost" data-act="unapprove">Back to drafts</button>` : ''}
        ${['draft', 'approved', 'failed'].includes(s) ? `<button class="btn ghost" data-act="mark">I posted it by hand</button><button class="btn danger" data-act="skip">Skip</button>` : ''}
        ${['draft', 'approved'].includes(s) ? `<button class="btn ghost" data-act="copy">Copy text</button>` : ''}
        ${['draft', 'approved', 'failed'].includes(s) && p.platform !== 'x' ? `<button class="btn ghost" data-act="visual">${(p.media || []).length ? 'New visual' : 'Add a visual'}</button>` : ''}
      </div>
    </article>`;
  }
  function wirePosts(root, posts, reload) {
    root.querySelectorAll('.post').forEach((el) => {
      const p = posts.find((x) => String(x.id) === el.dataset.id);
      const patch = async (body, msg) => { try { await api('post', { method: 'PATCH', body: { id: p.id, ...body } }); toast(msg); reload(); } catch (e) { toast(e.message, true); } };
      el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', async () => {
        const a = b.dataset.act;
        if (a === 'approve') return patch({ action: 'approve' }, 'Approved. It gets the next free time.');
        if (a === 'post_now') { if (confirmInline(b, 'Tap again to post now')) return patch({ action: 'post_now' }, 'Approved to go out on the next check-in'); return; }
        if (a === 'skip') { if (confirmInline(b, 'Tap again to skip')) return patch({ action: 'skip' }, 'Skipped'); return; }
        if (a === 'visual') {
          b.disabled = true;
          let slot = el.querySelector('[data-visual-slot]');
          if (!slot) { slot = document.createElement('div'); slot.dataset.visualSlot = ''; el.querySelector('[data-text]').after(slot); }
          slot.className = 'media empty working';
          const say = (h) => { slot.innerHTML = '<span>' + h + '</span>'; };
          say('Kora is making the visual… this takes a minute or two. You can leave this page.');
          let id;
          try { id = (await api('command', { method: 'POST', body: { command: 'make_visual', args: { post_id: p.id } } })).id; }
          catch (e) { say('Couldn’t ask Kora: ' + esc(e.message)); slot.className = 'media empty bad'; b.disabled = false; return; }
          const started = Date.now();
          const tick = async () => {
            if (!document.body.contains(el)) return;   // page changed
            let c = null; try { c = (await api('command?id=' + id)).command; } catch { /* try again */ }
            const secs = Math.round((Date.now() - started) / 1000);
            if (c?.status === 'done') { toast('Visual ready'); reload(); return; }
            if (c?.status === 'failed') { slot.className = 'media empty bad'; say('Kora couldn’t make it: ' + esc(c.result || 'no reason given') + (/not built|unknown command/i.test(c.result || '') ? '<br>The worker on the server is an older version. Update it (see the README), then try again.' : '')); b.disabled = false; return; }
            if (c?.status === 'queued' && secs > 90) say('Still waiting for the worker to pick this up (' + secs + ' s). It checks in every minute; if this goes on, look at “Last check-in” on Today, the worker may be stopped.');
            else if (c?.status === 'taken') say('Kora is drawing it… (' + secs + ' s)');
            if (secs > 600) { slot.className = 'media empty bad'; say('No answer after 10 minutes. Check the worker logs on the server.'); b.disabled = false; return; }
            setTimeout(tick, 5000);
          };
          setTimeout(tick, 4000);
          return;
        }
        if (a === 'comments') { repState.post = { id: p.id, platform: p.platform, label: `#${p.id} · ${PNAME[p.platform] || p.platform} · ${fmtT(p.published_at)} · ${String(p.title || p.body || '').slice(0, 70)}` }; repState.view = 'all'; repState.channel = ''; repState.day = ''; return go('replies'); }
        if (a === 'unapprove') return patch({ action: 'unapprove' }, 'Back in drafts');
        if (a === 'copy') { try { await navigator.clipboard.writeText(p.body); toast('Copied'); } catch { toast('Copy blocked by the browser', true); } return; }
        if (a === 'numbers') { const d = {}; el.querySelectorAll('.nums input').forEach((i) => (d[i.name] = i.value)); try { await api('metrics', { method: 'POST', body: { post_id: p.id, ...d } }); toast('Numbers saved'); } catch (e) { toast(e.message, true); } return; }
        if (a === 'helped') return patch({ action: 'helped', text: el.querySelector('[data-helped]').value }, 'Saved. Kora will count it');
        if (a === 'when') {
          if (el.querySelector('.when')) return;
          const w = document.createElement('div'); w.className = 'row when';
          w.innerHTML = `<input type="datetime-local" style="max-width:260px"><button class="btn fill">Schedule</button>`;
          b.closest('.row').before(w);
          w.querySelector('button').addEventListener('click', () => { const t = new Date(w.querySelector('input').value).getTime(); if (!t) return toast('Pick a date and time', true); patch({ action: 'schedule', scheduled_for: t }, 'Scheduled for ' + fmtT(t)); });
          return;
        }
        if (a === 'mark') {
          if (el.querySelector('.markbox')) return;
          const w = document.createElement('div'); w.className = 'row markbox';
          w.innerHTML = `<input type="url" placeholder="Link to the post (optional)" style="max-width:340px"><button class="btn fill">Mark as posted</button>`;
          b.closest('.row').before(w);
          w.querySelector('button').addEventListener('click', () => patch({ action: 'mark_published', external_url: w.querySelector('input').value || null }, 'Marked as posted'));
          return;
        }
        if (a === 'edit') {
          const box = el.querySelector('[data-text]'); if (box.tagName === 'TEXTAREA') return;
          const ta = document.createElement('textarea'); ta.value = p.body; ta.setAttribute('data-text', ''); box.replaceWith(ta); ta.focus();
          const sel = document.createElement('div'); sel.className = 'row';
          sel.innerHTML = `<select style="max-width:180px">${PLATFORMS.map((x) => `<option value="${x}" ${x === p.platform ? 'selected' : ''}>${PNAME[x]}</option>`).join('')}</select>
            <select style="max-width:240px">${Object.keys(SNAME).map((x) => `<option value="${x}" ${x === p.series ? 'selected' : ''}>${SNAME[x]}</option>`).join('')}</select>
            <button class="btn fill">Save</button><span class="small muted" data-len></span>`;
          ta.after(sel);
          const len = sel.querySelector('[data-len]'); const upd = () => { const parts = ta.value.split(/\n\s*---\s*\n/).filter((x) => x.trim()); const isX = sel.querySelector('select').value === 'x';
            len.textContent = isX && parts.length > 1 ? `Thread of ${parts.length} posts, longest ${Math.max(...parts.map((x) => x.trim().length))} characters${parts.some((x) => x.trim().length > 280) ? ' (one is over 280)' : ''}` : ta.value.length + ' characters' + (isX && ta.value.length > 280 ? ' (over 280 for X)' : ''); }; ta.addEventListener('input', upd); upd();
          sel.querySelector('button').addEventListener('click', () => { const [pl, se] = sel.querySelectorAll('select'); patch({ action: 'edit', body: ta.value, platform: pl.value, series: se.value }, 'Saved'); });
        }
      }));
    });
  }
  const confirmInline = (b, msg) => { if (b.dataset.armed) return true; const old = b.textContent; b.dataset.armed = '1'; b.textContent = msg; setTimeout(() => { delete b.dataset.armed; b.textContent = old; }, 3000); return false; };

  const queueState = { filter: 'draft', platform: '', series: '', format: '', q: '' };
  const QF = ['platform', 'series', 'format', 'q'];
  VIEWS.queue = async (v) => {
    const F = [['draft', 'Waiting'], ['approved', 'Approved'], ['failed', 'Failed'], ['skipped', 'Skipped']];
    const load = async () => {
      const filtered = QF.some((f) => queueState[f]);
      const { posts, more } = await api('posts?status=' + queueState.filter + qsOf(queueState, QF));
      if (queueState.filter === 'draft' && !filtered) setCount(posts.length);
      v.innerHTML = `<div class="filters">${F.map(([k, l]) => `<button aria-pressed="${k === queueState.filter}" data-f="${k}">${l}</button>`).join('')}<button data-new>+ Write a post</button></div>
        ${filterBar(queueState, QF)}
        <div id="newbox"></div>
        <div id="qlist">${posts.length ? posts.map((p) => postCard(p)).join('') : `<p class="empty">${filtered ? 'Nothing matches these filters.' : queueState.filter === 'draft' ? 'Nothing waiting. Kora’s drafts land here for you to approve, edit or skip.' : 'Nothing here.'}</p>`}</div>
        ${more ? '<button class="btn ghost" id="qmore">Load more</button>' : ''}`;
      v.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { queueState.filter = b.dataset.f; load(); }));
      v.querySelector('[data-new]').addEventListener('click', () => newPost(v.querySelector('#newbox'), load));
      wireFilters(v, queueState, QF, load);
      wirePosts(v, posts, load);
      let offset = posts.length;
      v.querySelector('#qmore')?.addEventListener('click', async (e) => {
        e.target.disabled = true; const r = await api(`posts?status=${queueState.filter}&offset=${offset}` + qsOf(queueState, QF)); offset += r.posts.length;
        const box = document.createElement('div'); box.innerHTML = r.posts.map((p) => postCard(p)).join(''); wirePosts(box, r.posts, load); v.querySelector('#qlist').append(...box.children);
        if (!r.more) e.target.remove(); else e.target.disabled = false;
      });
    };
    await load();
  };
  function newPost(box, reload) {
    if (box.innerHTML) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="card"><h2>Write a post</h2><div class="row" style="margin-bottom:10px"><select name="platform" style="max-width:180px">${PLATFORMS.map((x) => `<option value="${x}">${PNAME[x]}</option>`).join('')}</select>
      <select name="series" style="max-width:240px">${Object.keys(SNAME).map((x) => `<option value="${x}">${SNAME[x]}</option>`).join('')}</select></div>
      <textarea name="body" placeholder="Write it in your voice. It waits here until you approve it."></textarea><div class="row" style="margin-top:10px"><button class="btn fill">Save as draft</button></div></div>`;
    box.querySelector('button').addEventListener('click', async () => {
      const g = (n) => box.querySelector(`[name=${n}]`).value;
      try { await api('posts', { method: 'POST', body: { platform: g('platform'), series: g('series'), body: g('body') } }); toast('Draft saved'); queueState.filter = 'draft'; reload(); } catch (e) { toast(e.message, true); }
    });
  }

  // Filters shared by the pages that grow (2026-12-18): channel, series, format, month or day, words. Values live in a state object.
  const monthsBack = (n) => { const out = []; const d = new Date(Date.now() + 3600e3); for (let i = 0; i < n; i++) { out.push(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1)).toISOString().slice(0, 7)); } return out; };
  function filterBar(st, fields) {
    const sel = (k, label, list, names) => `<label class="fl"><span>${label}</span><select data-flt="${k}"><option value="">All</option>${list.map((x) => `<option value="${x}" ${st[k] === x ? 'selected' : ''}>${esc(names[x] || x)}</option>`).join('')}</select></label>`;
    const parts = fields.map((f) => f === 'platform' ? sel('platform', 'Channel', PLATFORMS, PNAME) : f === 'channel' ? sel('channel', 'Channel', CHANNELS, CNAME)
      : f === 'series' ? sel('series', 'Series', Object.keys(SNAME), SNAME) : f === 'format' ? sel('format', 'Format', FORMATS, FNAME)
      : f === 'month' ? sel('month', 'Month', monthsBack(12), Object.fromEntries(monthsBack(12).map((m) => [m, monthName(m)])))
      : f === 'day' ? `<label class="fl"><span>Day it went out</span><input type="date" data-flt="day" value="${esc(st.day || '')}"></label>`
      : f === 'q' ? `<label class="fl grow"><span>Words</span><input type="search" data-flt="q" value="${esc(st.q || '')}" placeholder="Search the text"></label>` : '').join('');
    const on = fields.some((f) => st[f]);
    return `<div class="card fbar"><div class="flts">${parts}</div>${on ? '<button type="button" class="btn ghost sm" data-fclear>Clear filters</button>' : ''}</div>`;
  }
  function wireFilters(root, st, fields, reload) {
    let t;
    root.querySelectorAll('[data-flt]').forEach((el) => el.addEventListener(el.type === 'search' ? 'input' : 'change', () => {
      const k = el.dataset.flt; st[k] = el.value; if (k === 'day' && el.value) st.month = ''; if (k === 'month' && el.value) st.day = '';
      clearTimeout(t); t = setTimeout(() => reload().then(() => { if (el.type === 'search') { const i = root.querySelector('[data-flt="q"]'); i?.focus(); i?.setSelectionRange(i.value.length, i.value.length); } }), el.type === 'search' ? 400 : 0);
    }));
    root.querySelector('[data-fclear]')?.addEventListener('click', () => { fields.forEach((f) => (st[f] = '')); reload(); });
  }
  const qsOf = (st, fields) => fields.filter((f) => st[f]).map((f) => `&${f}=${encodeURIComponent(st[f])}`).join('');

  // Published (2026-12-18): what went out, by series, channel and format at the top; filters; "Load more".
  const pubState = { platform: '', series: '', format: '', month: '', day: '', q: '', nonumbers: false };
  const PUBF = ['platform', 'series', 'format', 'month', 'day', 'q'];
  VIEWS.published = async (v) => {
    let offset = 0;
    const load = async () => {
      const [s, { posts, more }] = await Promise.all([api('published-stats'), api('posts?status=published&limit=30' + qsOf(pubState, PUBF) + (pubState.nonumbers ? '&nonumbers=1' : ''))]);
      offset = posts.length; let all = posts;
      const rate = (g) => (g.impressions ? ((g.engagements / g.impressions) * 100).toFixed(1) + '%' : '—');
      const bars = (list, names, k) => { const max = Math.max(1, ...list.map((g) => g.posts)); return list.length ? list.map((g) => `<button type="button" class="hbar ${pubState[k] === g.key ? 'on' : ''}" data-pick="${k}:${esc(g.key)}"><span class="hl">${esc(names[g.key] || g.key)}</span><span class="ht"><i style="width:${Math.max(4, (g.posts / max) * 100)}%"></i></span><b>${g.posts}</b><span class="small muted">${g.with_numbers ? rate(g) : 'no numbers'}</span></button>`).join('') : '<p class="small muted">Nothing yet.</p>'; };
      v.innerHTML = `<div class="kpis"><div><b>${num(s.total)}</b><span>published in all</span></div><div><b>${num(s.this_month)}</b><span>this month</span></div><div><b>${num(s.last_7d)}</b><span>in the last 7 days</span></div><div><b>${num(s.no_numbers)}</b><span>still without numbers</span></div></div>
        <div class="grid2">
          <div class="card"><h2>By series</h2><div class="hbars">${bars(s.by_series, SNAME, 'series')}</div><p class="small muted">Engagement rate beside each, from posts with numbers. Tap one to filter.</p></div>
          <div class="card"><h2>By channel</h2><div class="hbars">${bars(s.by_platform, PNAME, 'platform')}</div>
            <h2 style="margin-top:16px">By format</h2><div class="hbars">${bars(s.by_format, FNAME, 'format')}</div></div>
        </div>
        <div class="card"><div class="row between"><h2 style="margin:0">Month by month</h2><span class="small muted">${num(s.impressions)} views · ${num(s.engagements)} engagements on posts with numbers · ${num(s.comments)} comments handled (Kora answered ${num(s.kora_replies)}, you ${num(s.your_replies)})</span></div>
          <div class="months">${s.by_month.length ? s.by_month.map((m) => `<button type="button" class="mo ${pubState.month === m.month ? 'on' : ''}" data-pick="month:${m.month}"><b>${m.posts}</b><span>${esc(new Date(m.month + '-01T00:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', month: 'short', year: '2-digit' }))}</span></button>`).join('') : '<p class="small muted">Nothing yet.</p>'}</div></div>
        ${filterBar(pubState, PUBF)}
        <div class="row"><label class="switch small" style="margin:0">Only posts still without numbers<input type="checkbox" data-nonum ${pubState.nonumbers ? 'checked' : ''}></label></div>
        <div class="card"><p class="muted small" style="margin:0">LinkedIn doesn’t let apps read the numbers on personal posts. Type them in from LinkedIn’s analytics a day or two after posting (and again after a week); Kora learns what works from them.</p></div>
        <div id="plist">${posts.length ? posts.map((p) => postCard(p)).join('') : `<p class="empty">${PUBF.some((f) => pubState[f]) || pubState.nonumbers ? 'Nothing matches these filters.' : 'Nothing published yet.'}</p>`}</div>
        ${more ? '<button class="btn ghost" id="pmore">Load more</button>' : ''}`;
      wireFilters(v, pubState, PUBF, load);
      v.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => { const [k, val] = b.dataset.pick.split(':'); pubState[k] = pubState[k] === val ? '' : val; if (k === 'month') pubState.day = ''; load(); }));
      v.querySelector('[data-nonum]').addEventListener('change', (e) => { pubState.nonumbers = e.target.checked; load(); });
      wirePosts(v, all, load);
      v.querySelector('#pmore')?.addEventListener('click', async (e) => {
        e.target.disabled = true;
        const r = await api(`posts?status=published&limit=30&offset=${offset}` + qsOf(pubState, PUBF) + (pubState.nonumbers ? '&nonumbers=1' : ''));
        offset += r.posts.length; all = all.concat(r.posts);
        const box = document.createElement('div'); box.innerHTML = r.posts.map((p) => postCard(p)).join(''); wirePosts(box, r.posts, load); v.querySelector('#plist').append(...box.children);
        if (!r.more) e.target.remove(); else e.target.disabled = false;
      });
    };
    await load();
  };

  VIEWS.results = async (v, days = 30) => {
    const r = await api('results?days=' + days);
    const P = r.posts.map((p) => ({ ...p, impressions: Number(p.impressions), engagements: Number(p.engagements), clicks: Number(p.clicks) }));
    const withNums = P.filter((p) => p.has_numbers);
    const sum = (a, k) => a.reduce((t, x) => t + (x[k] || 0), 0);
    const imp = sum(withNums, 'impressions'), eng = sum(withNums, 'engagements');
    const rate = imp ? ((eng / imp) * 100).toFixed(1) + '%' : '—';
    const group = (k, names) => { const m = {}; for (const p of P) { const g = (m[p[k]] ||= { n: 0, withN: 0, imp: 0, eng: 0, clk: 0 }); g.n++; if (p.has_numbers) { g.withN++; g.imp += p.impressions; g.eng += p.engagements; g.clk += p.clicks; } }
      return Object.entries(m).sort((a, b) => b[1].eng - a[1].eng).map(([key, g]) => `<tr><td>${esc(names[key] || key)}</td><td class="n">${g.n}</td><td class="n">${g.withN ? num(Math.round(g.imp / g.withN)) : '—'}</td><td class="n">${g.withN ? num(Math.round(g.eng / g.withN)) : '—'}</td><td class="n">${g.imp ? ((g.eng / g.imp) * 100).toFixed(1) + '%' : '—'}</td></tr>`).join(''); };
    // videos with a voice against videos without one, on the same platform only (they have different audiences)
    const VN = { own: 'Your recording', clone: 'Your cloned voice', none: 'Captions and music' };
    const vids = P.filter((p) => p.voice_kind); const ENOUGH = 5;
    const voiceRows = PLATFORMS.flatMap((pl) => Object.keys(VN).map((k) => { const g = vids.filter((p) => p.platform === pl && p.voice_kind === k); if (!g.length) return ''; const w = g.filter((p) => p.has_numbers); const im = sum(w, 'impressions');
      return `<tr><td>${PNAME[pl]}</td><td>${VN[k]}</td><td class="n">${g.length}</td><td class="n">${w.length}</td><td class="n">${w.length ? num(Math.round(im / w.length)) : '—'}</td><td class="n">${im ? ((sum(w, 'engagements') / im) * 100).toFixed(1) + '%' : '—'}</td></tr>`; })).join('');
    const ready = PLATFORMS.filter((pl) => { const c = (f) => vids.filter((p) => p.platform === pl && p.has_numbers && f(p)).length; return c((p) => p.voice_kind !== 'none') >= ENOUGH && c((p) => p.voice_kind === 'none') >= ENOUGH; });
    // daily engagements (one series, one axis)
    const dayMs = 86400e3, start = Date.now() - days * dayMs; const bins = Array.from({ length: days }, (_, i) => ({ t: start + i * dayMs, v: 0, n: 0 }));
    for (const p of withNums) { const i = Math.floor((Number(p.published_at) - start) / dayMs); if (bins[i]) { bins[i].v += p.engagements; bins[i].n++; } }
    const max = Math.max(1, ...bins.map((b) => b.v)); const W = 600, H = 160, bw = W / days;
    const bars = bins.map((b, i) => { const h = b.v ? Math.max(3, (b.v / max) * (H - 20)) : 0; return `<g data-i="${i}"><rect x="${i * bw}" y="0" width="${bw}" height="${H}" fill="transparent"/>${h ? `<rect x="${i * bw + 1}" y="${H - h}" width="${Math.max(2, bw - 2)}" height="${h}" rx="3" fill="#C97B5C"/>` : ''}<title>${new Date(b.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: ${b.v} engagements from ${b.n} post(s)</title></g>`; }).join('');
    const fStart = Object.fromEntries(r.followersStart.map((f) => [f.platform, f.count]));
    v.innerHTML = `<div class="filters">${[7, 30, 90].map((d) => `<button aria-pressed="${d === days}" data-d="${d}">${d} days</button>`).join('')}</div>
      <div class="kpis"><div><b>${P.length}</b><span>posts published</span></div><div><b>${num(imp)}</b><span>impressions (posts with numbers)</span></div><div><b>${num(eng)}</b><span>reactions, comments, shares, saves</span></div><div><b>${rate}</b><span>engagement rate</span></div></div>
      ${P.length && withNums.length < P.length ? `<p class="muted small" style="margin:0">${P.length - withNums.length} published post(s) have no numbers yet. Add them under Published.</p>` : ''}
      <div class="card chart"><h2>Engagements per day</h2><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Engagements per day over ${days} days"><line x1="0" y1="${H - 0.5}" x2="${W}" y2="${H - 0.5}" stroke="#E3D6C6"/>${bars}</svg><p class="tip" id="tip">${withNums.length ? 'Tap a day for its numbers.' : 'No numbers yet. Add them under Published once posts are live.'}</p></div>
      <div class="grid2">
        <div class="card"><h2>By series</h2><div class="tablewrap"><table><thead><tr><th>Series</th><th class="n">Posts</th><th class="n">Avg views</th><th class="n">Avg eng.</th><th class="n">Rate</th></tr></thead><tbody>${group('series', SNAME) || '<tr><td colspan="5" class="muted">No posts yet</td></tr>'}</tbody></table></div></div>
        <div class="card"><h2>By platform</h2><div class="tablewrap"><table><thead><tr><th>Platform</th><th class="n">Posts</th><th class="n">Avg views</th><th class="n">Avg eng.</th><th class="n">Rate</th></tr></thead><tbody>${group('platform', PNAME) || '<tr><td colspan="5" class="muted">No posts yet</td></tr>'}</tbody></table></div></div>
      </div>
      ${vids.length ? `<div class="card"><h2>Videos: voice or no voice</h2><p class="small muted" style="margin-top:0">${ready.length ? 'Enough videos to compare on ' + ready.map((x) => PNAME[x]).join(', ') + '. It still shows what happened, not why.' : 'Too early to judge: it takes ' + ENOUGH + ' videos with numbers of each kind on the same platform.'} TikTok and YouTube numbers are typed in under Published.</p>
        <div class="tablewrap"><table><thead><tr><th>Platform</th><th>Sound</th><th class="n">Videos</th><th class="n">With numbers</th><th class="n">Avg views</th><th class="n">Rate</th></tr></thead><tbody>${voiceRows}</tbody></table></div></div>` : ''}
      <div class="card"><h2>Followers</h2><div class="tablewrap"><table><thead><tr><th>Platform</th><th class="n">Now</th><th class="n">Change in ${days} days</th><th class="n">Updated</th></tr></thead><tbody>
        ${PLATFORMS.map((pl) => { const f = r.followers.find((x) => x.platform === pl); return `<tr><td>${PNAME[pl]}</td><td class="n">${f ? num(f.count) : '—'}</td><td class="n">${f && fStart[pl] != null ? (f.count - fStart[pl] >= 0 ? '+' : '') + num(f.count - fStart[pl]) : '—'}</td><td class="n">${f ? ago(f.at) : '—'}</td></tr>`; }).join('')}</tbody></table></div>
        <div class="row" style="margin-top:12px"><select id="fp" style="max-width:170px">${PLATFORMS.map((x) => `<option value="${x}">${PNAME[x]}</option>`).join('')}</select><input id="fc" inputmode="numeric" placeholder="Follower count" style="max-width:180px"><button class="btn ghost" id="fs">Save</button></div></div>`;
    v.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => VIEWS.results(v, +b.dataset.d)));
    v.querySelectorAll('svg g[data-i]').forEach((g) => g.addEventListener('click', () => (v.querySelector('#tip').textContent = g.querySelector('title').textContent)));
    v.querySelector('#fs').addEventListener('click', async () => { try { await api('followers', { method: 'POST', body: { platform: v.querySelector('#fp').value, count: v.querySelector('#fc').value } }); toast('Saved'); VIEWS.results(v, days); } catch (e) { toast(e.message, true); } });
  };

  const ideaState = { show: 'new', series: '', q: '' };
  VIEWS.ideas = async (v) => {
    const { ideas: allIdeas } = await api('ideas');
    const words = ideaState.q.trim().toLowerCase();
    const ideas = allIdeas.filter((i) => (ideaState.show === 'all' || (ideaState.show === 'used') === !!i.used_at) && (!ideaState.series || i.series === ideaState.series) && (!words || String(i.text).toLowerCase().includes(words)));
    const n = (k) => allIdeas.filter((i) => k === 'all' || (k === 'used') === !!i.used_at).length;
    v.innerHTML = `<div class="card"><h2>Give Kora something to say</h2><p class="muted small">A story, an opinion, a number, something Bitya asked. Kora turns these into drafts and marks them used.</p>
      <textarea id="it" placeholder="e.g. Today a customer asked why her transfer was instant. The answer is a lesson for every central bank…" style="min-height:120px"></textarea>
      <div class="row" style="margin-top:10px"><select id="is" style="max-width:240px"><option value="">Any series</option>${Object.keys(SNAME).map((x) => `<option value="${x}">${SNAME[x]}</option>`).join('')}</select><button class="btn fill" id="ia">Add idea</button></div></div>
      <div class="card"><h2>Your build moments</h2><p class="muted small">What was hardest, and what you’re proudest of. Say what happened, how it felt and what changed. Kora writes each one as a Build notes post in your voice, and you approve it first.</p>
        ${[['hard', 'My hardest build moment', 'e.g. Deposits stopped for days with no error at all. The cause was a domain that had expired…'], ['proud', 'My proudest build moment', 'e.g. If someone’s phone is stolen, one tap now stops all money leaving…']].map(([k, l, ph]) => `<label>${l}<textarea data-moment="${k}" maxlength="1500" placeholder="${ph}" style="min-height:96px"></textarea></label><div class="row" style="margin:8px 0 14px"><button class="btn fill" data-moment-save="${k}" data-label="${l}">Give it to Kora</button></div>`).join('')}</div>
      <div class="filters">${[['new', 'Not used yet'], ['used', 'Used'], ['all', 'All']].map(([k, l]) => `<button aria-pressed="${k === ideaState.show}" data-show="${k}">${l} (${n(k)})</button>`).join('')}</div>
      ${allIdeas.length > 5 ? filterBar(ideaState, ['series', 'q']) : ''}
      ${ideas.length ? `<div class="card"><ul class="list">${ideas.map((i) =>`<li class="li"><div class="row"><span class="pill ${i.used_at ? 'ok' : ''}">${i.used_at ? 'used' : 'new'}</span>${i.series ? `<span class="pill">${esc(SNAME[i.series] || i.series)}</span>` : ''}<span class="small muted">${ago(i.created_at)}</span></div><span style="white-space:pre-wrap">${esc(i.text)}</span>${i.used_at ? '' : `<div><button class="btn danger" data-del="${i.id}" >Delete</button></div>`}</li>`).join('')}</ul></div>` : `<p class="empty">${allIdeas.length ? 'Nothing matches.' : 'No ideas yet.'}</p>`}`;
    v.querySelectorAll('[data-show]').forEach((b) => b.addEventListener('click', () => { ideaState.show = b.dataset.show; VIEWS.ideas(v); }));
    wireFilters(v, ideaState, ['series', 'q'], () => VIEWS.ideas(v));
    v.querySelectorAll('[data-moment-save]').forEach((b) => b.addEventListener('click', async () => {
      const box = v.querySelector(`[data-moment="${b.dataset.momentSave}"]`); const text = box.value.trim(); if (text.length < 20) { toast('Write a little more first.', true); return; }
      b.disabled = true;
      try { await api('ideas', { method: 'POST', body: { text: `${b.dataset.label}: ${text}`, series: 'build_notes' } }); toast('Kora has it'); box.value = ''; const other = [...v.querySelectorAll('[data-moment]')].find((x) => x.value.trim()); if (other) b.disabled = false; else VIEWS.ideas(v); }
      catch (e) { toast(e.message, true); b.disabled = false; }
    }));
    v.querySelector('#ia').addEventListener('click', async () => { try { await api('ideas', { method: 'POST', body: { text: v.querySelector('#it').value, series: v.querySelector('#is').value || null } }); toast('Idea saved'); VIEWS.ideas(v); } catch (e) { toast(e.message, true); } });
    v.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => { if (!confirmInline(b, 'Tap again')) return; await api('idea?id=' + b.dataset.del, { method: 'DELETE' }); VIEWS.ideas(v); }));
  };

  VIEWS.controls = async (v) => {
    const { settings: s } = await api('settings');
    v.innerHTML = `<form id="cf" class="grid2" style="align-items:start">
      <div class="card"><h2>Kora</h2>
        <label class="switch">Paused (nothing drafted or posted)<input type="checkbox" name="paused" ${s.paused ? 'checked' : ''}></label>
        <label class="switch">Send drafts to Telegram too<input type="checkbox" name="telegram_approvals" ${s.telegram_approvals ? 'checked' : ''}></label>
        <label class="switch">Approval before every post<input type="checkbox" checked disabled></label>
        <p class="muted small">Approval is always on. Kora never posts anything you haven’t approved.</p>
        <label class="switch">Kora answers Facebook comments by herself<input type="checkbox" name="auto_reply_fb" ${s.auto_reply?.facebook !== false ? 'checked' : ''}></label>
        <p class="muted small">Thanks, praise and simple questions: she replies as you and tells you on Telegram. Anything that needs you (someone asking for you, offers, complaints, money, criticism, anything sensitive) waits in Replies → Needs you. Spam gets no reply. At most 30 a day, and never more than two in one back-and-forth.</p>
        <label>Drafts per day<input name="drafts_per_day" inputmode="numeric" value="${s.drafts_per_day}"></label>
        <div class="row" style="margin-top:10px"><label style="flex:1">Quiet from<input type="time" name="qfrom" value="${esc(s.quiet_hours.from)}"></label><label style="flex:1">Until<input type="time" name="qto" value="${esc(s.quiet_hours.to)}"></label></div>
        <p class="muted small">No Telegram pings in quiet hours. Times are Abuja time.</p>
        <h2 style="margin-top:18px">Series</h2>
        <p class="muted small" style="margin:0 0 6px">On or off, and how many a week.</p>${Object.entries(s.series).map(([k, x]) => `<div class="serie"><span>${esc(SNAME[k] || k)}</span><input name="s_${k}_pw" inputmode="numeric" aria-label="${esc(SNAME[k] || k)} per week" value="${x.per_week}"><label class="switch" aria-label="${esc(SNAME[k] || k)} on"><input type="checkbox" name="s_${k}_on" ${x.enabled ? 'checked' : ''}></label></div>`).join('')}
      </div>
      <div class="card"><h2>Platforms</h2><p class="muted small">“Posts on its own” means an approved post goes out at its time without you touching it. Off: Kora prepares it and you post it by hand, then tap “I posted it by hand”.</p>
        ${PLATFORMS.map((p) => { const x = s.platforms[p]; return `<div class="plat"><label class="switch">${PNAME[p]}<input type="checkbox" name="p_${p}_on" ${x.enabled ? 'checked' : ''}></label>
          <label class="switch small">Posts on its own after approval<input type="checkbox" name="p_${p}_auto" ${x.auto_publish ? 'checked' : ''}></label>
          <div class="two"><label>Most per day<input name="p_${p}_cap" inputmode="numeric" value="${x.daily_cap}"></label><label>Times (Abuja)<input name="p_${p}_times" value="${esc(x.times.join(', '))}" placeholder="08:30, 18:00"></label></div></div>`; }).join('')}
      </div>
      <div style="grid-column:1/-1" class="row"><button class="btn fill" type="submit">Save controls</button></div>
    </form>`;
    v.querySelector('#cf').addEventListener('submit', async (e) => {
      e.preventDefault(); const f = e.target; const val = (n) => f.elements[n]?.value; const on = (n) => !!f.elements[n]?.checked;
      const next = { paused: on('paused'), telegram_approvals: on('telegram_approvals'), drafts_per_day: val('drafts_per_day'), quiet_hours: { from: val('qfrom'), to: val('qto') }, platforms: {}, series: {}, auto_reply: { facebook: on('auto_reply_fb') } };
      for (const p of PLATFORMS) next.platforms[p] = { enabled: on(`p_${p}_on`), auto_publish: on(`p_${p}_auto`), daily_cap: val(`p_${p}_cap`), times: val(`p_${p}_times`).split(/[,\s]+/).filter(Boolean).map((t) => t.padStart(5, '0')) };
      for (const k of Object.keys(s.series)) next.series[k] = { enabled: on(`s_${k}_on`), per_week: val(`s_${k}_pw`) };
      try { await api('settings', { method: 'PUT', body: { settings: next } }); toast('Controls saved'); } catch (x) { toast(x.message, true); }
    });
  };

  VIEWS.accounts = async (v) => {
    const o = await api('overview'); setPulse(o.heartbeat, o.settings.paused);
    const ttKey = (o.heartbeat || []).map((h) => h.info && h.info.tiktok_client_key).find(Boolean);
    const HOW = { linkedin: 'Connected with linkedin-token.js on the droplet. Can post; LinkedIn does not share personal post numbers with apps, so type them in.',
      x: 'Needs an X developer app. Posting through the API is limited on the free plan; check the current plan before turning on.',
      facebook: 'Needs a Meta app with your Page. Can post to the Page and read its numbers.', instagram: 'Needs a professional account linked to the Facebook Page. Can post and read numbers.',
      tiktok: 'Connect here once (button below). Until TikTok approves the app, Kora can only post as “Only me”, so you make each video public in the TikTok app.', youtube: 'Needs a Google Cloud app with the YouTube Data API. Can upload and read numbers.' };
    v.innerHTML = `<div class="card"><h2>Worker</h2>${o.heartbeat.length ? o.heartbeat.map((h) => `<p><b>${esc(h.worker)}</b> · version ${esc(h.version || '—')} · last check-in ${ago(h.at)}</p>`).join('') : '<p class="muted">The worker has never checked in.</p>'}</div>
      ${PLATFORMS.map((p) => { const a = o.accounts.find((x) => x.platform === p); const exp = a?.token_expires_at ? Number(a.token_expires_at) : null; const soon = exp && exp - Date.now() < 10 * 86400e3;
        return `<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${PNAME[p]}</h2><span class="pill ${a?.connected ? 'ok' : 'bad'}">${a?.connected ? 'connected' : 'not connected'}</span></div>
          ${a ? `<p class="small">${a.handle ? esc(a.handle) + ' · ' : ''}${a.can_publish ? 'can post' : 'cannot post'} · ${a.can_read_metrics ? 'reads numbers' : 'numbers typed in'} · checked ${ago(a.last_checked)}</p>` : ''}
          ${exp ? `<p class="small ${soon ? 'err' : 'muted'}">Access ${exp < Date.now() ? 'expired' : 'expires'} ${fmtT(exp)}</p>` : ''}
          ${a?.last_error ? `<p class="err">${esc(a.last_error)}</p>` : ''}
          <p class="muted small" style="margin:0">${esc(HOW[p])}</p>${p === 'tiktok' && ttKey ? `<div class="row" style="margin-top:10px"><button class="btn ${a?.connected ? 'ghost' : 'terra'}" id="ttc">${a?.connected ? 'Reconnect TikTok' : 'Connect TikTok'}</button></div>` : ''}</div>`; }).join('')}`;
    const ttb = v.querySelector('#ttc');
    if (ttb) ttb.addEventListener('click', () => {
      // TikTok Login Kit (web): the client key is public; the secret stays on the droplet. state guards the round trip.
      const state = Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('');
      sessionStorage.setItem('kora_tt_state', state);
      location.href = 'https://www.tiktok.com/v2/auth/authorize/?' + new URLSearchParams({ client_key: ttKey, scope: 'user.info.basic,video.publish,video.upload', response_type: 'code', redirect_uri: 'https://kora.theemmanuelohanwe.com/tiktok/callback', state });
    });
  };

  const logState = { level: '', scope: '' };
  VIEWS.logs = async (v) => {
    const load = async (before) => {
      const qs = new URLSearchParams({ ...(logState.level && { level: logState.level }), ...(logState.scope && { scope: logState.scope }), ...(before && { before }) });
      const { logs } = await api('logs?' + qs);
      return logs;
    };
    const logs = await load();
    const row = (l) => `<div class="log"><time>${fmtT(l.at)}</time><div class="msg"><span class="pill ${l.level === 'error' ? 'bad' : l.level === 'warn' ? 'warn' : ''}">${esc(l.level)}</span> <b class="small">${esc(l.scope)}</b> ${esc(l.message)}</div>${l.data ? `<pre>${esc(JSON.stringify(l.data, null, 1)).slice(0, 2000)}</pre>` : ''}</div>`;
    v.innerHTML = `<div class="filters">${[['', 'All'], ['error', 'Errors'], ['warn', 'Warnings'], ['info', 'Info']].map(([k, l]) => `<button aria-pressed="${k === logState.level}" data-l="${k}">${l}</button>`).join('')}</div>
      <input id="ls" placeholder="Filter by area: publish, drafts, security…" value="${esc(logState.scope)}">
      <div class="card" id="lc">${logs.length ? logs.map(row).join('') : '<p class="empty">No logs yet.</p>'}</div>
      ${logs.length === 80 ? '<button class="btn ghost" id="more">Older</button>' : ''}`;
    v.querySelectorAll('[data-l]').forEach((b) => b.addEventListener('click', () => { logState.level = b.dataset.l; VIEWS.logs(v); }));
    let t; v.querySelector('#ls').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { logState.scope = e.target.value.trim(); VIEWS.logs(v).then(() => { const i = v.querySelector('#ls'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }); }, 400); });
    let last = logs.at(-1)?.id;
    v.querySelector('#more')?.addEventListener('click', async (e) => { const more = await load(last); v.querySelector('#lc').insertAdjacentHTML('beforeend', more.map(row).join('')); last = more.at(-1)?.id; if (more.length < 80) e.target.remove(); });
  };

  VIEWS.security = async (v) => {
    const s = await api('security');
    v.innerHTML = `<div class="grid2" style="align-items:start">
      <div class="card"><h2>Two-step sign-in</h2>${s.totp ? '<p><span class="pill ok">on</span> Signing in needs your password and a code from your authenticator app.</p>' : `<p class="muted small">Recommended: Kora can post as you. Use Google Authenticator, Microsoft Authenticator or 1Password.</p><button class="btn terra" id="tb">Turn on</button><div id="tbox"></div>`}</div>
      <div class="card"><h2>Worker token</h2><p class="muted small">The Kora worker on the droplet uses this to check in. Creating a new one stops the old one immediately.</p>
        <p>${s.workerToken ? '<span class="pill ok">set</span>' : '<span class="pill bad">not set</span>'}</p><button class="btn ghost" id="wt">${s.workerToken ? 'Replace token' : 'Create token'}</button><div id="wbox"></div></div>
      <div class="card"><h2>Password</h2><form id="pw" class="grid2" style="gap:10px"><label>Current<input name="current" type="password" autocomplete="current-password"></label><label>New (12+ characters)<input name="next" type="password" autocomplete="new-password"></label><div><button class="btn ghost" type="submit">Change password</button></div></form><p class="muted small">Changing it signs out every other device.</p></div>
      <div class="card"><h2>Sign out</h2><button class="btn danger" id="so">Sign out of this device</button></div></div>`;
    v.querySelector('#tb')?.addEventListener('click', async () => {
      const r = await api('totp/begin', { method: 'POST' });
      v.querySelector('#tbox').innerHTML = `<ol class="small"><li>On your phone, <a href="${esc(r.uri)}">tap here to add Kora to your authenticator</a>, or enter this key by hand:<br><code>${esc(r.secret.match(/.{1,4}/g).join(' '))}</code></li><li>Type the 6-digit code it shows:</li></ol><div class="row"><input id="tc" inputmode="numeric" maxlength="6" style="max-width:160px"><button class="btn fill" id="tk">Confirm</button></div>`;
      v.querySelector('#tk').addEventListener('click', async () => { try { await api('totp/confirm', { method: 'POST', body: { code: v.querySelector('#tc').value } }); toast('Two-step sign-in is on'); VIEWS.security(v); } catch (e) { toast(e.message, true); } });
    });
    v.querySelector('#wt').addEventListener('click', async (e) => {
      if (s.workerToken && !confirmInline(e.target, 'Tap again: the old one stops')) return;
      const r = await api('worker-token', { method: 'POST' });
      v.querySelector('#wbox').innerHTML = `<p class="small"><b>Shown once.</b> On the droplet, open Kora’s .env with <code>nano ~/kora/server/.env</code> and add this line, then restart Kora. Don’t paste it into a chat.</p><p class="mono" style="background:#fff;border:1px solid var(--line);border-radius:10px;padding:10px">KORA_WORKER_TOKEN=${esc(r.token)}</p><button class="btn ghost" id="wc">Copy line</button>`;
      v.querySelector('#wc').addEventListener('click', async () => { try { await navigator.clipboard.writeText('KORA_WORKER_TOKEN=' + r.token); toast('Copied'); } catch { toast('Copy blocked; select it by hand', true); } });
    });
    v.querySelector('#pw').addEventListener('submit', async (e) => { e.preventDefault(); try { await api('password', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); toast('Password changed'); e.target.reset(); } catch (x) { toast(x.message, true); } });
    v.querySelector('#so').addEventListener('click', async () => { await api('logout', { method: 'POST' }); boot(); });
  };

  // ── Calendar (2026-12-18): Kora's month plan with her thinking, and every channel's posts and planned posts, week or month.
  const FORMATS = ['text', 'image', 'carousel', 'video', 'thread'];
  const FNAME = { text: 'Text', image: 'Image', carousel: 'Carousel', video: 'Video', thread: 'Thread' };
  const dayAdd = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400e3).toISOString().slice(0, 10);
  const dow = (d) => new Date(d + 'T00:00:00Z').getUTCDay();
  const dayName = (d, long) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: long ? 'long' : 'short', day: 'numeric', month: 'short' });
  const monthName = (m) => new Date(m + '-01T00:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' });
  const lagosDayOf = (ms) => new Date(Number(ms) + 3600e3).toISOString().slice(0, 10);
  const lagosTime = (ms) => new Date(Number(ms) + 3600e3).toISOString().slice(11, 16);
  const atLagos = (day, time) => Date.parse(`${day}T${time || '09:00'}:00Z`) - 3600e3;
  const STATUS = { draft: ['Waiting for you', ''], approved: ['Approved', 'ok'], posting: ['Posting', 'ok'], published: ['Published', 'ok'], failed: ['Failed', 'bad'], planned: ['Planned', 'plan'] };
  const cal = { view: 'week', anchor: null, channel: 'all', open: null };
  const opts = (list, names, cur) => list.map((x) => `<option value="${x}" ${x === cur ? 'selected' : ''}>${esc(names[x] || x)}</option>`).join('');

  VIEWS.calendar = async (v) => {
    const load = async () => {
      const today = cal.today || new Date(Date.now() + 3600e3).toISOString().slice(0, 10);
      if (!cal.anchor) cal.anchor = today;
      let from, to;
      if (cal.view === 'week') { from = dayAdd(cal.anchor, -((dow(cal.anchor) + 6) % 7)); to = dayAdd(from, 6); }
      else { from = cal.anchor.slice(0, 7) + '-01'; const n = new Date(Date.UTC(+from.slice(0, 4), +from.slice(5, 7), 0)).getUTCDate(); to = from.slice(0, 8) + String(n).padStart(2, '0'); }
      const d = await api(`calendar?from=${from}&to=${to}`); cal.today = d.today;
      const month = (cal.view === 'month' ? from : cal.anchor).slice(0, 7);
      const plan = d.plans.find((p) => p.month === month);
      const keyDays = d.plans.flatMap((p) => (p.summary?.key_days || []));
      const show = (pl) => cal.channel === 'all' || pl === cal.channel;
      // one entry per post; a plan item that already became a post shows as the post
      const byDay = {};
      const add = (day, e) => (byDay[day] ||= []).push(e);
      for (const p of d.posts) if (show(p.platform)) add(lagosDayOf(p.published_at || p.scheduled_for), { kind: 'post', id: p.id, at: Number(p.published_at || p.scheduled_for), platform: p.platform, series: p.series, format: p.format, status: p.status, text: p.title || p.body, url: p.external_url });
      for (const i of d.items) if (show(i.platform) && (i.status === 'planned' || !i.post_id || !d.posts.some((p) => p.id === i.post_id))) add(i.day, { kind: 'item', id: i.id, at: atLagos(i.day, i.slot_time || (d.settings.platforms?.[i.platform]?.times || [])[0]), time: i.slot_time, platform: i.platform, series: i.series, format: i.format, status: i.status === 'planned' ? 'planned' : (i.post_status || i.status), text: i.topic, why: i.why, key: i.key_day, trending: i.trending, source: i.source, raw: i });
      Object.values(byDay).forEach((l) => l.sort((a, b) => a.at - b.at));
      const chips = ['all', ...PLATFORMS].map((k) => `<button aria-pressed="${k === cal.channel}" data-ch="${k}">${k === 'all' ? 'All channels' : PNAME[k]}</button>`).join('');
      const range = cal.view === 'week' ? `${dayName(from)} – ${dayName(to)}` : monthName(month);
      const entry = (e) => `<button class="ev ${e.kind} ${e.status}" data-ev="${e.kind}:${e.id}">
          <span class="ev-t">${e.kind === 'post' || e.time ? esc(lagosTime(e.at)) : '—'}</span>
          <span class="ev-b"><span class="row"><span class="pill terra">${esc(PNAME[e.platform] || e.platform)}</span><span class="pill">${esc(FNAME[e.format] || e.format)}</span><span class="pill st ${STATUS[e.status]?.[1] || ''}">${esc(STATUS[e.status]?.[0] || e.status)}</span>${e.key ? `<span class="pill key">${esc(e.key)}</span>` : ''}${e.trending ? '<span class="pill">Trending</span>' : ''}</span>
          <span class="small">${esc(String(e.text || '').slice(0, 160))}</span>${e.why ? `<span class="small muted">Why: ${esc(e.why)}</span>` : ''}</span></button>`;
      const dayBlock = (day) => { const l = byDay[day] || []; const keys = keyDays.filter((k) => k.date === day);
        return `<section class="cday ${day === d.today ? 'is-today' : ''} ${day < d.today ? 'past' : ''}" data-day="${day}">
          <header><h3>${esc(dayName(day, true))}${day === d.today ? ' · today' : ''}</h3>${keys.map((k) => `<span class="pill key">${esc(k.name)}</span>`).join('')}
          ${day >= d.today ? `<button class="btn ghost sm" data-add="${day}">+ Add</button>` : ''}</header>
          ${l.length ? l.map(entry).join('') : `<p class="small muted">${day < d.today ? 'Nothing went out.' : 'Nothing planned.'}</p>`}<div data-addbox></div></section>`; };
      let body;
      if (cal.view === 'week') body = Array.from({ length: 7 }, (_, k) => dayBlock(dayAdd(from, k))).join('');
      else {
        const lead = (dow(from) + 6) % 7; const n = Number(to.slice(8));
        const cells = Array.from({ length: lead }, () => '<div class="mc empty"></div>').concat(Array.from({ length: n }, (_, k) => {
          const day = dayAdd(from, k); const l = byDay[day] || []; const keys = keyDays.filter((x) => x.date === day);
          return `<button class="mc ${day === d.today ? 'is-today' : ''} ${day === cal.open ? 'on' : ''}" data-mday="${day}"><b>${k + 1}</b>${keys.length ? '<i class="kd" title="Key day"></i>' : ''}
            <span class="dots">${l.slice(0, 6).map((e) => `<span class="dot ${STATUS[e.status]?.[1] || ''}" title="${esc(PNAME[e.platform])}"></span>`).join('')}${l.length > 6 ? `<span class="small">+${l.length - 6}</span>` : ''}</span></button>`; }));
        body = `<div class="mgrid">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x) => `<span class="mh">${x}</span>`).join('')}${cells.join('')}</div>
          <p class="small muted">Dots: <span class="dot plan"></span> planned · <span class="dot"></span> waiting for you · <span class="dot ok"></span> approved or published · <span class="dot bad"></span> failed. Tap a day.</p>
          ${cal.open && cal.open.slice(0, 7) === month ? dayBlock(cal.open) : ''}`;
      }
      const job = (d.planJobs || []).find((j) => j.month === month);
      v.innerHTML = `${jobBanner(job, month, d.now)}${planCard(plan, month, d.today)}
        <div class="card calbar"><div class="row"><div class="seg"><button aria-pressed="${cal.view === 'week'}" data-v="week">Week</button><button aria-pressed="${cal.view === 'month'}" data-v="month">Month</button></div>
          <button class="btn ghost sm" data-nav="-1" aria-label="Earlier">‹</button><b class="range">${esc(range)}</b><button class="btn ghost sm" data-nav="1" aria-label="Later">›</button><button class="btn ghost sm" data-nav="0">Today</button></div>
          <div class="filters">${chips}</div></div>
        <div class="cal">${body}</div>`;
      v.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => { cal.view = b.dataset.v; load(); }));
      v.querySelectorAll('[data-ch]').forEach((b) => b.addEventListener('click', () => { cal.channel = b.dataset.ch; load(); }));
      v.querySelectorAll('[data-nav]').forEach((b) => b.addEventListener('click', () => { const n = Number(b.dataset.nav);
        if (!n) cal.anchor = d.today; else if (cal.view === 'week') cal.anchor = dayAdd(from, 7 * n); else { const [y, m] = from.split('-').map(Number); cal.anchor = new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10); }
        cal.open = null; load(); }));
      v.querySelectorAll('[data-mday]').forEach((b) => b.addEventListener('click', () => { cal.open = b.dataset.mday; load(); }));
      v.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => itemForm(b.closest('.cday').querySelector('[data-addbox]'), { day: b.dataset.add, platform: cal.channel === 'all' ? 'linkedin' : cal.channel, series: 'other', format: 'text', topic: '' }, d, load)));
      v.querySelectorAll('[data-ev]').forEach((b) => b.addEventListener('click', () => {
        const [kind, id] = b.dataset.ev.split(':'); const open = b.nextElementSibling?.classList.contains('evedit');
        v.querySelectorAll('.evedit').forEach((x) => x.remove()); if (open) return;
        const box = document.createElement('div'); box.className = 'evedit card'; b.after(box);
        if (kind === 'item') { const it = d.items.find((x) => String(x.id) === id); if (it.status === 'planned') itemForm(box, it, d, load); else box.innerHTML = `<p class="small">Kora already drafted this one. Change it in Approve.</p><button class="btn ghost sm" data-go="queue">Open Approve</button>`; }
        else { const p = d.posts.find((x) => String(x.id) === id); postMove(box, p, load); }
        box.querySelector('[data-go]')?.addEventListener('click', () => go('queue'));
      }));
      wirePlan(v, plan, month, load);
      watchPlan(v, job, month, load);
    };
    await load();
  };

  // "Is Kora planning?" The newest plan request for this month, shown above the plan and kept up to date while she works.
  const jobBusy = (j) => !!j && (j.status === 'queued' || j.status === 'taken');
  const jobStuck = (j, t) => jobBusy(j) && t - Number(j.taken_at || j.created_at) > (j.status === 'taken' ? 45 : 10) * 60e3;
  function jobText(j, month, t) {
    const name = esc(monthName(month)); const mins = Math.max(0, Math.floor((t - Number(j.taken_at || j.created_at)) / 60e3)); const since = mins < 1 ? 'just now' : mins + ' min ago';
    if (jobStuck(j, t)) return ['bad', `Kora hasn’t finished planning ${name}`, j.status === 'taken' ? `She started ${since}, which is too long. The worker probably restarted halfway. Tap “Plan again with my notes” once more.` : `She hasn’t picked this up (asked ${since}). Check “Last check-in” on Today: the worker may be stopped.`];
    if (j.status === 'queued') return ['busy', `Sent to Kora: plan ${name}`, 'She checks for new requests every minute, then starts.'];
    if (j.status === 'taken') return ['busy', `Kora is planning ${name} now`, `Started ${since}. She reads your notes, the numbers and the news, so it takes several minutes. You can leave this page: Telegram tells you when it’s ready. The plan below is still the old one.`];
    if (j.status === 'failed') return ['bad', `Kora couldn’t plan ${name}`, esc(j.result || 'No reason was given.') + ' The plan below has not changed. You can try again.'];
    return ['ok', `New plan for ${name} is ready`, `Finished ${ago(j.done_at)}. ${esc(j.result || '')}`];
  }
  const jobInner = (j, month, t) => { const [k, h, p] = jobText(j, month, t); return `<div class="job ${k}" role="status">${k === 'busy' ? '<i aria-hidden="true"></i>' : ''}<div><b>${h}</b><p>${p}</p></div></div>`; };
  const jobBanner = (j, month, t) => (j ? `<div data-job>${jobInner(j, month, Number(t) || Date.now())}</div>` : '');
  function watchPlan(v, job, month, reload) {
    const box = v.querySelector('[data-job]'); if (!box || !jobBusy(job)) return;
    v.querySelectorAll('[data-plan="replan"]').forEach((b) => { b.disabled = !jobStuck(job, Date.now()); if (b.disabled) b.textContent = 'Kora is planning…'; });
    const tick = async () => {
      if (!document.body.contains(box)) return; // another page or month is open
      let c = null; try { c = (await api('command?id=' + job.id)).command; } catch { /* try again */ }
      if (!document.body.contains(box)) return;
      if (c && !jobBusy(c)) { toast(c.status === 'done' ? 'Kora’s new plan is ready' : 'Kora couldn’t finish the plan', c.status !== 'done'); return reload(); }
      if (c) { const t = Date.now(); box.innerHTML = jobInner(c, month, t); if (jobStuck(c, t)) v.querySelectorAll('[data-plan="replan"]').forEach((b) => { b.disabled = false; b.textContent = 'Plan again with my notes'; }); }
      setTimeout(tick, 10000);
    };
    setTimeout(tick, 10000);
  }
  function planCard(plan, month, today) {
    if (!plan) return `<div class="card plan"><h2>${esc(monthName(month))}</h2><p class="muted">${month >= today.slice(0, 7) ? 'Kora has not planned this month yet. She plans each month on her own (the next month from the 24th), or now if you ask.' : 'No plan was kept for this month.'}</p>
      ${month >= today.slice(0, 7) ? `<div class="row"><button class="btn terra" data-plan="replan">Plan ${esc(monthName(month))} now</button></div><p class="small muted">Takes a few minutes. Kora reads last month’s numbers, the key days, your ideas and the news.</p>` : ''}</div>`;
    const s = plan.summary || {};
    const list = (t, a) => (a && a.length ? `<div><h4>${t}</h4><ul>${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '');
    return `<div class="card plan"><div class="row between"><h2>${esc(monthName(month))}: Kora’s plan</h2><span class="pill ${plan.status === 'approved' ? 'ok' : ''}">${plan.status === 'approved' ? 'Approved ' + (plan.approved_at ? ago(plan.approved_at) : '') : 'Waiting for your OK'}</span></div>
      <details ${plan.status === 'approved' ? '' : 'open'}><summary>Kora’s thinking behind this plan</summary><div class="thinking">${esc(plan.thinking || '').split(/\n{2,}/).map((p) => `<p>${p}</p>`).join('')}</div></details>
      <div class="plangrid">${list('Goals', s.goals)}${s.weekly_focus?.length ? `<div><h4>Week by week</h4><ul>${s.weekly_focus.map((w) => `<li><b>${esc(w.week)}:</b> ${esc(w.focus)}</li>`).join('')}</ul></div>` : ''}
        ${list('What the posts draw on', s.resources)}${s.video_plan ? `<div><h4>Videos</h4><p class="small">${esc(s.video_plan)}</p></div>` : ''}${list('What Kora needs from you', s.asks)}
        ${s.radar?.length ? `<div class="wide"><h4>News and trends Kora is watching${s.radar_at ? ` <span class="muted small">(${ago(s.radar_at)})</span>` : ''}</h4><ul>${s.radar.map((r) => `<li><b>${/^https:\/\//.test(r.url || '') ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.headline)}</a>` : esc(r.headline)}</b> <span class="muted">${esc(r.source)}${r.date ? ', ' + esc(r.date) : ''}</span><br>${esc(r.angle)}</li>`).join('')}</ul></div>` : ''}
        ${s.key_days?.length ? `<div><h4>Key days</h4><ul>${s.key_days.map((k) => `<li>${esc(dayName(k.date))}: ${esc(k.name)}</li>`).join('')}</ul></div>` : ''}</div>
      <label class="small">Your notes for Kora (she follows them when she plans again)<textarea data-notes rows="3" placeholder="e.g. more videos, nothing on Kobocent in week 2, mark the AYTEI talk">${esc(plan.notes || '')}</textarea></label>
      <div class="row">${plan.status !== 'approved' ? '<button class="btn terra" data-plan="approve">Approve the plan</button>' : ''}<button class="btn ghost" data-plan="notes">Save notes</button><button class="btn ghost" data-plan="replan">Plan again with my notes</button></div>
      <div class="row" style="margin-top:10px"><button class="btn ghost" data-cmd="scan_news">Scan the news now</button><button class="btn ghost" data-cmd="video_scripts">Send me the video scripts</button></div>
      <p class="small muted">The posts are already in the calendar below, and Kora drafts each one the day before. Approving tells Kora the month is right, and sends every video script to your Telegram so you can record the voice-overs. Every post she drafts from it still waits for your approval before it goes out. Edit or move single posts below.</p></div>`;
  }
  function wirePlan(v, plan, month, reload) {
    v.querySelectorAll('[data-cmd]').forEach((b) => b.addEventListener('click', async () => { b.disabled = true; try { await api('command', { method: 'POST', body: { command: b.dataset.cmd } }); toast(b.dataset.cmd === 'scan_news' ? 'Kora is reading the news. Refresh in a few minutes.' : 'Scripts arrive on Telegram in a few minutes.'); } catch (e) { toast(e.message, true); b.disabled = false; } }));
    v.querySelectorAll('[data-plan]').forEach((b) => b.addEventListener('click', async () => {
      const a = b.dataset.plan; const notes = v.querySelector('[data-notes]')?.value;
      b.disabled = true;
      try {
        if (!plan && a === 'replan') { await api('command', { method: 'POST', body: { command: 'plan_month', args: { month } } }); toast('Kora is planning ' + monthName(month) + '. You get a Telegram message when it’s ready.'); }
        else { await api('plan', { method: 'PATCH', body: { month, action: a, notes } }); toast(a === 'approve' ? 'Plan approved' : a === 'notes' ? 'Notes saved' : 'Sent to Kora. Progress shows at the top.'); if (a === 'replan') v.scrollIntoView({ block: 'start' }); }
        reload();
      } catch (e) { toast(e.message, true); b.disabled = false; }
    }));
  }
  function itemForm(box, it, d, reload) {
    const times = (p) => d.settings.platforms?.[p]?.times || [];
    box.innerHTML = `<div class="iform"><div class="row">
        <label class="small">Day<input type="date" data-f="day" value="${esc(it.day)}" min="${esc(d.today)}"></label>
        <label class="small">Time (Abuja)<input type="time" data-f="slot_time" value="${esc(it.slot_time || '')}"></label></div>
      <div class="row"><select data-f="platform">${opts(PLATFORMS, PNAME, it.platform)}</select><select data-f="series">${opts(Object.keys(SNAME), SNAME, it.series)}</select><select data-f="format">${opts(FORMATS, FNAME, it.format)}</select></div>
      <label class="small">What the post is about<textarea data-f="topic" rows="3">${esc(it.topic || '')}</textarea></label>
      <p class="small muted">${it.id ? (it.why ? 'Kora’s reason: ' + esc(it.why) : '') : 'Kora drafts it the day before, in your voice, and it waits for your approval.'} Empty time = the platform’s first posting time (${esc(times(it.platform)[0] || '09:00')}).</p>
      ${it.script ? `<details class="script"><summary>Video script (read this for the voice note)</summary>${[it.script.hook_caption || it.script.hook, ...(it.script.scenes || []).map((x) => x.caption || x.on_screen), it.script.cta].filter(Boolean).map((l) => `<p>${esc(l)}</p>`).join('')}<p class="small muted">Record it in Telegram: reply to this script there, or send the voice note and pick the video. Changing the topic, series or format makes Kora write a new script.</p></details>` : it.id && it.format === 'video' ? `<p class="small muted">${it.trending ? 'The script comes with the draft: this one follows that week’s news.' : 'The script is written once you approve the plan.'}</p>` : ''}
      <div class="row"><button class="btn fill" data-save>${it.id ? 'Save' : 'Add to the plan'}</button>${it.id ? '<button class="btn danger" data-drop>Drop it</button>' : ''}<button class="btn ghost" data-cancel>Cancel</button></div></div>`;
    const val = () => Object.fromEntries([...box.querySelectorAll('[data-f]')].map((x) => [x.dataset.f, x.value]));
    box.querySelector('[data-cancel]').addEventListener('click', () => (box.innerHTML = ''));
    box.querySelector('[data-save]').addEventListener('click', async () => {
      try { if (it.id) await api('plan-item', { method: 'PATCH', body: { id: it.id, ...val() } }); else await api('plan-item', { method: 'POST', body: val() }); toast(it.id ? 'Saved' : 'Added to the plan'); reload(); }
      catch (e) { toast(e.message, true); }
    });
    box.querySelector('[data-drop]')?.addEventListener('click', async (e) => { if (!confirmInline(e.currentTarget, 'Tap again to drop')) return; try { await api('plan-item', { method: 'PATCH', body: { id: it.id, action: 'drop' } }); toast('Dropped from the plan'); reload(); } catch (x) { toast(x.message, true); } });
  }
  function postMove(box, p, reload) {
    const movable = ['draft', 'approved', 'failed'].includes(p.status);
    const day = p.scheduled_for ? lagosDayOf(p.scheduled_for) : '', time = p.scheduled_for ? lagosTime(p.scheduled_for) : '';
    box.innerHTML = `<p class="small">#${p.id} · ${esc(STATUS[p.status]?.[0] || p.status)}${p.status === 'published' ? ' ' + fmtT(p.published_at) : ''}</p><p class="small">${esc(p.body || '')}…</p>
      ${movable ? `<div class="row"><label class="small">Day<input type="date" data-day value="${esc(day)}"></label><label class="small">Time (Abuja)<input type="time" data-time value="${esc(time || '09:00')}"></label></div>
      <div class="row"><button class="btn fill" data-move>Move it</button><button class="btn ghost" data-go>Open in Approve</button></div>
      <p class="small muted">${p.status === 'draft' ? 'Still needs your approval: moving only changes when it goes out once approved.' : ''}</p>` : p.external_url ? `<a href="${esc(p.external_url)}" target="_blank" rel="noopener noreferrer">Open the post</a>` : ''}`;
    box.querySelector('[data-move]')?.addEventListener('click', async () => {
      const t = atLagos(box.querySelector('[data-day]').value, box.querySelector('[data-time]').value);
      try { await api('post', { method: 'PATCH', body: { id: p.id, action: 'set_time', scheduled_for: t } }); toast('Moved to ' + fmtT(t)); reload(); } catch (e) { toast(e.message, true); }
    });
    box.querySelector('[data-go]')?.addEventListener('click', () => go('queue'));
  }

  // ── Replies (2026-12-18): paste a comment from any post on any channel; Kora sends 3 replies in your voice.
  const CHANNELS = [...PLATFORMS, 'whatsapp', 'other'];
  const CNAME = { ...PNAME, whatsapp: 'WhatsApp', other: 'Other' };
  // view: open | attention (needs you) | kora (Kora answered on her own) | all. post: the post the list (and the form) is about.
  const repState = { view: 'open', channel: '', day: '', q: '', post: null, form: { channel: 'linkedin', day: '' } };
  const REPF = ['channel', 'day', 'q'];
  VIEWS.replies = async (v) => {
    let shown = [];
    const load = async () => {
      const { comments, more, attention } = await api(`comments?view=${repState.view}` + qsOf(repState, REPF) + (repState.post ? '&post_id=' + repState.post.id : ''));
      shown = comments;
      const waiting = comments.some((c) => c.status === 'new');
      const F = [['open', 'Open'], ['attention', `Needs you${attention ? ' (' + attention + ')' : ''}`], ['kora', 'Kora replied'], ['all', 'All']];
      const fp = repState.post; const fc = repState.form.channel;
      v.innerHTML = `<div class="card"><h2>Get replies for a comment</h2>
          <p class="small muted">Paste a comment from any post: LinkedIn, X, Facebook, Instagram, TikTok, YouTube or WhatsApp. Kora writes three replies in your voice; you copy one and post it. Facebook comments on Kora’s posts arrive here by themselves: Kora answers the simple ones on her own and brings you only those that need you. From your phone you can also send the comment (or a screenshot captioned “reply”) to Kora on Telegram.</p>
          <form class="cform" novalidate><div class="row"><select name="channel" data-fch>${opts(CHANNELS, CNAME, fp ? fp.platform : fc)}</select><input name="author" placeholder="Their name (optional)" style="max-width:260px"></div>
          <textarea name="comment" rows="4" placeholder="The comment, as they wrote it" required></textarea>
          <fieldset class="whichpost"><legend class="small">Which post is it on?</legend>
            ${fp ? `<p class="small chosen"><b>${esc(fp.label)}</b> <button type="button" class="btn ghost sm" data-unpost>Change</button></p><input type="hidden" name="post_id" value="${fp.id}">`
              : `<div class="row"><label class="small">The day your post went out<input type="date" data-fday value="${esc(repState.form.day)}" max="${new Date(Date.now() + 3600e3).toISOString().slice(0, 10)}"></label></div><div data-fposts class="postpick"></div>`}
            <textarea name="post_ref" rows="2" placeholder="Not listed? Paste a line of the post or its link (optional, helps Kora answer the point)" ${fp ? 'hidden' : ''}></textarea></fieldset>
          <input name="context" placeholder="Anything Kora should know (optional): e.g. he is an investor, keep it short">
          <button class="btn terra" type="submit">Get 3 replies</button></form></div>
        <div class="filters">${F.map(([k, l]) => `<button aria-pressed="${k === repState.view}" data-view="${k}">${l}</button>`).join('')}</div>
        ${filterBar(repState, REPF)}
        ${fp ? `<p class="small">Showing comments on <b>${esc(fp.label)}</b> <button type="button" class="btn ghost sm" data-unpost>Show all posts</button></p>` : ''}
        <div id="clist">${comments.length ? comments.map(commentCard).join('') : `<p class="empty">${repState.view === 'attention' ? 'Nothing needs you right now.' : REPF.some((f) => repState[f]) || fp ? 'Nothing matches these filters.' : 'No comments yet.'}</p>`}</div>
        ${more ? '<button class="btn ghost" id="cmore">Load more</button>' : ''}`;
      // the post picker: the channel's posts that went out on the chosen day
      const pickBox = v.querySelector('[data-fposts]');
      const listPosts = async () => {
        const day = repState.form.day; if (!pickBox) return; if (!day) { pickBox.innerHTML = '<p class="small muted">Pick the day and Kora lists your posts from it, so she knows which post the comment is on.</p>'; return; }
        const ch = v.querySelector('[data-fch]').value; const plat = PLATFORMS.includes(ch) ? '&platform=' + ch : '';
        pickBox.innerHTML = '<p class="small muted">Looking…</p>';
        try {
          const { posts } = await api(`posts?status=published&limit=20&day=${day}${plat}`);
          pickBox.innerHTML = posts.length ? posts.map((p) => `<label class="pp"><input type="radio" name="post_id" value="${p.id}"><span><span class="row"><span class="pill terra">${esc(PNAME[p.platform] || p.platform)}</span><span class="small muted">#${p.id} · ${esc(lagosTime(p.published_at))}</span></span><span class="small">${esc(String(p.title || p.body || '').slice(0, 140))}</span></span></label>`).join('') + '<label class="pp"><input type="radio" name="post_id" value="" checked><span class="small muted">None of these</span></label>'
            : `<p class="small muted">No ${PLATFORMS.includes(ch) ? esc(PNAME[ch]) + ' ' : ''}post went out that day from here. Paste a line of it below instead.</p>`;
        } catch (e) { pickBox.innerHTML = `<p class="small err">${esc(e.message)}</p>`; }
      };
      listPosts();
      v.querySelector('[data-fday]')?.addEventListener('change', (e) => { repState.form.day = e.target.value; listPosts(); });
      v.querySelector('[data-fch]').addEventListener('change', (e) => { repState.form.channel = e.target.value; listPosts(); });
      v.querySelectorAll('[data-unpost]').forEach((b) => b.addEventListener('click', () => { repState.post = null; load(); }));
      v.querySelector('.cform').addEventListener('submit', async (e) => {
        e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); if (!f.post_id) delete f.post_id;
        try { await api('comments', { method: 'POST', body: f }); toast('Sent to Kora. Replies arrive here within a minute or two.'); repState.view = 'open'; load(); } catch (x) { toast(x.message, true); }
      });
      v.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { repState.view = b.dataset.view; load(); }));
      wireFilters(v, repState, REPF, load);
      v.querySelectorAll('.cmt').forEach((el) => wireComment(el, comments.find((c) => String(c.id) === el.dataset.id), load));
      v.querySelector('#cmore')?.addEventListener('click', async (e) => {
        e.target.disabled = true;
        const r = await api(`comments?view=${repState.view}&offset=${shown.length}` + qsOf(repState, REPF) + (repState.post ? '&post_id=' + repState.post.id : ''));
        shown = shown.concat(r.comments); const box = document.createElement('div'); box.innerHTML = r.comments.map(commentCard).join('');
        box.querySelectorAll('.cmt').forEach((el) => wireComment(el, r.comments.find((c) => String(c.id) === el.dataset.id), load)); v.querySelector('#clist').append(...box.children);
        if (!r.more) e.target.remove(); else e.target.disabled = false;
      });
      if (waiting && tab === 'replies') setTimeout(() => { if (tab === 'replies' && document.body.contains(v.firstChild)) load().catch(() => {}); }, 15000);
    };
    await load();
  };
  function commentCard(c) {
    const fb = c.channel === 'facebook' && c.external_comment_id;
    const byKora = c.replied_by === 'kora';
    const st = { new: 'Kora is reading it…', drafted: c.decision === 'needs_emmanuel' ? 'Needs you' : 'Replies ready', approved: byKora ? 'Kora is posting her reply' : 'Kora posts it within a minute', replied: 'Replied', posted: byKora ? 'Kora replied on her own' : 'Posted on Facebook', skipped: byKora ? 'Kora left it' : 'Skipped', failed: 'Failed' }[c.status] || c.status;
    return `<article class="card cmt" data-id="${c.id}"><div class="meta"><span class="pill terra">${esc(CNAME[c.channel] || c.channel)}</span><span class="pill ${['replied', 'posted'].includes(c.status) ? 'ok' : c.status === 'failed' ? 'bad' : c.decision === 'needs_emmanuel' && c.status === 'drafted' ? 'warn' : ''}">${esc(st)}</span><span class="small muted">#${c.id} · ${ago(c.created_at)}${c.source === 'telegram' ? ' · from Telegram' : c.source === 'kora' ? ' · found by Kora' : ''}</span></div>
      ${c.attention && c.status !== 'posted' ? `<p class="note">${c.decision === 'no_reply' ? 'Why Kora left it' : 'Why it needs you'}: ${esc(c.attention)}</p>` : ''}
      <blockquote>${c.author ? `<b>${esc(c.author)}:</b> ` : ''}${esc(c.comment)}</blockquote>
      ${c.post_body || c.post_ref ? `<p class="small muted">On${c.post_published_at ? ' your post of ' + esc(fmtT(c.post_published_at)) : ''}: ${esc(String(c.post_body || c.post_ref).slice(0, 160))}</p>` : ''}
      ${c.error ? `<p class="error">${esc(c.error)}</p>` : ''}
      ${c.chosen ? `<p class="small"><b>${byKora ? 'Kora’s reply' : 'Your reply'}:</b> ${esc(c.chosen)}</p>` : ''}
      ${(c.replies || []).length && ['drafted', 'failed', 'new'].includes(c.status) ? `<div class="opts">${c.replies.map((r, n) => `<div class="opt"><span class="small muted">${esc(r.label || 'Option ' + (n + 1))}</span><textarea rows="3" data-opt="${n}">${esc(r.text)}</textarea>
        <div class="row"><button class="btn ghost sm" data-copy="${n}">Copy</button>${fb ? `<button class="btn terra sm" data-post="${n}">Post this on Facebook</button>` : `<button class="btn fill sm" data-used="${n}">I replied with this</button>`}</div></div>`).join('')}</div>` : ''}
      ${['drafted', 'failed', 'new'].includes(c.status) ? `<div class="row"><input data-note placeholder="Not right? Tell Kora (e.g. warmer, shorter, ask a question)" style="flex:1;min-width:200px"><button class="btn ghost sm" data-redo>Try again</button><button class="btn danger sm" data-skip>No reply</button></div>` : ''}
    </article>`;
  }
  function wireComment(el, c, reload) {
    const text = (n) => el.querySelector(`[data-opt="${n}"]`).value;
    const patch = async (body, msg) => { try { await api('comment', { method: 'PATCH', body: { id: c.id, ...body } }); toast(msg); reload(); } catch (e) { toast(e.message, true); } };
    el.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(text(b.dataset.copy)); toast('Copied. Paste it under the comment.'); } catch { toast('Copy blocked by the browser', true); } }));
    el.querySelectorAll('[data-used]').forEach((b) => b.addEventListener('click', () => patch({ action: 'replied', reply: text(b.dataset.used) }, 'Marked as replied. Kora learns from what you pick.')));
    el.querySelectorAll('[data-post]').forEach((b) => b.addEventListener('click', () => { if (confirmInline(b, 'Tap again to post it')) patch({ action: 'post', reply: text(b.dataset.post) }, 'Approved. Kora posts it under the comment within a minute.'); }));
    el.querySelector('[data-redo]')?.addEventListener('click', () => patch({ action: 'redo', note: el.querySelector('[data-note]').value }, 'Kora is writing new replies'));
    el.querySelector('[data-skip]')?.addEventListener('click', (e) => { if (confirmInline(e.currentTarget, 'Tap again')) patch({ action: 'skip' }, 'No reply'); });
  }

  // ── Learning (2026-12-18): what Kora learnt in her weekly reviews; rule changes wait for you; your own rules.
  VIEWS.learning = async (v) => {
    const load = async () => {
      const { lessons } = await api('lessons');
      const proposed = lessons.filter((l) => l.status === 'proposed'), live = lessons.filter((l) => l.status === 'approved'), old = lessons.filter((l) => ['rejected', 'retired'].includes(l.status));
      const row = (l, acts) => `<li class="li" data-id="${l.id}"><div class="row"><span class="pill ${l.kind === 'rule' ? 'terra' : ''}">${l.kind === 'rule' ? 'Rule' : 'Lesson'}</span><span class="small muted">${esc(l.week || '')} · ${l.source === 'admin' ? 'from you' : 'from Kora’s review'}</span></div>
        <span>${esc(l.text)}</span>${l.evidence ? `<span class="small muted">Because: ${esc(l.evidence)}</span>` : ''}<div class="row">${acts}</div></li>`;
      v.innerHTML = `<div class="card"><h2>How Kora learns</h2><p class="small muted">Every Monday Kora reviews the last four weeks: numbers, the drafts you skipped, and above all how you edited hers. Lessons she uses at once. A rule (a change to how she works) waits here for your OK. Ask for a review any time.</p>
          <div class="row"><button class="btn ghost" data-review>Review now</button></div></div>
        ${proposed.length ? `<div class="card"><h2>Waiting for your OK</h2><ul class="list">${proposed.map((l) => row(l, '<button class="btn terra sm" data-a="approve">Approve</button><button class="btn ghost sm" data-a="reject">Reject</button>')).join('')}</ul></div>` : ''}
        <div class="card"><h2>Teach Kora a rule</h2><form class="rform row" novalidate><input name="text" placeholder="e.g. Never open with a question two days in a row" style="flex:1;min-width:220px"><button class="btn fill" type="submit">Add the rule</button></form></div>
        <div class="card"><h2>In use (${live.length})</h2>${live.length ? `<ul class="list">${live.map((l) => row(l, '<button class="btn ghost sm" data-a="retire">Retire</button>')).join('')}</ul>` : '<p class="muted">Nothing yet. The first review runs on Monday.</p>'}</div>
        ${old.length ? `<details class="card"><summary>Rejected or retired (${old.length})</summary><ul class="list">${old.map((l) => row(l, '<button class="btn ghost sm" data-a="approve">Use again</button>')).join('')}</ul></details>` : ''}`;
      v.querySelector('[data-review]').addEventListener('click', async (e) => { e.currentTarget.disabled = true; try { await api('command', { method: 'POST', body: { command: 'review_now' } }); toast('Kora is reviewing. The summary comes to Telegram.'); } catch (x) { toast(x.message, true); } });
      v.querySelector('.rform').addEventListener('submit', async (e) => { e.preventDefault(); try { await api('lessons', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); toast('Rule added'); load(); } catch (x) { toast(x.message, true); } });
      v.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', async () => { try { await api('lesson', { method: 'PATCH', body: { id: b.closest('[data-id]').dataset.id, action: b.dataset.a } }); toast('Done'); load(); } catch (x) { toast(x.message, true); } }));
    };
    await load();
  };

  boot();
  // keep the status pill fresh while the tab is open
  setInterval(() => { if (!document.hidden && document.getElementById('pulse')) api('overview').then((o) => { setPulse(o.heartbeat, o.settings.paused); setCount(o.counts.draft || 0); }).catch(() => {}); }, 60e3);
})();
