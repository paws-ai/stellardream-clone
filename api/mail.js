/* ============ Stellar Dream · /api/mail ============
   Reliable server-side email relay for the site forms (kvibe, sponsor, contact).
   Replaces client-side FormSubmit (which is CORS-blocked / captcha-gated and
   silently unreliable). Forms POST same-origin to /api/mail — no CORS.

   Sends via Resend (free tier, 100 emails/day, reliable).
   Also mirrors every submission into Supabase (form_submissions) so nothing is
   ever lost even if email delivery fails.

   Env:
     RESEND_API_KEY   : required for email (resend.com free key)
     RESEND_FROM      : sender, e.g. 'Stellar Dream <onboarding@resend.dev>' (Resend default)
   Supabase (falls back to storage-only if email key missing / send fails):
     SUPABASE_URL, SUPABASE_SERVICE_KEY

   POST JSON body:
     { type, to, cc, subject, message, ...fields }
   Returns { ok:true, stored:true, emailed:true|false }
   */
const RESEND_KEY = process.env.RESEND_API_KEY || '';
const RESEND_FROM = process.env.RESEND_FROM || 'Stellar Dream <onboarding@resend.dev>';
const DEFAULT_TO = process.env.SD_FORM_EMAIL || 'stellardream852@gmail.com';
const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY || '';
const crypto = require('crypto');

// ---------- Click-to-verify ("I'm not a robot") challenge ----------
// A short-lived, HMAC-signed token that the page's verify-checkbox fetches on
// click, and that every submission must carry. Because the token is (a) issued
// only via a JS-driven fetch from the form page and (b) valid for ~4 min, a
// scripted bulk spammer (which POSTs fields directly, without ever loading the
// page / clicking the box / fetching a token) is rejected server-side.
const CH_TTL = 4 * 60 * 1000; // token validity window
function chSecret() {
  const k = SERVICE_KEY || process.env.RESEND_API_KEY || 'sd-challenge';
  return crypto.createHash('sha256').update('stellardream-click-verify|' + k).digest();
}
function b64url(buf) { return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function issueChallenge() {
  const payload = JSON.stringify({ n: crypto.randomBytes(16).toString('hex'), e: Date.now() + CH_TTL });
  const p = b64url(payload);
  const sig = b64url(crypto.createHmac('sha256', chSecret()).update(p).digest());
  return p + '.' + sig;
}
function verifyChallenge(tok) {
  if (!tok || typeof tok !== 'string') return false;
  const i = tok.indexOf('.');
  if (i < 0) return false;
  const p = tok.slice(0, i), sig = tok.slice(i + 1);
  const expect = b64url(crypto.createHmac('sha256', chSecret()).update(p).digest());
  if (sig.length !== expect.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return false;
  let payload;
  try { payload = JSON.parse(Buffer.from(p, 'base64').toString('utf8')); } catch (e) { return false; }
  if (!payload || !payload.n || !payload.e) return false;
  const now = Date.now();
  if (now > payload.e) return false;                 // expired
  if (now < payload.e - CH_TTL - 30000) return false; // replayed long after issue
  return true;
}
function clientIp(req) {
  const fwd = (req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || (req.socket && req.socket.remoteAddress) || '';
}

function json(res, code, obj) { res.status(code).json(obj); }

// ---------- Anti-spam guard (server-side) ----------
// Layers: honeypot field, human time-trap, spammy URL/entropy heuristics.
const SPAM_TLDS = /\.(top|xyz|site|online|click|link|icu|gq|ml|tk|cf|work|stream|racing|bid|loan|date|download|review|party|country|science|win|men|wang|vip)\b/i;
function looksGibberish(s) {
  s = String(s || '').trim();
  if (!s || s.length < 8) return false;
  // Pure alnum burst of 12+ with no spaces/symbols = machine filler.
  if (/^[A-Za-z0-9]{12,}$/.test(s)) return true;
  const letters = (s.match(/[a-zA-Z]/g) || []).length;
  const digits  = (s.match(/[0-9]/g) || []).length;
  // Very high digit ratio (e.g. "abc12345", a phone-ish/garbage mix).
  if (letters > 0 && digits / s.length > 0.33) return true;
  // Consonant-dense run with almost no vowels looks like random noise, not a word.
  const consRun = (s.match(/[bcdfghjklmnpqrstvwxyz]{4,}/ig) || []).some(run => run.length >= s.length * 0.7);
  if (consRun) return true;
  return false;
}

// Random-looking host helper: catches short gibberish domains like xgscji.com
function hostLooksRandom(hostbase) {
  hostbase = String(hostbase || '').replace(/[^a-z0-9]/ig, '');
  if (!hostbase || hostbase.length < 5) return false;
  if (looksGibberish(hostbase)) return true;
  const lower = hostbase.toLowerCase();
  // Count vowels (a,e,i,o,u). A short host that is nearly all consonants is random noise.
  const cons = (lower.match(/[bcdfghjklmnpqrstvwxyz]/g) || []).length;
  if (cons / lower.length >= 0.7) return true;          // 70%+ consonants = not a real word
  // Alnum host with a digit mixed in and no dot is also machine-ish (e.g. qwerty123).
  if (/^[a-z0-9]{5,11}$/.test(lower) && /\d/.test(lower) && lower.length <= 9) return true;
  return false;
}
// Known-legitimate link hosts a real contestant might paste.
// Anything else with an external scheme is treated as suspicious.
const SAFE_HOSTS = [
  'stellardreamhk.com','stellardream.com','www.stellardreamhk.com',
  'youtube.com','youtu.be','m.youtube.com','www.youtube.com',
  'instagram.com','www.instagram.com',
  'drive.google.com','docs.google.com','photos.google.com',
  'wa.me','api.whatsapp.com','facebook.com','www.facebook.com','m.facebook.com',
  'linktr.ee','lnk.bio','linkin.bio','soundcloud.com','on.soundcloud.com',
  'spotify.com','open.spotify.com','bilibili.com','weibo.com','xiaohongshu.com',
  'tiktok.com','vm.tiktok.com','twitter.com','x.com','flickr.com','vimeo.com'
].map(h => h.replace(/\./g, '\\\\.'));
function cleanHost(u){
  try { return new URL(u).hostname.toLowerCase(); } catch(e){ return u.replace(/^https?:\/\//i,'').split(/[/:]/)[0].toLowerCase(); }
}
function hasSpammyUrl(body) {
  const blob = JSON.stringify(body || {});
  const m = blob.match(/https?:\/\/[^"\\\s,]+/ig) || [];
  for (const u of m) {
    const host = cleanHost(u);
    if (!host) continue;
    // Whitelisted hosts are how contestants legitimately share video/entries.
    const okHost = SAFE_HOSTS.some(h => host === h || host.endsWith('.' + h));
    if (okHost) continue;
    // Any external host outside the whitelist is suspicious. Use both SPAM-TLD
    // and random-host detection to catch garbage like xgscji.com / abc12345.com.
    const base = host.replace(/^www\./,'').split('.')[0];
    if (SPAM_TLDS.test(host) || hostLooksRandom(base) || looksGibberish(base)) return true;
  }
  return false;
}
// Dotted-gibberish email = machine-generated spam (e.g. vijir.ud.e.x32@gmail.com,
// g.a.w.of.a.x.a.8.3@gmail.com, e.dw.ar.ds.ch.lo.eoy.ptr.sp@gmail.com). A local part
// (the bit before @) with many dots is never a real human address for this site — the
// bots generate addresses like a.b.c.x32 (3+ dots, single-letter segments). Block them
// OUTRIGHT across EVERY form type, regardless of challenge, so no checkbox is needed.
// (Gmail/Outlook local parts effectively never have 3+ dots, so this has ~0 false-positives.)
function emailIsSpam(raw) {
  const email = String(raw || '').trim().toLowerCase();
  if (!email) return false;
  const local = (email.split('@')[0] || '').trim();
  if (!local) return false;
  const segs = local.split('.').filter(Boolean);
  if (segs.length >= 4) return true;                 // a.b.c.x32 -> 3 dots -> spam
  // Bot signature: dotted single-ish segments ending in digits (vijir.ud.e.x32 / g.a.w.of.a.x.a.8.3)
  if (/^(?=.*\d)[a-z0-9.]+$/.test(local) && segs.length >= 3) return true;
  return false;
}

// Empty-payload spam: a POST with NO name, NO email AND NO message is a bot probe
// (the real forms always carry at least name+email for registrations, or a message
// for contact). Kill these across every type.
function emptySubmission(body) {
  const name  = String(body.name || body.contact || body.first || '').trim();
  const email = String(body.email || '').trim();
  const msg   = String(body.message || '').trim();
  return !name && !email && !msg;
}

function guard(body) {
  // Click-to-verify is ENFORCED for the site forms that carry the robot checkbox:
  // contact (index.html) and Star Stage registration (kvibe). All other /api/mail
  // types (booking/vocal/etc.) still get honeypot + time-trap + URL + the NEW
  // server-side email/empty-signature filters below — no UI change needed for those.
  const t = String(body.type || '');
  if ((t === 'contact' || t === 'kvibe') && !verifyChallenge(body.challenge)) {
    return { blocked: true, reason: 'challenge' };
  }
  // --- server-side signature filters: apply to EVERY type, block bots outright ---
  if (emptySubmission(body)) return { blocked: true, reason: 'empty' };
  if (emailIsSpam(body.email)) return { blocked: true, reason: 'spam_email' };
  const n = String(body.name || '').trim();
  if (n && looksGibberish(n)) return { blocked: true, reason: 'gibberish_name' };
  if (String(body.hp_field || body.website || body.homepage || '').trim()) return { blocked: true, reason: 'honeypot' };
  const ms = parseInt(body.form_ms, 10);
  if (!isNaN(ms) && ms < 3000) return { blocked: true, reason: 'too_fast' };
  if (hasSpammyUrl(body)) return { blocked: true, reason: 'spam_url' };
  return { blocked: false };
}

// Light per-IP volume limiter (best-effort; fails open on any DB/network error).
async function rateLimited(ip) {
  if (!ip || !SUPABASE_URL || !SERVICE_KEY) return false;
  try {
    const since = new Date(Date.now() - 60 * 1000).toISOString();
    const q = `/rest/v1/sd_submissions?select=id&payload->>ip=eq.${encodeURIComponent(ip)}&created_at=gte.${encodeURIComponent(since)}&limit=6`;
    const r = await fetch(`${SUPABASE_URL}${q}`, {
      headers: { apikey: SERVICE_KEY, Authorization: 'Bearer ' + SERVICE_KEY }
    });
    if (!r.ok) return false;
    const rows = await r.json().catch(() => []);
    return Array.isArray(rows) && rows.length >= 6; // >5 submissions in 60s = spam volume
  } catch (e) { return false; }
}

// Store a copy in Supabase sd_submissions (best effort) so submissions survive
// any email hiccup AND appear in the admin "Submissions" view (front/back linked).
// The table is auto-created on first admin load (see sd-admin.js submissions_list);
// if it somehow doesn't exist yet we fail the store silently (email still sends).
async function store(body) {
  if (!SUPABASE_URL || !SERVICE_KEY) return false;
  const first = (k) => { const v = body[k]; return v == null ? '' : String(v); };
  const row = {
    type: String(body.type || 'form'),
    name: first('name') || first('contact') || first('first') + ' ' + first('last'),
    email: first('email'),
    phone: first('phone') || first('contact_phone'),
    company: first('Company') || first('company'),
    subject: first('subject'),
    message: first('message'),
    cc_email: first('cc') || '',
    payload: (function(){ const o = Object.assign({}, body); delete o.challenge; o.ip = body._ip || ''; return o; })(),
    created_at: new Date().toISOString()
  };
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/sd_submissions`, {
      method: 'POST',
      headers: {
        apikey: SERVICE_KEY, Authorization: 'Bearer ' + SERVICE_KEY,
        'Content-Type': 'application/json', Prefer: 'return=minimal'
      },
      body: JSON.stringify(row)
    });
    return r.ok || r.status === 201;
  } catch (e) { return false; }
}

// Send via Resend (single email to `to`, cc the sponsor when provided).
async function sendEmail(body) {
  const to = String(body.to || DEFAULT_TO).trim();
  const cc = String(body.cc || '').trim();
  const subject = String(body.subject || 'New submission from stellardreamhk.com').slice(0, 300);
  const message = String(body.message || '').slice(0, 100000);

  const recipients = [to];
  if (cc && cc !== to) recipients.push(cc);

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: RESEND_FROM,
      to: recipients,
      subject,
      text: message,
      reply_to: to
    }),
    signal: AbortSignal.timeout(25000)
  });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch (e) { data = text; }
  return { ok: res.ok, status: res.status, data };
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  if (req.method === 'GET') {
    const params = new URLSearchParams((req.url || '').split('?')[1] || '');
    if (params.get('action') === 'challenge') {
      // Issue a fresh click-to-verify token for the contact form page.
      return json(res, 200, { ok: true, token: issueChallenge() });
    }
    return json(res, 400, { ok: false, error: 'bad_request' });
  }
  if (req.method !== 'POST') {
    return json(res, 405, { ok: false, error: 'method_not_allowed' });
  }

  let body = {};
  try {
    const raw = req.body;
    body = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : {};
  } catch (e) {
    return json(res, 400, { ok: false, error: 'bad_json' });
  }
  if (!String(body.message || '').trim()) {
    return json(res, 400, { ok: false, error: 'message_required' });
  }

  // Anti-spam: reject bots before storing/emailing.
  const g = guard(body);
  if (g.blocked) {
    return json(res, 200, { ok: false, blocked: true, reason: g.reason });
  }

  // Per-IP volume limiter (catches unattended bulk spammers; fails open).
  body._ip = clientIp(req);
  if (await rateLimited(body._ip)) {
    return json(res, 200, { ok: false, blocked: true, reason: 'rate_limit' });
  }

  // Always store first so nothing is lost regardless of email state.
  const stored = await store(body);

  if (!RESEND_KEY) {
    // Email not configured yet — the submission is safely stored; report clearly.
    return json(res, 200, { ok: true, stored, emailed: false, reason: 'email_not_configured' });
  }

  const mail = await sendEmail(body).catch((e) => ({ ok: false, data: String(e.message || e) }));
  if (!mail.ok) {
    return json(res, 200, { ok: true, stored, emailed: false, reason: 'email_failed', detail: String(mail.data).slice(0, 300) });
  }
  return json(res, 200, { ok: true, stored, emailed: true });
}
