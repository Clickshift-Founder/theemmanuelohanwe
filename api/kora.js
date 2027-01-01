// Kora control room API: kora.theemmanuelohanwe.com (admin) and the Kora worker on the agents droplet.
// The droplet opens no ports: its worker calls OUT to these /api/kora/worker/* routes with a bearer token.
//
// Env (Vercel → Settings → Environment Variables), never in the repo:
//   KORA_DATABASE_URL   Neon Postgres connection string (or DATABASE_URL, which Vercel → Storage → Neon sets for you)
//   KORA_SETUP_CODE     a long random phrase, used once to set the admin password (then it can be removed)
// Everything else (session key, password hash, two-step secret, worker token hash) is created by the app and kept in kora_secrets.
// Times are BIGINT epoch ms. Every row carries `source` ('admin' | 'kora' | 'telegram').

const crypto = require('crypto');
const { neon } = require('@neondatabase/serverless');

let _sql = null;
const db = () => {
  if (!_sql) { const url = process.env.KORA_DATABASE_URL || process.env.DATABASE_URL || process.env.POSTGRES_URL; if (!url) throw Object.assign(new Error('The database is not connected yet (KORA_DATABASE_URL, DATABASE_URL or POSTGRES_URL). Connect the Neon database to this project in Vercel, Storage, then redeploy'), { status: 503 }); _sql = neon(url); }
  return _sql;
};
const q = async (text, params = []) => { const s = db(); return s.query ? s.query(text, params) : s(text, params); };
const one = async (text, params) => (await q(text, params))[0] || null;
const now = () => Date.now();

// What a video sounds like: 'own' (his recording), 'clone' (his cloned voice), 'none' (captions and music); null when not a video.
const VOICE_KIND = `(CASE WHEN p.format='video' THEN COALESCE(p.media->0->>'voice_kind', CASE p.media->0->>'voice' WHEN 'true' THEN 'own' WHEN 'false' THEN 'none' END) END) AS voice_kind`;
const PLATFORMS = ['linkedin', 'x', 'facebook', 'instagram', 'tiktok', 'youtube'];
// Koko (2026-12-31): Kobocent's agent uses this same control room, deployed as a second Vercel project with KORA_AGENT=koko,
// its own database and the address koko.kobocent.com. Only the series and starting settings differ.
const AGENT = String(process.env.KORA_AGENT || '').toLowerCase() === 'koko' ? 'koko' : 'kora';
const SERIES = AGENT === 'koko'
  ? ['explainers', 'industry', 'news', 'product', 'numbers', 'build_notes', 'memes', 'stories', 'other']
  : ['bitya', 'from2045', 'build_notes', 'money_truths', 'nations', 'global', 'sunday', 'better', 'work', 'other'];
const FORMATS = ['text', 'image', 'carousel', 'video', 'thread'];
const MEDIA_MIME = ['image/png', 'image/jpeg', 'image/webp', 'video/mp4'];
const STATUSES = ['draft', 'approved', 'posting', 'published', 'skipped', 'failed'];
const DEFAULT_SETTINGS = {
  paused: false,
  timezone_offset_min: 60, // Africa/Lagos, UTC+1 all year
  drafts_per_day: 3,
  quiet_hours: { from: '22:00', to: '06:30' },
  telegram_approvals: true,
  // Kora answers Facebook comments by herself and brings only the ones that need Emmanuel (founder, 2026-12-18)
  auto_reply: { facebook: true },
  platforms: {
    linkedin: { enabled: true, auto_publish: true, daily_cap: 1, times: ['08:30'] },
    x: { enabled: false, auto_publish: false, daily_cap: 2, times: ['09:00', '18:00'] },
    facebook: { enabled: false, auto_publish: false, daily_cap: 1, times: ['19:00'] },
    instagram: { enabled: false, auto_publish: false, daily_cap: 1, times: ['19:30'] },
    tiktok: { enabled: false, auto_publish: false, daily_cap: 1, times: ['20:00'] },
    youtube: { enabled: false, auto_publish: false, daily_cap: 1, times: ['17:00'] },
  },
  series: {
    bitya: { enabled: true, per_week: 1 }, from2045: { enabled: true, per_week: 1 }, build_notes: { enabled: true, per_week: 2 },
    money_truths: { enabled: true, per_week: 1 }, nations: { enabled: true, per_week: 1 }, sunday: { enabled: true, per_week: 1 },
    better: { enabled: true, per_week: 3 }, work: { enabled: true, per_week: 2 }, // Better every day, The future of work (founder, 2026-12-19)
    global: { enabled: true, per_week: 2 }, // Global councils: UN, AfDB, WTO, IMF… leadership and economic policy (founder, 2026-12-31)
  },
};
// Koko's starting plan (founder, 2026-12-31): LinkedIn company page twice a day, X three times; YouTube, TikTok, Facebook later.
if (AGENT === 'koko') Object.assign(DEFAULT_SETTINGS, {
  drafts_per_day: 5,
  auto_reply: { facebook: false },
  platforms: {
    linkedin: { enabled: true, auto_publish: true, daily_cap: 2, times: ['09:00', '16:00'] },
    x: { enabled: true, auto_publish: true, daily_cap: 3, times: ['08:00', '13:00', '19:00'] },
    facebook: { enabled: false, auto_publish: false, daily_cap: 1, times: ['19:00'] },
    instagram: { enabled: false, auto_publish: false, daily_cap: 1, times: ['19:30'] },
    tiktok: { enabled: false, auto_publish: false, daily_cap: 1, times: ['18:00'] },
    youtube: { enabled: false, auto_publish: false, daily_cap: 1, times: ['17:00'] },
  },
  series: {
    explainers: { enabled: true, per_week: 6 }, industry: { enabled: true, per_week: 6 }, news: { enabled: true, per_week: 6 },
    product: { enabled: true, per_week: 5 }, numbers: { enabled: true, per_week: 1 }, build_notes: { enabled: true, per_week: 2 },
    memes: { enabled: true, per_week: 2 }, stories: { enabled: false, per_week: 1 }, // stories only when he gives real ones
  },
});

// ── schema (idempotent, once per cold start)
let ready = null;
const ensure = () => ready || (ready = (async () => {
  const stmts = [
    `CREATE TABLE IF NOT EXISTS kora_secrets (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at BIGINT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS kora_settings (key TEXT PRIMARY KEY, value JSONB NOT NULL, updated_at BIGINT NOT NULL, source TEXT NOT NULL DEFAULT 'admin')`,
    `CREATE TABLE IF NOT EXISTS kora_posts (id BIGSERIAL PRIMARY KEY, platform TEXT NOT NULL, series TEXT NOT NULL DEFAULT 'other', format TEXT NOT NULL DEFAULT 'text',
      title TEXT, body TEXT NOT NULL DEFAULT '', media JSONB NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'draft', scheduled_for BIGINT, published_at BIGINT,
      external_id TEXT, external_url TEXT, error TEXT, note TEXT, approved_at BIGINT, approved_via TEXT, claimed_at BIGINT, source TEXT NOT NULL DEFAULT 'kora',
      created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS kora_posts_status ON kora_posts (status, scheduled_for)`,
    `CREATE TABLE IF NOT EXISTS kora_metrics (id BIGSERIAL PRIMARY KEY, post_id BIGINT NOT NULL, captured_at BIGINT NOT NULL, impressions INT, reactions INT, comments INT,
      shares INT, clicks INT, saves INT, video_views INT, source TEXT NOT NULL DEFAULT 'kora', created_at BIGINT NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS kora_metrics_post ON kora_metrics (post_id, captured_at DESC)`,
    `CREATE TABLE IF NOT EXISTS kora_followers (id BIGSERIAL PRIMARY KEY, platform TEXT NOT NULL, at BIGINT NOT NULL, count INT NOT NULL, source TEXT NOT NULL DEFAULT 'kora')`,
    `CREATE TABLE IF NOT EXISTS kora_accounts (platform TEXT PRIMARY KEY, connected BOOLEAN NOT NULL DEFAULT false, handle TEXT, token_expires_at BIGINT, last_checked BIGINT,
      last_error TEXT, can_publish BOOLEAN NOT NULL DEFAULT false, can_read_metrics BOOLEAN NOT NULL DEFAULT false, source TEXT NOT NULL DEFAULT 'kora')`,
    `CREATE TABLE IF NOT EXISTS kora_logs (id BIGSERIAL PRIMARY KEY, at BIGINT NOT NULL, level TEXT NOT NULL DEFAULT 'info', scope TEXT NOT NULL DEFAULT 'kora', message TEXT NOT NULL,
      data JSONB, source TEXT NOT NULL DEFAULT 'kora')`,
    `CREATE INDEX IF NOT EXISTS kora_logs_at ON kora_logs (at DESC)`,
    `CREATE TABLE IF NOT EXISTS kora_commands (id BIGSERIAL PRIMARY KEY, command TEXT NOT NULL, args JSONB NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'queued',
      result TEXT, created_at BIGINT NOT NULL, taken_at BIGINT, done_at BIGINT, source TEXT NOT NULL DEFAULT 'admin')`,
    `CREATE TABLE IF NOT EXISTS kora_heartbeats (worker TEXT PRIMARY KEY, at BIGINT NOT NULL, version TEXT, info JSONB, source TEXT NOT NULL DEFAULT 'kora')`,
    `CREATE TABLE IF NOT EXISTS kora_ideas (id BIGSERIAL PRIMARY KEY, text TEXT NOT NULL, tags TEXT, series TEXT, used_at BIGINT, used_post_id BIGINT, source TEXT NOT NULL DEFAULT 'admin',
      created_at BIGINT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS kora_media (id BIGSERIAL PRIMARY KEY, kind TEXT NOT NULL DEFAULT 'image', mime TEXT NOT NULL, bytes INT NOT NULL, data TEXT NOT NULL,
      created_at BIGINT NOT NULL, source TEXT NOT NULL DEFAULT 'kora')`,
    `CREATE TABLE IF NOT EXISTS kora_login_attempts (id BIGSERIAL PRIMARY KEY, ip TEXT NOT NULL, at BIGINT NOT NULL, ok BOOLEAN NOT NULL)`,
    // 2026-12-18: the first draft Kora wrote (to learn from his edits), the plan item a post came from
    `ALTER TABLE kora_posts ADD COLUMN IF NOT EXISTS original_body TEXT`,
    `ALTER TABLE kora_posts ADD COLUMN IF NOT EXISTS plan_item_id BIGINT`,
    // 2026-12-19: what gave a post its push (a tag, a share), and the script of a planned video
    `ALTER TABLE kora_posts ADD COLUMN IF NOT EXISTS helped TEXT`,
    // Kora's monthly plan (thinking + calendar items), editable by Emmanuel
    `CREATE TABLE IF NOT EXISTS kora_plans (month TEXT PRIMARY KEY, status TEXT NOT NULL DEFAULT 'proposed', thinking TEXT, summary JSONB NOT NULL DEFAULT '{}',
      notes TEXT, created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL, approved_at BIGINT, source TEXT NOT NULL DEFAULT 'kora')`,
    `CREATE TABLE IF NOT EXISTS kora_plan_items (id BIGSERIAL PRIMARY KEY, month TEXT NOT NULL, day TEXT NOT NULL, slot_time TEXT, platform TEXT NOT NULL,
      series TEXT NOT NULL DEFAULT 'other', format TEXT NOT NULL DEFAULT 'text', topic TEXT NOT NULL DEFAULT '', why TEXT, key_day TEXT, trending BOOLEAN NOT NULL DEFAULT false,
      status TEXT NOT NULL DEFAULT 'planned', post_id BIGINT, source TEXT NOT NULL DEFAULT 'kora', created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL)`,
    `ALTER TABLE kora_plan_items ADD COLUMN IF NOT EXISTS script JSONB`,
    `CREATE INDEX IF NOT EXISTS kora_plan_items_day ON kora_plan_items (day, status)`,
    // comments Emmanuel sends in (any channel) or Kora finds (Facebook Page), with reply options for him to pick
    `CREATE TABLE IF NOT EXISTS kora_comments (id BIGSERIAL PRIMARY KEY, channel TEXT NOT NULL DEFAULT 'linkedin', post_id BIGINT, post_ref TEXT, author TEXT,
      comment TEXT NOT NULL DEFAULT '', context TEXT, replies JSONB NOT NULL DEFAULT '[]', chosen TEXT, status TEXT NOT NULL DEFAULT 'new', note TEXT,
      external_comment_id TEXT UNIQUE, external_reply_id TEXT, error TEXT, source TEXT NOT NULL DEFAULT 'admin', created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL)`,
    // who answered (kora | emmanuel), Kora's call on it (reply | needs_emmanuel | no_reply) and why it needs him
    `ALTER TABLE kora_comments ADD COLUMN IF NOT EXISTS replied_by TEXT`,
    `ALTER TABLE kora_comments ADD COLUMN IF NOT EXISTS decision TEXT`,
    `ALTER TABLE kora_comments ADD COLUMN IF NOT EXISTS attention TEXT`,
    // what Kora learned each week; 'rule' rows change how it works and only count once Emmanuel approves them
    `CREATE TABLE IF NOT EXISTS kora_lessons (id BIGSERIAL PRIMARY KEY, week TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'lesson', text TEXT NOT NULL, evidence TEXT,
      status TEXT NOT NULL DEFAULT 'proposed', created_at BIGINT NOT NULL, decided_at BIGINT, source TEXT NOT NULL DEFAULT 'kora')`,
  ];
  for (const s of stmts) await q(s);
  if (!(await secret('session_key'))) await setSecret('session_key', crypto.randomBytes(48).toString('base64url'));
})().catch((e) => { ready = null; throw e; }));

const secret = async (k) => (await one(`SELECT value FROM kora_secrets WHERE key=$1`, [k]))?.value || null;
const setSecret = (k, v) => q(`INSERT INTO kora_secrets (key,value,updated_at) VALUES ($1,$2,$3) ON CONFLICT (key) DO UPDATE SET value=$2, updated_at=$3`, [k, v, now()]);
const delSecret = (k) => q(`DELETE FROM kora_secrets WHERE key=$1`, [k]);

async function getSettings() {
  const r = await one(`SELECT value FROM kora_settings WHERE key='main'`);
  const s = r?.value || {};
  const merged = { ...DEFAULT_SETTINGS, ...s, platforms: { ...DEFAULT_SETTINGS.platforms }, series: { ...DEFAULT_SETTINGS.series } };
  for (const p of PLATFORMS) merged.platforms[p] = { ...DEFAULT_SETTINGS.platforms[p], ...(s.platforms?.[p] || {}) };
  for (const k of Object.keys(DEFAULT_SETTINGS.series)) merged.series[k] = { ...DEFAULT_SETTINGS.series[k], ...(s.series?.[k] || {}) };
  merged.auto_reply = { ...DEFAULT_SETTINGS.auto_reply, ...(s.auto_reply || {}) };
  merged.approval_required = true; // never optional: every post is approved by Emmanuel
  return merged;
}

// ── crypto helpers
const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
function hashPassword(pw) { const salt = crypto.randomBytes(16); const h = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 }); return `scrypt$${salt.toString('base64')}$${h.toString('base64')}`; }
function checkPassword(pw, stored) {
  const [alg, s, h] = String(stored || '').split('$'); if (alg !== 'scrypt' || !s || !h) return false;
  const got = crypto.scryptSync(pw, Buffer.from(s, 'base64'), 64, { N: 16384, r: 8, p: 1 });
  return crypto.timingSafeEqual(got, Buffer.from(h, 'base64'));
}
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32encode = (buf) => { let bits = '', out = ''; for (const b of buf) bits += b.toString(2).padStart(8, '0'); for (let i = 0; i + 5 <= bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)]; return out; };
const b32decode = (s) => { let bits = ''; for (const c of s.replace(/=+$/, '').toUpperCase()) { const v = B32.indexOf(c); if (v < 0) continue; bits += v.toString(2).padStart(5, '0'); } const out = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(out); };
function totpAt(secretB32, step) {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', b32decode(secretB32)).update(msg).digest();
  const o = h[h.length - 1] & 15; const n = (h.readUInt32BE(o) & 0x7fffffff) % 1e6; return String(n).padStart(6, '0');
}
const totpOk = (secretB32, code) => { const c = String(code || '').replace(/\s/g, ''); if (!/^\d{6}$/.test(c)) return false; const st = Math.floor(now() / 30000); return [-1, 0, 1].some(d => eq(totpAt(secretB32, st + d), c)); };

// ── sessions (HttpOnly cookie, 12 hours, bound to the password version)
const COOKIE = 'kora_s';
async function makeSession(res) {
  const key = await secret('session_key'); const v = (await secret('pw_version')) || '1';
  const body = Buffer.from(JSON.stringify({ exp: now() + 12 * 3600e3, v })).toString('base64url');
  const sig = crypto.createHmac('sha256', key).update(body).digest('base64url');
  res.setHeader('Set-Cookie', `${COOKIE}=${body}.${sig}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200`);
}
const clearSession = (res) => res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`);
async function authed(req) {
  const m = String(req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`)); if (!m) return false;
  const [body, sig] = m[1].split('.'); if (!body || !sig) return false;
  const key = await secret('session_key'); if (!key) return false;
  if (!eq(crypto.createHmac('sha256', key).update(body).digest('base64url'), sig)) return false;
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString()); return p.exp > now() && String(p.v) === String((await secret('pw_version')) || '1'); } catch { return false; }
}
const ipOf = (req) => String(req.headers['x-real-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0] || 'unknown').trim().slice(0, 64);
async function tooManyFails(ip) {
  const r = await one(`SELECT count(*)::int AS n FROM kora_login_attempts WHERE ip=$1 AND ok=false AND at > $2`, [ip, now() - 15 * 60e3]);
  return (r?.n || 0) >= 8;
}
const noteAttempt = (ip, ok) => q(`INSERT INTO kora_login_attempts (ip, at, ok) VALUES ($1,$2,$3)`, [ip, now(), ok]);
const log = (level, scope, message, data, source = 'admin') => q(`INSERT INTO kora_logs (at, level, scope, message, data, source) VALUES ($1,$2,$3,$4,$5,$6)`, [now(), level, scope, String(message).slice(0, 2000), data ? JSON.stringify(data) : null, source]);

// ── scheduling: the next free posting time for a platform (Lagos time, daily cap respected)
async function nextSlot(platform, settings) {
  const p = settings.platforms[platform] || {}; const times = (p.times || []).filter(t => /^\d{2}:\d{2}$/.test(t)).sort();
  if (!times.length) return now();
  const off = (settings.timezone_offset_min ?? 60) * 60e3;
  const taken = await q(`SELECT COALESCE(scheduled_for, published_at) AS t FROM kora_posts WHERE platform=$1 AND status IN ('approved','posting','published') AND COALESCE(scheduled_for, published_at) > $2`, [platform, now() - 86400e3]);
  const perDay = {}; for (const r of taken) { const d = new Date(Number(r.t) + off).toISOString().slice(0, 10); perDay[d] = (perDay[d] || 0) + 1; }
  const takenSet = new Set(taken.map(r => Number(r.t)));
  for (let day = 0; day < 30; day++) {
    const local = new Date(now() + off + day * 86400e3); const d = local.toISOString().slice(0, 10);
    if ((perDay[d] || 0) >= (p.daily_cap || 1)) continue;
    for (const t of times) {
      const ts = Date.parse(`${d}T${t}:00Z`) - off;
      if (ts > now() + 60e3 && !takenSet.has(ts)) return ts;
    }
  }
  return now() + 86400e3;
}

// ── Abuja days (UTC+1 all year)
const OFF = 3600e3;
const lagosDay = (ms = now()) => new Date(Number(ms) + OFF).toISOString().slice(0, 10);
const addDays = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * 86400e3).toISOString().slice(0, 10);
const dayStart = (day) => Date.parse(day + 'T00:00:00Z') - OFF;
const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) && !Number.isNaN(Date.parse(d + 'T00:00:00Z'));
const isMonth = (m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(m || ''));
function isoWeek(day) { const d = new Date(day + 'T00:00:00Z'); const wd = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - wd + 3); const y = d.getUTCFullYear(); const first = new Date(Date.UTC(y, 0, 4)); return `${y}-W${String(1 + Math.round(((d - first) / 86400e3 - 3 + ((first.getUTCDay() + 6) % 7)) / 7)).padStart(2, '0')}`; }
const CHANNELS = [...['linkedin', 'x', 'facebook', 'instagram', 'tiktok', 'youtube'], 'whatsapp', 'other'];

// ── small input helpers
const str = (v, n) => (v == null ? null : String(v).slice(0, n));
const int = (v) => (v === '' || v == null || !Number.isFinite(+v) ? null : Math.max(0, Math.round(+v)));
const pick = (v, list, d) => (list.includes(v) ? v : d);
const body = (req) => { let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } } return b || {}; };

// ── admin routes
const admin = {
  'GET overview': async () => {
    const settings = await getSettings();
    const [counts, hb, accounts, next, errors, cmds] = await Promise.all([
      q(`SELECT status, count(*)::int AS n FROM kora_posts GROUP BY status`),
      q(`SELECT worker, at, version, info FROM kora_heartbeats ORDER BY at DESC LIMIT 3`),
      q(`SELECT * FROM kora_accounts ORDER BY platform`),
      q(`SELECT id, platform, series, format, LEFT(body, 160) AS body, scheduled_for, status FROM kora_posts WHERE status IN ('approved','posting') ORDER BY COALESCE(scheduled_for, 0) LIMIT 6`),
      q(`SELECT at, scope, message FROM kora_logs WHERE level='error' AND at > $1 ORDER BY at DESC LIMIT 5`, [now() - 86400e3]),
      q(`SELECT id, command, status, created_at, result FROM kora_commands ORDER BY id DESC LIMIT 5`),
    ]);
    const week = await one(`SELECT count(*)::int AS n FROM kora_posts WHERE status='published' AND published_at > $1`, [now() - 7 * 86400e3]);
    return { settings, counts: Object.fromEntries(counts.map(r => [r.status, r.n])), heartbeat: hb, accounts, next, errors, commands: cmds, publishedThisWeek: week?.n || 0, now: now() };
  },
  'GET posts': async (req) => {
    // Filters for pages that grow (founder, 2026-12-18): channel, series, format, a day or a month (Abuja; when it went out, is due or
    // was written), words, "no numbers yet". Paged with offset; "more" says whether another page exists.
    const Q = req.query; const st = String(Q.status || 'draft').split(',').filter(s => STATUSES.includes(s));
    const plat = PLATFORMS.includes(Q.platform) ? Q.platform : null, ser = SERIES.includes(Q.series) ? Q.series : null, fmt = FORMATS.includes(Q.format) ? Q.format : null;
    let from = null, to = null;
    if (isDay(Q.day)) { from = dayStart(Q.day); to = from + 86400e3; }
    else if (isMonth(Q.month)) { from = dayStart(Q.month + '-01'); to = dayStart(addDays(Q.month + '-28', 7).slice(0, 7) + '-01'); }
    const words = str(String(Q.q || '').trim(), 100) || null;
    const limit = Math.min(200, int(Q.limit) || 40), offset = Math.min(5000, int(Q.offset) || 0), before = int(Q.before);
    const rows = await q(`SELECT p.*, m.impressions, m.reactions, m.comments, m.shares, m.clicks, m.saves, m.video_views, m.captured_at AS metrics_at, m.source AS metrics_source,
        (SELECT count(*)::int FROM kora_comments c WHERE c.post_id = p.id) AS comment_rows
      FROM kora_posts p LEFT JOIN LATERAL (SELECT * FROM kora_metrics WHERE post_id=p.id ORDER BY captured_at DESC LIMIT 1) m ON true
      WHERE p.status = ANY($1) AND ($2::text IS NULL OR p.platform=$2) AND ($3::bigint IS NULL OR p.id < $3)
        AND ($4::text IS NULL OR p.series=$4) AND ($5::text IS NULL OR p.format=$5)
        AND ($6::bigint IS NULL OR COALESCE(p.published_at, p.scheduled_for, p.created_at) >= $6) AND ($7::bigint IS NULL OR COALESCE(p.published_at, p.scheduled_for, p.created_at) < $7)
        AND ($8::text IS NULL OR strpos(lower(p.body), lower($8)) > 0 OR strpos(lower(COALESCE(p.title,'')), lower($8)) > 0) AND (NOT $9 OR m.post_id IS NULL)
      ORDER BY ${st.includes('published') ? 'p.published_at DESC NULLS LAST,' : st.includes('approved') ? 'p.scheduled_for ASC NULLS FIRST,' : ''} p.id DESC LIMIT $10 OFFSET $11`,
      [st.length ? st : ['draft'], plat, before, ser, fmt, from, to, words, Q.nonumbers === '1', limit + 1, offset]);
    return { posts: rows.slice(0, limit), more: rows.length > limit };
  },
  // The numbers at the top of Published: what went out by series, channel, format and month, and what still has no numbers.
  'GET published-stats': async () => {
    const rows = await q(`SELECT p.platform, p.series, p.format, p.published_at, m.post_id IS NOT NULL AS has_numbers, COALESCE(m.impressions,0) AS impressions,
        COALESCE(m.reactions,0)+COALESCE(m.comments,0)+COALESCE(m.shares,0)+COALESCE(m.saves,0) AS engagements
      FROM kora_posts p LEFT JOIN LATERAL (SELECT * FROM kora_metrics WHERE post_id=p.id ORDER BY captured_at DESC LIMIT 1) m ON true WHERE p.status='published'`);
    const group = (k) => { const m = {}; for (const r of rows) { const g = (m[r[k]] ||= { key: r[k], posts: 0, with_numbers: 0, impressions: 0, engagements: 0 }); g.posts++; if (r.has_numbers) { g.with_numbers++; g.impressions += Number(r.impressions); g.engagements += Number(r.engagements); } } return Object.values(m).sort((a, b) => b.posts - a.posts); };
    const monthOf = (ms) => lagosDay(Number(ms)).slice(0, 7); const byMonth = {};
    for (const r of rows) if (r.published_at) byMonth[monthOf(r.published_at)] = (byMonth[monthOf(r.published_at)] || 0) + 1;
    const withN = rows.filter((r) => r.has_numbers);
    const c = await one(`SELECT count(*)::int AS n, count(*) FILTER (WHERE replied_by='kora' AND status='posted')::int AS kora, count(*) FILTER (WHERE replied_by='emmanuel')::int AS him FROM kora_comments`);
    return { total: rows.length, this_month: byMonth[lagosDay().slice(0, 7)] || 0, last_7d: rows.filter((r) => Number(r.published_at) > now() - 7 * 86400e3).length,
      no_numbers: rows.length - withN.length, impressions: withN.reduce((t, r) => t + Number(r.impressions), 0), engagements: withN.reduce((t, r) => t + Number(r.engagements), 0),
      by_series: group('series'), by_platform: group('platform'), by_format: group('format'),
      by_month: Object.entries(byMonth).sort().slice(-12).map(([month, posts]) => ({ month, posts })), comments: c?.n || 0, kora_replies: c?.kora || 0, your_replies: c?.him || 0 };
  },
  'POST posts': async (req) => {
    const b = body(req); const text = str(b.body, 6000) || '';
    if (text.trim().length < 3) throw Object.assign(new Error('Write the post first.'), { status: 400 });
    const r = await one(`INSERT INTO kora_posts (platform, series, format, title, body, media, status, note, source, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6,'draft',$7,'admin',$8,$8) RETURNING id`,
      [pick(b.platform, PLATFORMS, 'linkedin'), pick(b.series, SERIES, 'other'), pick(b.format, FORMATS, 'text'), str(b.title, 200), text, JSON.stringify(Array.isArray(b.media) ? b.media.slice(0, 10) : []), str(b.note, 500), now()]);
    await log('info', 'queue', `Draft #${r.id} written in the admin`);
    return { id: r.id };
  },
  'PATCH post': async (req) => {
    const b = body(req); const id = int(b.id); const p = await one(`SELECT * FROM kora_posts WHERE id=$1`, [id]);
    if (!p) throw Object.assign(new Error('That post no longer exists.'), { status: 404 });
    const settings = await getSettings(); const t = now();
    switch (b.action) {
      case 'edit':
        if (!['draft', 'approved', 'failed'].includes(p.status)) throw Object.assign(new Error('Only drafts, approved or failed posts can be edited.'), { status: 409 });
        await q(`UPDATE kora_posts SET body=$2, title=$3, platform=$4, series=$5, note=$6, updated_at=$7 WHERE id=$1`, [id, str(b.body, 6000) ?? p.body, str(b.title, 200) ?? p.title, pick(b.platform, PLATFORMS, p.platform), pick(b.series, SERIES, p.series), str(b.note, 500) ?? p.note, t]);
        break;
      case 'approve': case 'schedule': case 'post_now': {
        if (!['draft', 'approved', 'failed'].includes(p.status)) throw Object.assign(new Error('This post is already ' + p.status + '.'), { status: 409 });
        let when = b.action === 'post_now' ? t : int(b.scheduled_for);
        if (b.action === 'schedule' && (!when || when < t - 60e3)) throw Object.assign(new Error('Pick a time in the future.'), { status: 400 });
        if (!when && Number(p.scheduled_for) > t + 60e3) when = Number(p.scheduled_for); // Kora suggested a time (a key day or the plan): keep it
        if (!when) when = await nextSlot(p.platform, settings);
        await q(`UPDATE kora_posts SET status='approved', scheduled_for=$2, approved_at=COALESCE(approved_at,$3), approved_via='web', error=NULL, updated_at=$3 WHERE id=$1`, [id, when, t]);
        await log('info', 'queue', `#${id} approved for ${p.platform}`, { scheduled_for: when });
        break;
      }
      case 'set_time': { // from the calendar: move a post to another day or time without changing its status
        if (!['draft', 'approved', 'failed'].includes(p.status)) throw Object.assign(new Error('Only drafts, approved or failed posts can move.'), { status: 409 });
        const when = int(b.scheduled_for);
        if (!when || when < t - 60e3) throw Object.assign(new Error('Pick a time in the future.'), { status: 400 });
        await q(`UPDATE kora_posts SET scheduled_for=$2, updated_at=$3 WHERE id=$1`, [id, when, t]);
        await log('info', 'calendar', `#${id} moved to ${new Date(when + OFF).toISOString().slice(0, 16).replace('T', ' ')}`); break;
      }
      case 'unapprove':
        if (p.status !== 'approved') throw Object.assign(new Error('Only approved posts can go back to drafts.'), { status: 409 });
        await q(`UPDATE kora_posts SET status='draft', scheduled_for=NULL, updated_at=$2 WHERE id=$1`, [id, t]); break;
      case 'skip':
        if (!['draft', 'approved', 'failed'].includes(p.status)) throw Object.assign(new Error('This post is already ' + p.status + '.'), { status: 409 });
        await q(`UPDATE kora_posts SET status='skipped', updated_at=$2 WHERE id=$1`, [id, t]); break;
      case 'helped': // e.g. "I tagged CBN Nigeria after posting": Kora learns the tactic, not only the topic
        if (p.status !== 'published') throw Object.assign(new Error('Only published posts.'), { status: 409 });
        await q(`UPDATE kora_posts SET helped=$2, updated_at=$3 WHERE id=$1`, [id, (str(b.text, 500) || '').trim() || null, t]); break;
      case 'mark_published': // posted by hand (e.g. TikTok, Instagram): record it so its numbers can be tracked
        await q(`UPDATE kora_posts SET status='published', published_at=COALESCE($2::bigint,$3::bigint), external_url=COALESCE($4::text, external_url), error=NULL, updated_at=$3::bigint WHERE id=$1`, [id, int(b.published_at), t, str(b.external_url, 500)]);
        await log('info', 'queue', `#${id} marked as posted by hand`); break;
      default: throw Object.assign(new Error('Unknown action'), { status: 400 });
    }
    return { ok: true, post: await one(`SELECT * FROM kora_posts WHERE id=$1`, [id]) };
  },
  'POST metrics': async (req) => { // numbers typed in by hand (LinkedIn does not share personal post numbers with apps)
    const b = body(req); const id = int(b.post_id);
    if (!(await one(`SELECT id FROM kora_posts WHERE id=$1`, [id]))) throw Object.assign(new Error('That post no longer exists.'), { status: 404 });
    await q(`INSERT INTO kora_metrics (post_id, captured_at, impressions, reactions, comments, shares, clicks, saves, video_views, source, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'admin',$2)`,
      [id, now(), int(b.impressions), int(b.reactions), int(b.comments), int(b.shares), int(b.clicks), int(b.saves), int(b.video_views)]);
    return { ok: true };
  },
  'POST followers': async (req) => {
    const b = body(req); const c = int(b.count); if (c == null) throw Object.assign(new Error('Type the follower count.'), { status: 400 });
    await q(`INSERT INTO kora_followers (platform, at, count, source) VALUES ($1,$2,$3,'admin')`, [pick(b.platform, PLATFORMS, 'linkedin'), now(), c]);
    return { ok: true };
  },
  'GET results': async (req) => {
    const days = Math.min(365, int(req.query.days) || 30); const since = now() - days * 86400e3;
    const latest = `SELECT DISTINCT ON (post_id) * FROM kora_metrics ORDER BY post_id, captured_at DESC`;
    const rows = await q(`SELECT p.id, p.platform, p.series, p.published_at, COALESCE(m.impressions,0) AS impressions, COALESCE(m.reactions,0)+COALESCE(m.comments,0)+COALESCE(m.shares,0)+COALESCE(m.saves,0) AS engagements,
      COALESCE(m.clicks,0) AS clicks, m.post_id IS NOT NULL AS has_numbers, ${VOICE_KIND} FROM kora_posts p LEFT JOIN (${latest}) m ON m.post_id=p.id WHERE p.status='published' AND p.published_at > $1`, [since]);
    const followers = await q(`SELECT DISTINCT ON (platform) platform, count, at FROM kora_followers ORDER BY platform, at DESC`);
    const firstF = await q(`SELECT DISTINCT ON (platform) platform, count, at FROM kora_followers WHERE at > $1 ORDER BY platform, at ASC`, [since]);
    return { days, posts: rows, followers, followersStart: firstF, now: now() };
  },
  'GET logs': async (req) => {
    const level = ['info', 'warn', 'error'].includes(req.query.level) ? req.query.level : null;
    const scope = str(req.query.scope, 40); const before = int(req.query.before);
    return { logs: await q(`SELECT * FROM kora_logs WHERE ($1::text IS NULL OR level=$1) AND ($2::text IS NULL OR scope ILIKE '%'||$2||'%') AND ($3::bigint IS NULL OR id < $3) ORDER BY id DESC LIMIT 80`, [level, scope || null, before]) };
  },
  'GET settings': async () => ({ settings: await getSettings() }),
  'PUT settings': async (req) => {
    const b = body(req).settings || {}; const cur = await getSettings(); const time = (t) => /^\d{2}:\d{2}$/.test(t);
    const next = {
      paused: !!b.paused, timezone_offset_min: 60,
      drafts_per_day: Math.min(12, Math.max(0, int(b.drafts_per_day) ?? cur.drafts_per_day)),
      quiet_hours: { from: time(b.quiet_hours?.from) ? b.quiet_hours.from : cur.quiet_hours.from, to: time(b.quiet_hours?.to) ? b.quiet_hours.to : cur.quiet_hours.to },
      telegram_approvals: b.telegram_approvals !== false, platforms: {}, series: {},
      auto_reply: { facebook: b.auto_reply ? b.auto_reply.facebook !== false : cur.auto_reply.facebook !== false },
    };
    for (const p of PLATFORMS) { const x = b.platforms?.[p] || {}; next.platforms[p] = { enabled: !!x.enabled, auto_publish: !!x.auto_publish, daily_cap: Math.min(10, Math.max(0, int(x.daily_cap) ?? 1)), times: (Array.isArray(x.times) ? x.times : []).filter(time).slice(0, 6) }; }
    for (const k of Object.keys(DEFAULT_SETTINGS.series)) { const x = b.series?.[k] || {}; next.series[k] = { enabled: !!x.enabled, per_week: Math.min(14, Math.max(0, int(x.per_week) ?? 1)) }; }
    await q(`INSERT INTO kora_settings (key, value, updated_at, source) VALUES ('main',$1,$2,'admin') ON CONFLICT (key) DO UPDATE SET value=$1, updated_at=$2`, [JSON.stringify(next), now()]);
    if (next.paused !== cur.paused) await log('warn', 'controls', next.paused ? 'Kora paused from the admin' : 'Kora resumed from the admin');
    else await log('info', 'controls', 'Settings saved');
    return { settings: await getSettings() };
  },
  'POST command': async (req) => {
    const b = body(req); const cmd = pick(b.command, ['draft_now', 'refresh_metrics', 'check_accounts', 'telegram_test', 'sync_library', 'send_drafts', 'make_visual', 'tiktok_connect', 'plan_month', 'review_now', 'check_comments', 'video_scripts', 'scan_news'], null);
    if (!cmd) throw Object.assign(new Error('Unknown command'), { status: 400 });
    const r = await one(`INSERT INTO kora_commands (command, args, created_at, source) VALUES ($1,$2,$3,'admin') RETURNING id`, [cmd, JSON.stringify(b.args || {}), now()]);
    await log('info', 'controls', `Command queued: ${cmd}`); return { id: r.id };
  },
  // One command's progress, so the page can wait for "Add a visual" and show the result or the reason it failed.
  'GET command': async (req) => {
    const c = await one(`SELECT id, command, status, result, created_at, taken_at, done_at FROM kora_commands WHERE id = $1`, [int(req.query.id)]);
    if (!c) throw Object.assign(new Error('Not found'), { status: 404 });
    return { command: c };
  },
  'GET ideas': async () => ({ ideas: await q(`SELECT * FROM kora_ideas ORDER BY (used_at IS NOT NULL), id DESC LIMIT 500`) }),
  'POST ideas': async (req) => {
    const b = body(req); const text = str(b.text, 4000) || '';
    if (text.trim().length < 3) throw Object.assign(new Error('Write the idea first.'), { status: 400 });
    const r = await one(`INSERT INTO kora_ideas (text, tags, series, source, created_at) VALUES ($1,$2,$3,'admin',$4) RETURNING id`, [text, str(b.tags, 200), SERIES.includes(b.series) ? b.series : null, now()]);
    return { id: r.id };
  },
  'DELETE idea': async (req) => { await q(`DELETE FROM kora_ideas WHERE id=$1`, [int(req.query.id)]); return { ok: true }; },
  'POST totp/begin': async () => { const s = b32encode(crypto.randomBytes(20)); await setSecret('totp_pending', s); return { secret: s, uri: `otpauth://totp/Kora:Emmanuel?secret=${s}&issuer=Kora&digits=6&period=30` }; },
  'POST totp/confirm': async (req) => {
    const s = await secret('totp_pending'); if (!s) throw Object.assign(new Error('Start again.'), { status: 400 });
    if (!totpOk(s, body(req).code)) throw Object.assign(new Error('That code did not match. Check the time on your phone and try the newest code.'), { status: 400 });
    await setSecret('totp_secret', s); await delSecret('totp_pending'); await log('warn', 'security', 'Two-step sign-in turned on'); return { ok: true };
  },
  'POST password': async (req, res) => {
    const b = body(req); if (!checkPassword(String(b.current || ''), await secret('password_hash'))) throw Object.assign(new Error('Your current password is wrong.'), { status: 400 });
    if (String(b.next || '').length < 12) throw Object.assign(new Error('Use at least 12 characters.'), { status: 400 });
    await setSecret('password_hash', hashPassword(String(b.next))); await setSecret('pw_version', String(now()));
    await makeSession(res); await log('warn', 'security', 'Password changed; other sessions signed out'); return { ok: true };
  },
  'POST worker-token': async () => {
    const tok = 'kora_' + crypto.randomBytes(32).toString('base64url');
    await setSecret('worker_token_hash', sha(tok)); await log('warn', 'security', 'A new worker token was created; the old one stopped working');
    return { token: tok };
  },
  // Calendar: posts, plan items and the month plans for a range of Abuja days (at most 62).
  'GET calendar': async (req) => {
    const from = isDay(req.query.from) ? req.query.from : lagosDay(); let to = isDay(req.query.to) ? req.query.to : addDays(from, 6);
    if (to < from || Date.parse(to) - Date.parse(from) > 62 * 86400e3) to = addDays(from, 6);
    const a = dayStart(from), z = dayStart(addDays(to, 1));
    const posts = await q(`SELECT id, platform, series, format, title, LEFT(body, 160) AS body, status, scheduled_for, published_at, plan_item_id, external_url, created_at
      FROM kora_posts WHERE status <> 'skipped' AND COALESCE(published_at, scheduled_for) >= $1 AND COALESCE(published_at, scheduled_for) < $2 ORDER BY COALESCE(published_at, scheduled_for)`, [a, z]);
    const items = await q(`SELECT i.*, p.status AS post_status, p.scheduled_for AS post_at FROM kora_plan_items i LEFT JOIN kora_posts p ON p.id = i.post_id
      WHERE i.day >= $1 AND i.day <= $2 AND i.status <> 'dropped' ORDER BY i.day, i.slot_time NULLS LAST, i.id`, [from, to]);
    const months = [...new Set([from.slice(0, 7), to.slice(0, 7)])];
    const plans = await q(`SELECT month, status, thinking, summary, notes, updated_at, approved_at FROM kora_plans WHERE month = ANY($1)`, [months]);
    // the newest "plan this month" request per month, so the page can show that Kora is working on it
    const planJobs = await q(`SELECT DISTINCT ON (args->>'month') id, args->>'month' AS month, status, result, created_at, taken_at, done_at FROM kora_commands
      WHERE command='plan_month' AND args->>'month' = ANY($1) AND created_at > $2 ORDER BY args->>'month', id DESC`, [months, now() - 86400e3]);
    return { from, to, today: lagosDay(), posts, items, plans, planJobs, now: now(), settings: await getSettings() };
  },
  'GET plan': async (req) => {
    const month = isMonth(req.query.month) ? req.query.month : lagosDay().slice(0, 7);
    return { month, plan: await one(`SELECT * FROM kora_plans WHERE month=$1`, [month]), items: await q(`SELECT * FROM kora_plan_items WHERE month=$1 AND status <> 'dropped' ORDER BY day, slot_time NULLS LAST, id`, [month]) };
  },
  'PATCH plan': async (req) => {
    const b = body(req); const month = isMonth(b.month) ? b.month : null; const t = now();
    if (!month || !(await one(`SELECT month FROM kora_plans WHERE month=$1`, [month]))) throw Object.assign(new Error('No plan for that month yet.'), { status: 404 });
    if (b.action === 'approve') { await q(`UPDATE kora_plans SET status='approved', approved_at=$2, updated_at=$2 WHERE month=$1`, [month, t]); await log('info', 'plan', `Plan for ${month} approved`); }
    else if (b.action === 'notes') { await q(`UPDATE kora_plans SET notes=$2, updated_at=$3 WHERE month=$1`, [month, str(b.notes, 3000), t]); }
    else if (b.action === 'replan') {
      await q(`UPDATE kora_plans SET notes=COALESCE($2, notes), updated_at=$3 WHERE month=$1`, [month, str(b.notes, 3000), t]);
      const waiting = await one(`SELECT id FROM kora_commands WHERE command='plan_month' AND status='queued' AND args->>'month'=$1 LIMIT 1`, [month]); // two taps, one plan
      if (!waiting) await q(`INSERT INTO kora_commands (command, args, created_at, source) VALUES ('plan_month', $1, $2, 'admin')`, [JSON.stringify({ month }), t]);
      await log('info', 'plan', `Kora asked to plan ${month} again`);
    } else throw Object.assign(new Error('Unknown action'), { status: 400 });
    return { ok: true };
  },
  'POST plan-item': async (req) => {
    const b = body(req); if (!isDay(b.day)) throw Object.assign(new Error('Pick a day.'), { status: 400 });
    const topic = str(b.topic, 600) || ''; if (topic.trim().length < 3) throw Object.assign(new Error('Say what the post is about.'), { status: 400 });
    const r = await one(`INSERT INTO kora_plan_items (month, day, slot_time, platform, series, format, topic, why, status, source, created_at, updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'planned','admin',$9,$9) RETURNING id`,
      [b.day.slice(0, 7), b.day, /^\d{2}:\d{2}$/.test(b.slot_time || '') ? b.slot_time : null, pick(b.platform, PLATFORMS, 'linkedin'), pick(b.series, SERIES, 'other'), pick(b.format, FORMATS, 'text'), topic, 'Added by you', now()]);
    return { id: r.id };
  },
  'PATCH plan-item': async (req) => {
    const b = body(req); const it = await one(`SELECT * FROM kora_plan_items WHERE id=$1`, [int(b.id)]);
    if (!it) throw Object.assign(new Error('That plan item no longer exists.'), { status: 404 });
    if (it.status !== 'planned') throw Object.assign(new Error('Kora already drafted this one: change the draft instead.'), { status: 409 });
    if (b.action === 'drop') { await q(`UPDATE kora_plan_items SET status='dropped', updated_at=$2 WHERE id=$1`, [it.id, now()]); return { ok: true }; }
    const day = isDay(b.day) ? b.day : it.day;
    await q(`UPDATE kora_plan_items SET day=$2, month=$3, slot_time=$4, platform=$5, series=$6, format=$7, topic=$8, updated_at=$9,
      script=CASE WHEN topic IS DISTINCT FROM $8 OR series IS DISTINCT FROM $6 OR format IS DISTINCT FROM $7 THEN NULL ELSE script END WHERE id=$1`,
      [it.id, day, day.slice(0, 7), b.slot_time === '' ? null : /^\d{2}:\d{2}$/.test(b.slot_time || '') ? b.slot_time : it.slot_time, pick(b.platform, PLATFORMS, it.platform), pick(b.series, SERIES, it.series), pick(b.format, FORMATS, it.format), str(b.topic, 600) ?? it.topic, now()]);
    return { ok: true };
  },
  'GET comments': async (req) => {
    // view: open | attention (needs you) | kora (Kora answered) | all; channel; the post, or the day that post went out; words. Paged by offset.
    const Q = req.query; const view = pick(Q.view || (Q.status === 'all' ? 'all' : 'open'), ['open', 'attention', 'kora', 'all'], 'open');
    const where = { open: "c.status IN ('new','drafted','approved','failed')", attention: "c.decision='needs_emmanuel' AND c.status IN ('new','drafted','failed')", kora: "c.replied_by='kora'", all: 'true' }[view];
    const ch = CHANNELS.includes(Q.channel) ? Q.channel : null; const post = int(Q.post_id); const words = str(String(Q.q || '').trim(), 100) || null;
    const from = isDay(Q.day) ? dayStart(Q.day) : null; const offset = Math.min(5000, int(Q.offset) || 0);
    const rows = await q(`SELECT c.*, p.platform AS post_platform, LEFT(p.body, 200) AS post_body, p.published_at AS post_published_at FROM kora_comments c LEFT JOIN kora_posts p ON p.id = c.post_id
      WHERE ${where} AND ($1::text IS NULL OR c.channel=$1) AND ($2::bigint IS NULL OR c.post_id=$2) AND ($3::bigint IS NULL OR (p.published_at >= $3 AND p.published_at < $3 + 86400000))
        AND ($4::text IS NULL OR strpos(lower(c.comment), lower($4)) > 0 OR strpos(lower(COALESCE(c.author,'')), lower($4)) > 0 OR strpos(lower(COALESCE(c.chosen,'')), lower($4)) > 0)
      ORDER BY c.id DESC LIMIT 61 OFFSET $5`, [ch, post, from, words, offset]);
    const att = await one(`SELECT count(*)::int AS n FROM kora_comments WHERE decision='needs_emmanuel' AND status IN ('new','drafted','failed')`);
    return { comments: rows.slice(0, 60), more: rows.length > 60, attention: att?.n || 0 };
  },
  'POST comments': async (req) => {
    const b = body(req); const text = str(b.comment, 3000) || '';
    if (text.trim().length < 2) throw Object.assign(new Error('Paste the comment first.'), { status: 400 });
    const r = await one(`INSERT INTO kora_comments (channel, post_id, post_ref, author, comment, context, status, source, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6,'new','admin',$7,$7) RETURNING id`,
      [pick(b.channel, CHANNELS, 'linkedin'), int(b.post_id), str(b.post_ref, 600), str(b.author, 120), text, str(b.context, 2000), now()]);
    return { id: r.id };
  },
  'PATCH comment': async (req) => {
    const b = body(req); const c = await one(`SELECT * FROM kora_comments WHERE id=$1`, [int(b.id)]); const t = now();
    if (!c) throw Object.assign(new Error('That comment no longer exists.'), { status: 404 });
    if (b.action === 'replied') await q(`UPDATE kora_comments SET status='replied', replied_by='emmanuel', chosen=COALESCE($2, chosen), updated_at=$3 WHERE id=$1`, [c.id, str(b.reply, 3000), t]);
    else if (b.action === 'skip') await q(`UPDATE kora_comments SET status='skipped', updated_at=$2 WHERE id=$1`, [c.id, t]);
    else if (b.action === 'redo') await q(`UPDATE kora_comments SET status='new', note=$2, error=NULL, updated_at=$3 WHERE id=$1`, [c.id, str(b.note, 1000), t]);
    else if (b.action === 'post') { // Facebook only: Kora posts this reply under the comment as the Page
      if (c.channel !== 'facebook' || !c.external_comment_id) throw Object.assign(new Error('Kora can only post replies on Facebook. Copy it and post it yourself.'), { status: 400 });
      const reply = str(b.reply, 3000) || ''; if (reply.trim().length < 2) throw Object.assign(new Error('Write the reply first.'), { status: 400 });
      await q(`UPDATE kora_comments SET status='approved', replied_by='emmanuel', chosen=$2, error=NULL, updated_at=$3 WHERE id=$1 AND status IN ('drafted','failed','new')`, [c.id, reply, t]);
    } else throw Object.assign(new Error('Unknown action'), { status: 400 });
    return { ok: true };
  },
  'GET lessons': async () => ({ lessons: await q(`SELECT * FROM kora_lessons ORDER BY (status='proposed') DESC, id DESC LIMIT 120`) }),
  'POST lessons': async (req) => { // a rule Emmanuel teaches Kora directly: approved at once
    const text = str(body(req).text, 1000) || ''; if (text.trim().length < 5) throw Object.assign(new Error('Write the rule first.'), { status: 400 });
    await q(`INSERT INTO kora_lessons (week, kind, text, status, created_at, decided_at, source) VALUES ($1,'rule',$2,'approved',$3,$3,'admin')`, [isoWeek(lagosDay()), text, now()]);
    return { ok: true };
  },
  'PATCH lesson': async (req) => {
    const b = body(req); const action = pick(b.action, ['approve', 'reject', 'retire'], null); if (!action) throw Object.assign(new Error('Unknown action'), { status: 400 });
    await q(`UPDATE kora_lessons SET status=$2, text=COALESCE($3, text), decided_at=$4 WHERE id=$1`, [int(b.id), action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'retired', str(b.text, 1000), now()]);
    return { ok: true };
  },
  'GET security': async () => ({ totp: !!(await secret('totp_secret')), workerToken: !!(await secret('worker_token_hash')) }),
};

// ── worker routes (Bearer token)
const worker = {
  'POST worker/sync': async (req) => {
    const b = body(req); const t = now(); const name = str(b.worker, 40) || 'agents';
    await q(`INSERT INTO kora_heartbeats (worker, at, version, info) VALUES ($1,$2,$3,$4) ON CONFLICT (worker) DO UPDATE SET at=$2, version=$3, info=$4`, [name, t, str(b.version, 40), JSON.stringify(b.info || {})]);
    for (const a of (Array.isArray(b.accounts) ? b.accounts : []).slice(0, 10)) {
      if (!PLATFORMS.includes(a.platform)) continue;
      await q(`INSERT INTO kora_accounts (platform, connected, handle, token_expires_at, last_checked, last_error, can_publish, can_read_metrics) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        ON CONFLICT (platform) DO UPDATE SET connected=$2, handle=$3, token_expires_at=$4, last_checked=$5, last_error=$6, can_publish=$7, can_read_metrics=$8`,
        [a.platform, !!a.connected, str(a.handle, 100), int(a.token_expires_at), t, str(a.last_error, 500), !!a.can_publish, !!a.can_read_metrics]);
    }
    const settings = await getSettings();
    // a post claimed more than 15 minutes ago with no answer is NOT retried (it may have gone out): a person decides
    const stuck = await q(`UPDATE kora_posts SET status='failed', error='No answer from the worker after it took this post. Check the platform before retrying, it may have been posted.', updated_at=$1 WHERE status='posting' AND claimed_at < $2 RETURNING id`, [t, t - 15 * 60e3]);
    for (const s of stuck) await log('error', 'publish', `#${s.id}: the worker took it but never answered`, null, 'kora');
    const commands = await q(`UPDATE kora_commands SET status='taken', taken_at=$1 WHERE id IN (SELECT id FROM kora_commands WHERE status='queued' ORDER BY id LIMIT 10) RETURNING id, command, args`, [t]);
    let due = [];
    if (!settings.paused) {
      const auto = PLATFORMS.filter(p => settings.platforms[p].enabled && settings.platforms[p].auto_publish);
      if (auto.length) due = await q(`UPDATE kora_posts SET status='posting', claimed_at=$1, updated_at=$1 WHERE id IN (SELECT id FROM kora_posts WHERE status='approved' AND platform = ANY($2) AND COALESCE(scheduled_for,0) <= $1 ORDER BY scheduled_for NULLS FIRST LIMIT 3) RETURNING id, platform, series, format, title, body, media`, [t, auto]);
    }
    const ideas = await q(`SELECT id, text, tags, series FROM kora_ideas WHERE used_at IS NULL ORDER BY id LIMIT 30`);
    const drafts = await one(`SELECT count(*)::int AS n FROM kora_posts WHERE status='draft'`);
    // what Kora wrote lately and how it did, so new drafts do not repeat and can learn from real numbers
    const recent = await q(`SELECT p.id, p.platform, p.series, p.format, p.status, LEFT(p.body, 400) AS body, p.created_at, p.published_at, p.scheduled_for, p.approved_via, p.source, p.helped,
        m.impressions, COALESCE(m.reactions,0)+COALESCE(m.comments,0)+COALESCE(m.shares,0)+COALESCE(m.saves,0) AS engagements, m.post_id IS NOT NULL AS has_numbers
      FROM kora_posts p LEFT JOIN LATERAL (SELECT * FROM kora_metrics WHERE post_id=p.id ORDER BY captured_at DESC LIMIT 1) m ON true
      WHERE p.created_at > $1 ORDER BY p.id DESC LIMIT 40`, [t - 45 * 86400e3]);
    const today = lagosDay(t); const month = today.slice(0, 7);
    const nextMonth = addDays(month + '-28', 7).slice(0, 7);
    const plans = await q(`SELECT month, status, notes FROM kora_plans WHERE month = ANY($1)`, [[month, nextMonth]]);
    const has = (m) => plans.some((p) => p.month === m);
    const needPlan = !has(month) ? month : Number(today.slice(8)) >= 24 && !has(nextMonth) ? nextMonth : null;
    const planItems = await q(`SELECT * FROM kora_plan_items WHERE status='planned' AND day >= $1 AND day <= $2 ORDER BY day, slot_time NULLS LAST, id LIMIT 60`, [addDays(today, -1), addDays(today, 7)]);
    const scriptItems = await q(`SELECT i.id, i.day, i.platform, i.series, i.topic, i.why, p.status AS plan_status FROM kora_plan_items i JOIN kora_plans p ON p.month = i.month
      WHERE i.status='planned' AND i.format='video' AND NOT i.trending AND i.script IS NULL AND i.day >= $1 ORDER BY i.day, i.id LIMIT 12`, [today]);
    const comments = await q(`SELECT c.*, LEFT(p.body, 1200) AS post_body FROM kora_comments c LEFT JOIN kora_posts p ON p.id = c.post_id WHERE c.status='new' ORDER BY c.id LIMIT 5`);
    const fbReplies = await q(`SELECT id, external_comment_id, chosen, replied_by, author, LEFT(comment, 300) AS comment FROM kora_comments WHERE status='approved' AND channel='facebook' AND external_comment_id IS NOT NULL ORDER BY id LIMIT 5`);
    const lessons = await q(`SELECT kind, text FROM kora_lessons WHERE status='approved' ORDER BY id DESC LIMIT 40`);
    const tracked = await q(`SELECT id, platform, external_id, published_at FROM kora_posts WHERE status='published' AND external_id IS NOT NULL AND platform IN ('facebook','x','youtube') AND published_at > $1 ORDER BY id DESC LIMIT 40`, [t - 30 * 86400e3]);
    // when the next approved post is due, so the worker (which checks in every 20 minutes to let the database sleep) wakes for it
    const nd = await one(`SELECT MIN(scheduled_for) AS t FROM kora_posts WHERE status='approved' AND scheduled_for > $1`, [t]);
    return { settings, commands, due, ideas, recent, nextDue: nd?.t ? Number(nd.t) : null, waitingDrafts: drafts?.n || 0, now: t, today, week: isoWeek(today), needPlan, plans, planItems, scriptItems, comments, fbReplies, lessons, tracked };
  },
  'POST worker/drafts': async (req) => {
    const list = (Array.isArray(body(req).drafts) ? body(req).drafts : []).slice(0, 20); const ids = []; const t = now();
    for (const d of list) {
      const when = int(d.scheduled_for) > t ? int(d.scheduled_for) : null; const item = int(d.plan_item_id);
      const r = await one(`INSERT INTO kora_posts (platform, series, format, title, body, original_body, media, status, note, scheduled_for, plan_item_id, source, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$5,$6,'draft',$7,$8,$9,'kora',$10,$10) RETURNING id`,
        [pick(d.platform, PLATFORMS, 'linkedin'), pick(d.series, SERIES, 'other'), pick(d.format, FORMATS, 'text'), str(d.title, 200), str(d.body, 6000) || '', JSON.stringify(Array.isArray(d.media) ? d.media.slice(0, 10) : []), str(d.note, 500), when, item, t]);
      ids.push(r.id);
      if (item) await q(`UPDATE kora_plan_items SET status='drafted', post_id=$2, updated_at=$3 WHERE id=$1`, [item, r.id, t]);
      if (int(d.idea_id)) await q(`UPDATE kora_ideas SET used_at=$2, used_post_id=$3 WHERE id=$1`, [int(d.idea_id), t, r.id]);
    }
    if (ids.length) await log('info', 'drafts', `${ids.length} new draft(s) waiting for approval`, { ids }, 'kora');
    return { ids };
  },
  'POST worker/result': async (req) => {
    const b = body(req); const id = int(b.id); const t = now();
    if (b.ok) await q(`UPDATE kora_posts SET status='published', published_at=$2, external_id=$3, external_url=$4, error=NULL, updated_at=$2 WHERE id=$1 AND status='posting'`, [id, t, str(b.external_id, 200), str(b.external_url, 500)]);
    else await q(`UPDATE kora_posts SET status='failed', error=$2, updated_at=$3 WHERE id=$1 AND status='posting'`, [id, str(b.error, 1000) || 'Failed', t]);
    await log(b.ok ? 'info' : 'error', 'publish', b.ok ? `#${id} published` : `#${id} failed: ${str(b.error, 300)}`, null, 'kora');
    return { ok: true };
  },
  'POST worker/metrics': async (req) => {
    const t = now();
    for (const m of (Array.isArray(body(req).metrics) ? body(req).metrics : []).slice(0, 200))
      await q(`INSERT INTO kora_metrics (post_id, captured_at, impressions, reactions, comments, shares, clicks, saves, video_views, source, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'kora',$2)`,
        [int(m.post_id), t, int(m.impressions), int(m.reactions), int(m.comments), int(m.shares), int(m.clicks), int(m.saves), int(m.video_views)]);
    for (const f of (Array.isArray(body(req).followers) ? body(req).followers : []).slice(0, 10))
      if (PLATFORMS.includes(f.platform) && int(f.count) != null) await q(`INSERT INTO kora_followers (platform, at, count, source) VALUES ($1,$2,$3,'kora')`, [f.platform, t, int(f.count)]);
    return { ok: true };
  },
  'POST worker/logs': async (req) => {
    for (const l of (Array.isArray(body(req).logs) ? body(req).logs : []).slice(0, 100))
      await q(`INSERT INTO kora_logs (at, level, scope, message, data, source) VALUES ($1,$2,$3,$4,$5,'kora')`, [int(l.at) || now(), pick(l.level, ['info', 'warn', 'error'], 'info'), str(l.scope, 40) || 'kora', str(l.message, 2000) || '', l.data ? JSON.stringify(l.data).slice(0, 8000) : null]);
    return { ok: true };
  },
  'POST worker/media': async (req) => { // a rendered image or video, kept so it can be previewed in the control room
    const b = body(req); const mime = pick(b.mime, MEDIA_MIME, null); const data = String(b.data || '');
    if (!mime || !/^[A-Za-z0-9+/=]+$/.test(data)) throw Object.assign(new Error('Bad media'), { status: 400 });
    const bytes = Math.floor(data.length * 3 / 4); if (bytes > 3.2e6) throw Object.assign(new Error('Too large for a preview'), { status: 413 });
    const r = await one(`INSERT INTO kora_media (kind, mime, bytes, data, created_at) VALUES ($1,$2,$3,$4,$5) RETURNING id`, [mime.startsWith('video') ? 'video' : 'image', mime, bytes, data, now()]);
    return { id: r.id, url: `/api/kora/media?id=${r.id}` };
  },
  'POST worker/decision': async (req) => { // Emmanuel approved, skipped or rewrote a draft from Telegram
    const b = body(req); const action = pick(b.action, ['approve', 'skip', 'edit'], null); const id = int(b.id);
    if (!action || !id) throw Object.assign(new Error('Bad decision'), { status: 400 });
    const out = await admin['PATCH post']({ body: { id, action, body: action === 'edit' ? b.body : undefined } });
    if (action === 'approve') await q(`UPDATE kora_posts SET approved_via='telegram' WHERE id=$1`, [id]);
    return out;
  },
  'POST worker/waiting': async (req) => { // drafts waiting for approval (all, or the ids asked for), for Telegram and for visuals
    const ids = (Array.isArray(body(req).ids) ? body(req).ids : []).map(int).filter(Boolean).slice(0, 20);
    return { posts: await q(`SELECT id, platform, series, format, title, body, note, media, status FROM kora_posts WHERE ${ids.length ? 'id = ANY($1)' : "status='draft' AND $1::bigint[] IS NOT NULL"} ORDER BY id LIMIT 20`, [ids]) };
  },
  'POST worker/post-media': async (req) => { // a visual added to an existing draft
    const b = body(req); const id = int(b.id);
    const r = await one(`UPDATE kora_posts SET format=$2, media=$3, updated_at=$4 WHERE id=$1 AND status IN ('draft','approved','failed') RETURNING id`,
      [id, pick(b.format, FORMATS, 'image'), JSON.stringify(Array.isArray(b.media) ? b.media.slice(0, 10) : []), now()]);
    if (!r) throw Object.assign(new Error('That post can no longer change.'), { status: 409 });
    await log('info', 'media', `#${id} now has a ${b.format}`, null, 'kora'); return { ok: true };
  },
  'POST worker/plan': async (req) => { // Kora's plan for a month: replaces its own undrafted items from today on; keeps past, drafted and Emmanuel's own
    const b = body(req); const month = isMonth(b.month) ? b.month : null; if (!month) throw Object.assign(new Error('Bad month'), { status: 400 });
    const t = now(); const today = lagosDay(t);
    await q(`INSERT INTO kora_plans (month, status, thinking, summary, created_at, updated_at) VALUES ($1,'proposed',$2,$3,$4,$4)
      ON CONFLICT (month) DO UPDATE SET status='proposed', thinking=$2, summary=$3, updated_at=$4, approved_at=NULL`, [month, str(b.thinking, 12000), JSON.stringify(b.summary || {}), t]);
    await q(`UPDATE kora_plan_items SET status='dropped', updated_at=$3 WHERE month=$1 AND status='planned' AND source='kora' AND day >= $2`, [month, today, t]);
    let n = 0;
    for (const it of (Array.isArray(b.items) ? b.items : []).slice(0, 120)) {
      if (!isDay(it.day) || it.day.slice(0, 7) !== month || it.day < today) continue;
      await q(`INSERT INTO kora_plan_items (month, day, slot_time, platform, series, format, topic, why, key_day, trending, status, source, created_at, updated_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'planned','kora',$11,$11)`,
        [month, it.day, /^\d{2}:\d{2}$/.test(it.slot_time || '') ? it.slot_time : null, pick(it.platform, PLATFORMS, 'linkedin'), pick(it.series, SERIES, 'other'), pick(it.format, FORMATS, 'text'), str(it.topic, 600) || '', str(it.why, 600), str(it.key_day, 200), !!it.trending, t]);
      n++;
    }
    await log('info', 'plan', `Kora planned ${month}: ${n} posts. Waiting for your look in Calendar.`, null, 'kora');
    return { ok: true, items: n };
  },
  'POST worker/scripts': async (req) => { // the scripts of planned videos, written ahead so he can record them
    let n = 0;
    for (const s of (Array.isArray(body(req).items) ? body(req).items : []).slice(0, 20)) {
      const json = s.script && typeof s.script === 'object' ? JSON.stringify(s.script) : ''; if (!json || json.length > 12000) continue;
      const r = await one(`UPDATE kora_plan_items SET script=$2, updated_at=$3 WHERE id=$1 AND status='planned' AND format='video' RETURNING id`, [int(s.id), json, now()]); if (r) n++;
    }
    return { ok: true, saved: n };
  },
  'POST worker/voice-targets': async () => ({ // what a voice note can be for: planned videos with a script, video drafts
    items: await q(`SELECT id, day, platform, series, topic, script FROM kora_plan_items WHERE status='planned' AND format='video' AND script IS NOT NULL AND day >= $1 ORDER BY day, id LIMIT 20`, [lagosDay()]),
    posts: await q(`SELECT id, platform, title FROM kora_posts WHERE status IN ('draft','approved') AND format='video' ORDER BY id DESC LIMIT 8`),
  }),
  'POST worker/radar': async (req) => { // news and trends: the plan's radar, and stories for its trending slots
    const b = body(req); if (!isMonth(b.month)) throw Object.assign(new Error('Bad month'), { status: 400 }); const t = now();
    await q(`UPDATE kora_plans SET summary = COALESCE(summary, '{}'::jsonb) || $2::jsonb, updated_at=$3 WHERE month=$1`, [b.month, JSON.stringify({ radar: (Array.isArray(b.radar) ? b.radar : []).slice(0, 8), radar_at: t }), t]);
    for (const f of (Array.isArray(b.fills) ? b.fills : []).slice(0, 20)) if (str(f.topic, 600)) await q(`UPDATE kora_plan_items SET topic=$2, why=$3, updated_at=$4 WHERE id=$1 AND status='planned' AND trending AND source='kora'`, [int(f.item_id), str(f.topic, 600), str(f.why, 600), t]);
    return { ok: true };
  },
  'POST worker/helped': async (req) => { await admin['PATCH post']({ body: { id: body(req).id, action: 'helped', text: body(req).text } }); return { ok: true }; },
  'POST worker/review-data': async () => { // the last 4 weeks, for the weekly self-review and the monthly plan
    const since = now() - 28 * 86400e3;
    const posts = await q(`SELECT p.id, p.platform, p.series, p.format, p.status, p.approved_via, p.source, p.helped, LEFT(p.body, 700) AS body, LEFT(p.original_body, 700) AS original_body,
        p.created_at, p.published_at, m.impressions, m.reactions, m.comments, m.shares, m.clicks, m.saves, m.video_views, ${VOICE_KIND}
      FROM kora_posts p LEFT JOIN LATERAL (SELECT * FROM kora_metrics WHERE post_id=p.id ORDER BY captured_at DESC LIMIT 1) m ON true
      WHERE p.created_at > $1 ORDER BY p.id DESC LIMIT 120`, [since]);
    const comments = await q(`SELECT channel, status, LEFT(comment, 300) AS comment, LEFT(chosen, 300) AS chosen FROM kora_comments WHERE created_at > $1 ORDER BY id DESC LIMIT 40`, [since]);
    const followers = await q(`SELECT DISTINCT ON (platform) platform, count, at FROM kora_followers ORDER BY platform, at DESC`);
    const lessons = await q(`SELECT kind, text, status FROM kora_lessons ORDER BY id DESC LIMIT 60`);
    return { posts, comments, followers, lessons };
  },
  'POST worker/lessons': async (req) => {
    const b = body(req); const week = /^\d{4}-W\d{2}$/.test(b.week || '') ? b.week : isoWeek(lagosDay()); const t = now(); let n = 0;
    for (const l of (Array.isArray(b.lessons) ? b.lessons : []).slice(0, 10)) {
      const text = str(l.text, 1000); if (!text) continue;
      await q(`INSERT INTO kora_lessons (week, kind, text, evidence, status, created_at) VALUES ($1,$2,$3,$4,$5,$6)`,
        [week, pick(l.kind, ['lesson', 'rule'], 'lesson'), text, str(l.evidence, 1000), l.kind === 'rule' ? 'proposed' : 'approved', t]); n++;
    }
    await log('info', 'review', `Weekly review ${week}: ${n} lesson(s)${n ? ', proposed rules wait for you in Learning' : ''}`, null, 'kora');
    return { ok: true };
  },
  'POST worker/comment-replies': async (req) => {
    // Kora's call on a comment: reply (auto_text = the reply Kora posts herself, Facebook only), needs_emmanuel (waits for him, with
    // the reason in attention), no_reply (spam, abuse; skip = close it). Without a decision it waits for him as before.
    const b = body(req); const id = int(b.id); const t = now();
    const decision = pick(b.decision, ['reply', 'needs_emmanuel', 'no_reply'], null), auto = str(b.auto_text, 3000) || null;
    const status = auto ? 'approved' : decision === 'no_reply' && b.skip ? 'skipped' : 'drafted';
    if (b.error) await q(`UPDATE kora_comments SET status='failed', error=$2, updated_at=$3 WHERE id=$1`, [id, str(b.error, 500), t]);
    else await q(`UPDATE kora_comments SET status=$6, replies=$2, comment=COALESCE(NULLIF($3,''), comment), author=COALESCE($4, author), error=NULL, updated_at=$5,
        decision=$7, attention=$8, chosen=COALESCE($9, chosen), replied_by=CASE WHEN $10 THEN 'kora' ELSE replied_by END WHERE id=$1`,
      [id, JSON.stringify((Array.isArray(b.replies) ? b.replies : []).slice(0, 4)), str(b.comment, 3000) || '', str(b.author, 120), t, status, decision, str(b.attention, 500), auto, status !== 'drafted']);
    return { ok: true, status };
  },
  'POST worker/comment-new': async (req) => { // a comment that reached Kora by Telegram (text or screenshot), already answered
    const b = body(req); const t = now();
    const r = await one(`INSERT INTO kora_comments (channel, author, comment, context, replies, status, source, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,'drafted','telegram',$6,$6) RETURNING id`,
      [pick(b.channel, CHANNELS, 'other'), str(b.author, 120), str(b.comment, 3000) || '(from a screenshot)', str(b.context, 2000), JSON.stringify((Array.isArray(b.replies) ? b.replies : []).slice(0, 4)), t]);
    return { id: r.id };
  },
  'POST worker/comments-found': async (req) => { // new comments on Kora's Facebook posts
    const t = now(); const ids = [];
    for (const c of (Array.isArray(body(req).comments) ? body(req).comments : []).slice(0, 50)) {
      if (!c.external_comment_id) continue;
      const r = await one(`INSERT INTO kora_comments (channel, post_id, author, comment, external_comment_id, status, source, created_at, updated_at) VALUES ('facebook',$1,$2,$3,$4,'new','kora',$5,$5)
        ON CONFLICT (external_comment_id) DO NOTHING RETURNING id`, [int(c.post_id), str(c.author, 120), str(c.comment, 3000) || '', str(c.external_comment_id, 200), t]);
      if (r) ids.push(r.id);
    }
    if (ids.length) await log('info', 'comments', `${ids.length} new Facebook comment(s)`, { ids }, 'kora');
    return { ids };
  },
  'POST worker/comment-decision': async (req) => { // from Telegram: post option n, or his own text, or skip
    const b = body(req); const c = await one(`SELECT * FROM kora_comments WHERE id=$1`, [int(b.id)]); const t = now();
    if (!c) throw Object.assign(new Error('That comment no longer exists.'), { status: 404 });
    if (b.action === 'skip') { await q(`UPDATE kora_comments SET status='skipped', updated_at=$2 WHERE id=$1`, [c.id, t]); return { ok: true, status: 'skipped' }; }
    const text = b.action === 'custom' ? str(b.text, 3000) : (c.replies || [])[int(b.n)]?.text;
    if (!text) throw Object.assign(new Error('No such reply option.'), { status: 400 });
    const fb = c.channel === 'facebook' && c.external_comment_id;
    await q(`UPDATE kora_comments SET status=$2, chosen=$3, replied_by='emmanuel', updated_at=$4 WHERE id=$1`, [c.id, fb ? 'approved' : 'replied', text, t]);
    return { ok: true, status: fb ? 'approved' : 'replied', text };
  },
  'POST worker/comment-posted': async (req) => {
    const b = body(req); const t = now();
    await q(`UPDATE kora_comments SET status=$2, external_reply_id=$3, error=$4, updated_at=$5 WHERE id=$1`, [int(b.id), b.ok ? 'posted' : 'failed', str(b.external_reply_id, 200), b.ok ? null : str(b.error, 500), t]);
    return { ok: true };
  },
  'POST worker/command': async (req) => {
    const b = body(req); await q(`UPDATE kora_commands SET status=$2, result=$3, done_at=$4, args = CASE WHEN command = 'tiktok_connect' THEN '{}'::jsonb ELSE args END WHERE id=$1`, [int(b.id), b.ok ? 'done' : 'failed', str(b.result, 1000), now()]); // the TikTok code is not kept
    return { ok: true };
  },
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Robots-Tag', 'noindex');
  const route = String(req.query.route || '').replace(/^\/+|\/+$/g, '');
  const key = `${req.method} ${route}`;
  try {
    await ensure();
    if (key === 'GET state') {
      const hasPw = !!(await secret('password_hash'));
      return res.json({ agent: AGENT, setup: !hasPw, setupAllowed: !hasPw && !!process.env.KORA_SETUP_CODE, authed: hasPw && (await authed(req)), totp: !!(await secret('totp_secret')) });
    }
    if (key === 'POST setup') {
      if (await secret('password_hash')) return res.status(409).json({ error: 'Already set up. Sign in.' });
      const ip = ipOf(req); if (await tooManyFails(ip)) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
      const b = body(req);
      if (!process.env.KORA_SETUP_CODE || !eq(sha(b.code || ''), sha(process.env.KORA_SETUP_CODE))) { await noteAttempt(ip, false); return res.status(403).json({ error: 'That setup code is wrong.' }); }
      if (String(b.password || '').length < 12) return res.status(400).json({ error: 'Use at least 12 characters.' });
      await setSecret('password_hash', hashPassword(String(b.password))); await setSecret('pw_version', String(now()));
      await noteAttempt(ip, true); await makeSession(res); await log('warn', 'security', 'Admin password set (first setup)');
      return res.json({ ok: true });
    }
    if (key === 'POST login') {
      const ip = ipOf(req); if (await tooManyFails(ip)) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
      const b = body(req); const stored = await secret('password_hash');
      if (!stored || !checkPassword(String(b.password || ''), stored)) { await noteAttempt(ip, false); return res.status(401).json({ error: 'Wrong password.' }); }
      const ts = await secret('totp_secret');
      if (ts && !totpOk(ts, b.code)) { await noteAttempt(ip, false); return res.status(401).json({ error: b.code ? 'That code did not match.' : 'Enter the 6-digit code from your authenticator app.', needCode: true }); }
      await noteAttempt(ip, true); await makeSession(res); await log('info', 'security', 'Signed in');
      return res.json({ ok: true });
    }
    if (key === 'POST logout') { clearSession(res); return res.json({ ok: true }); }

    if (key === 'GET media' || key === 'GET worker/media') {
      const okWorker = key === 'GET worker/media' && await (async () => { const h = await secret('worker_token_hash'); const tok = String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''); return !!(h && tok && eq(sha(tok), h)); })();
      if (!okWorker && !(await authed(req))) return res.status(401).json({ error: 'Signed out', signedOut: true });
      const m = await one(`SELECT mime, data FROM kora_media WHERE id=$1`, [int(req.query.id)]);
      if (!m) return res.status(404).json({ error: 'No such media' });
      res.setHeader('Content-Type', m.mime); res.setHeader('Cache-Control', 'private, max-age=86400');
      return res.status(200).send(Buffer.from(m.data, 'base64'));
    }
    if (route.startsWith('worker/')) {
      const h = await secret('worker_token_hash'); const tok = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      if (!h || !tok || !eq(sha(tok), h)) return res.status(401).json({ error: 'Bad worker token' });
      const fn = worker[key]; if (!fn) return res.status(404).json({ error: 'No such route' });
      return res.json(await fn(req, res));
    }

    const fn = admin[key]; if (!fn) return res.status(404).json({ error: 'No such route' });
    if (!(await authed(req))) return res.status(401).json({ error: 'Signed out', signedOut: true });
    if (req.method !== 'GET' && req.headers['x-kora'] !== '1') return res.status(403).json({ error: 'Missing header' }); // blocks cross-site form posts
    return res.json(await fn(req, res));
  } catch (e) {
    const status = e.status || 500;
    if (status >= 500) console.error('[kora]', key, e.message);
    return res.status(status).json({ error: status >= 500 ? (e.status === 503 ? e.message : 'Something went wrong. Check Logs.') : e.message });
  }
};
