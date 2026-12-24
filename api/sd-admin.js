/* ============ Stellar Dream · /api/sd-admin ============
   Artist database + comp-card management (service-key ops).
   ACCESS: Authorization: Bearer <sha256(admin_pw)> — the SAME hash used by
   the client-side admin unlock gate. Service key never ships to the browser.

   Actions (POST JSON body, or ?action= on GET):
     list        -> { ok, artists:[...] }  (optionally ?q=search &status=)
     create      -> { ...artist fields } -> { ok, id }
     update      -> { id, status?, notes?, name_zh?, ... } -> { ok, id }
     remove      -> { id } -> { ok, removed, files_deleted: n }   */

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;
const ADMIN_HASH = process.env.SD_ADMIN_HASH || '668184ee33431bd19e5c7ac0f66ff9d1ee745117796eb79a4d9bef31320d51c5';
const BUCKET = 'sd-compcards';
const GALLERY_BUCKET = 'sd-gallery';
const RESEND_KEY = process.env.RESEND_API_KEY || '';
const RESEND_FROM = process.env.RESEND_FROM || 'Stellar Dream <onboarding@resend.dev>';
const SD_FORM_EMAIL = process.env.SD_FORM_EMAIL || 'stellardream852@gmail.com';
const SITE_URL = process.env.SITE_URL || 'https://www.stellardreamhk.com';
const crypto = require('crypto');

// ---------- Click-to-verify ("I'm not a robot") challenge ----------
// Same scheme as api/mail.js: a short-lived, HMAC-signed token the form's
// verify-checkbox fetches on click, required on every apply_submit. Blocks
// scripted bulk POSTs that never load the page / click the box / fetch a token.
const CH_TTL = 4 * 60 * 1000;
function chSecret() {
  const k = SERVICE_KEY || ADMIN_HASH || 'sd-challenge';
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
  if (now > payload.e) return false;                  // expired
  if (now < payload.e - CH_TTL - 30000) return false; // replayed long after issue
  return true;
}

function json(res, code, obj) { res.status(code).json(obj); }

async function sb(path, opts = {}) {
  const r = await fetch(SUPABASE_URL + path, {
    method: opts.method || 'GET',
    headers: { apikey: SERVICE_KEY, Authorization: 'Bearer ' + SERVICE_KEY,
      ...(opts.body ? { 'Content-Type': 'application/json', Prefer: 'return=representation' } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const t = await r.text();
  return { ok: r.ok, status: r.status, data: t ? JSON.parse(t) : null };
}

function isAdmin(req) {
  const auth = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  return auth === ADMIN_HASH;
}

const escEq = (v) => encodeURIComponent(String(v));
const pick = (o, keys) => keys.reduce((m, k) => { if (o[k] !== undefined) m[k] = o[k]; return m; }, {});

// Run ad-hoc SQL via Supabase /pg/query (works with the service_role key).
// Used only to self-heal the schema (CREATE TABLE IF NOT EXISTS) so the
// submissions feature needs zero manual SQL-editor steps.
async function pg(sql) {
  try {
    const r = await fetch(`${SUPABASE_URL}/pg/query`, {
      method: 'POST',
      headers: { apikey: SERVICE_KEY, Authorization: 'Bearer ' + SERVICE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: sql })
    });
    return { ok: r.ok, status: r.status, data: await safeText(r) };
  } catch (e) { return { ok: false, status: 0, data: String(e.message || e) }; }
}
async function safeText(r) { try { return await r.text(); } catch (e) { return String(e.message || e); } }

const SUBMISSIONS_DDL = `
CREATE TABLE IF NOT EXISTS public.sd_submissions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type       text NOT NULL DEFAULT 'form',
  name       text,
  email      text,
  phone      text,
  company    text,
  subject    text,
  message    text,
  cc_email   text,
  payload    jsonb,
  status     text NOT NULL DEFAULT 'new',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.sd_submissions ENABLE ROW LEVEL SECURITY;`;

async function ensureSubmissionsTable() {
  const r = await pg(SUBMISSIONS_DDL);
  return r.ok;
}

async function submissionsList(res, body) {
  // NOTE: table must exist (run sd_submissions DDL in Supabase SQL editor once).
  const type = String(body.type || '').trim();
  const limit = Math.min(parseInt(body.limit, 10) || 200, 500);
  const q = type ? '?select=*&type=eq.' + escEq(type) : '?select=*';
  const r = await sb('/rest/v1/sd_submissions' + q + '&order=created_at.desc&limit=' + limit);
  if (!r.ok) return json(res, r.status, { error: 'db_error', detail: String((r.data && r.data.message) || JSON.stringify(r.data)) });
  return json(res, 200, { ok: true, submissions: r.data });
}

async function submissionUpdate(res, body) {
  const id = String(body.id || '');
  if (!id) return json(res, 400, { error: 'id_required' });
  const status = String(body.status || '').trim();
  const patch = {};
  if (status) patch.status = status;
  if (!Object.keys(patch).length) return json(res, 400, { error: 'no_fields' });
  const r = await sb(`/rest/v1/sd_submissions?id=eq.${id}`, { method: 'PATCH', body: patch });
  if (!r.ok) return json(res, r.status, { error: 'db_error', detail: r.data });
  return json(res, 200, { ok: true, id });
}

// Recurring spam cleanup: delete rows from known form-spam bot addresses plus
// obvious test / empty submissions so the admin list stays tidy. Admin-gated.
async function submissionsCleanup(res, body) {
  const key = SERVICE_KEY;
  const h = { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Prefer: 'return=representation' };
  const del = async (q) => {
    const r = await fetch(SUPABASE_URL + '/rest/v1/sd_submissions' + q, { method: 'DELETE', headers: h });
    if (!r.ok) { let t = ''; try { t = await r.text(); } catch (e) {} return { ok: false, status: r.status, data: t }; }
    try { const rows = await r.json(); return { ok: true, deleted: rows.length, rows }; }
    catch (e) { return { ok: true, deleted: 0, rows: [] }; }
  };
  const spam = [
    'g.a.w.of.a.x.a.8.3@gmail.com', 'e.dw.ar.ds.ch.lo.eoy.ptr.sp@gmail.com',
    'n.em.o.h.av.e759@gmail.com', 'g.uxivas.u71@gmail.com', 'cf.on.a.44.7@gmail.com',
    'ols.e.ntat.yv.o9@gmail.com', 'ka.kuc.u.goj.2.2@gmail.com', 'p.i.bu.huw.av4.9@gmail.com'
  ];
  const enc = encodeURIComponent;
  const steps = [
    { label: 'bot-spam emails', q: '?email=in.(' + spam.map(enc).join(',') + ')' },
    { label: 'example.com tests', q: '?email=like.%.example.com' },
    { label: 'patsiu test rows', q: '?email=eq.patsiu%40gmail.com' },
    { label: 'empty name+email rows', q: '?email=eq.&name=eq.' }
  ];
  const ids = Array.isArray(body && body.ids) ? body.ids.filter(Boolean).map(String) : [];
  if (ids.length) steps.push({ label: 'explicit ids (' + ids.length + ')', q: '?id=in.(' + ids.map(enc).join(',') + ')' });
  const out = [];
  for (const s of steps) {
    const r = await del(s.q);
    if (!r.ok) return json(res, r.status, { error: 'cleanup_failed', step: s.label, detail: r.data });
    out.push({ step: s.label, deleted: r.deleted });
  }
  const total = out.reduce((a, b) => a + b.deleted, 0);
  return json(res, 200, { ok: true, deleted: total, steps: out });
}

const ARTIST_FIELDS = ['name_zh', 'name_en', 'gender', 'birth_year', 'height_cm', 'weight_kg',
  'measurements', 'shoe_size', 'city', 'phone', 'email', 'wechat', 'instagram',
  'languages', 'strengths', 'bio', 'comp_card_images', 'comp_card_video', 'notes', 'status'];

function fileNameFromUrl(url) {
  // public URL: .../object/public/sd-compcards/<name>
  const m = String(url || '').match(/\/sd-compcards\/([^?]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

async function deleteStorageFile(name) {
  if (!name) return 0;
  try {
    const r = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${encodeURIComponent(name)}`, {
      method: 'DELETE',
      headers: { apikey: SERVICE_KEY, Authorization: 'Bearer ' + SERVICE_KEY }
    });
    return r.ok || r.status === 404 ? 1 : 0;
  } catch (e) { return 0; }
}

/* ---------- actions ---------- */
/* Public (no auth): return current gallery so the homepage can show admin uploads.
   Only exposes slot->image_url (public info). Keeps home + admin on ONE project. */
// ---------- PUBLIC apply-form actions (no auth; service-key for storage+insert) ----------
// File upload: accepts base64 (data URL or raw) + mime + kind, uploads to the comp-card
// bucket on the live project, returns the public URL. Mirrors the old apply.html direct
// Supabase call but routed through the API so it hits the CORRECT project.
// Return a Supabase Storage presigned upload URL so the browser can PUT the file
// DIRECTLY to storage, bypassing Vercel's 4.5MB serverless body limit (which would
// otherwise reject large comp-card photos/videos uploaded as base64 JSON).
async function applyUploadUrl(res, body) {
  const mime = String(body.mime || 'image/jpeg').replace(/[^a-z0-9/+.-]/gi, '') || 'image/jpeg';
  const kind = /vid/i.test(String(body.kind || '')) ? 'vid' : 'img';
  const safe = String(body.name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60) || 'file';
  const path = `${Date.now()}_${kind}_${safe}`;
  const up = await fetch(`${SUPABASE_URL}/storage/v1/object/upload/sign/${BUCKET}/${encodeURIComponent(path)}`, {
    method: 'POST',
    headers: { apikey: SERVICE_KEY, Authorization: 'Bearer ' + SERVICE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ contentType: mime })
  });
  const t = await up.text();
  let data; try { data = JSON.parse(t); } catch (e) { data = t; }
  if (!up.ok) return json(res, up.status, { error: 'presign_failed', detail: data });
  const uploadUrl = (data && data.signedUrl) ? data.signedUrl
    : `${SUPABASE_URL}/storage/v1/object/upload/sign/${BUCKET}/${encodeURIComponent(path)}${(data && data.token) ? '?token=' + data.token : ''}`;
  return json(res, 200, { ok: true, uploadUrl, publicUrl: `${SUPABASE_URL}/storage/v1/object/public/sd-compcards/${encodeURIComponent(path)}`, method: 'PUT', path: data.path || path });
}

async function applyUpload(res, body) {
  let b64 = String(body.file || body.data || '').trim();
  if (!b64) return json(res, 400, { error: 'data_required' });
  if (/^data:/i.test(b64)) b64 = b64.replace(/^data:[^,]+,/, '');
  const mime = String(body.mime || 'image/jpeg').replace(/[^a-z0-9/+.-]/gi, '') || 'image/jpeg';
  const kind = /vid/i.test(String(body.kind || '')) ? 'vid' : 'img';
  let buf;
  try { buf = Buffer.from(b64, 'base64'); } catch (e) { return json(res, 400, { error: 'bad_base64' }); }
  if (!buf.length) return json(res, 400, { error: 'empty_file' });
  const ts = Date.now();
  const safe = String(body.name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);
  const path = `${ts}_${kind}_${safe}`;
  const up = await fetch(`${SUPABASE_URL}/storage/v1/object/sd-compcards/${path}`, {
    method: 'POST',
    headers: { apikey: SERVICE_KEY, Authorization: 'Bearer ' + SERVICE_KEY,
      'Content-Type': mime, 'x-upsert': 'false' },
    body: buf
  });
  if (!up.ok) return json(res, up.status, { error: 'upload_failed', detail: await safeText(up) });
  return json(res, 200, { ok: true, url: `${SUPABASE_URL}/storage/v1/object/public/sd-compcards/${path}` });
}

// Submit application: inserts a row into sd_artists via service key, forcing status='pending'
// so every submission lands as a pending application in admin (front/back synced).
// Email the manager a notification for a new artist application, with the
// submitted comp-card media link(s) and a deep link into the admin panel.
async function sendApplyEmail(row) {
  if (!RESEND_KEY) return { ok: false, reason: 'no_resend_key' };
  const lines = [];
  lines.push('New artist application received.\n');
  lines.push('Name (ZH): ' + (row.name_zh || '-'));
  lines.push('Name (EN): ' + (row.name_en || '-'));
  lines.push('Gender: ' + (row.gender || '-'));
  if (row.birth_year) lines.push('Birth year: ' + row.birth_year);
  if (row.height_cm) lines.push('Height: ' + row.height_cm + ' cm');
  if (row.weight_kg) lines.push('Weight: ' + row.weight_kg + ' kg');
  if (row.measurements) lines.push('Measurements: ' + row.measurements);
  if (row.shoe_size) lines.push('Shoe size: ' + row.shoe_size);
  if (row.city) lines.push('City: ' + row.city);
  lines.push('Phone / WhatsApp: ' + (row.phone || '-'));
  lines.push('Email: ' + (row.email || '-'));
  if (row.wechat) lines.push('WeChat: ' + row.wechat);
  if (row.instagram) lines.push('Instagram: ' + row.instagram);
  if (Array.isArray(row.languages) && row.languages.length) lines.push('Languages: ' + row.languages.join(', '));
  if (Array.isArray(row.strengths) && row.strengths.length) lines.push('Strengths: ' + row.strengths.join(', '));
  lines.push('');
  if (row.bio) { lines.push('Bio/message:'); lines.push(row.bio); lines.push(''); }
  if (Array.isArray(row.comp_card_images) && row.comp_card_images.length) {
    lines.push('Comp card images:'); row.comp_card_images.forEach(u => lines.push('  ' + u));
  }
  if (row.comp_card_video) { lines.push('Comp card video (the link):'); lines.push('  ' + row.comp_card_video); }
  lines.push('');
  lines.push('Open in admin: ' + SITE_URL + '/admin.html?artist=' + encodeURIComponent(row.name_zh || ''));
  const text = lines.join('\n');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + RESEND_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: RESEND_FROM,
      to: [SD_FORM_EMAIL],
      subject: '[Stellar Dream] New artist application - ' + (row.name_zh || 'new'),
      text,
      reply_to: SD_FORM_EMAIL
    }),
    signal: AbortSignal.timeout(25000)
  });
  const t = await res.text();
  return { ok: res.ok, status: res.status, data: t };
}

function isSpam(body) {
  // 1) Honeypot: hidden "website" field that bots autofill; humans leave blank.
  if (body.website && String(body.website).trim()) {
    console.error('apply_spam honeypot');
    return true;
  }
  // 2) Too fast: bot scripts submit in < ~1.5s from page load; humans take longer.
  const page = Number(body._page_ts || 0);
  const sent = Number(body._submit_ts || 0);
  if (page && sent && (sent - page) < 1500 && (sent - page) >= 0) {
    console.error('apply_spam too_fast');
    return true;
  }
  // 3) Numeric sanity: bots submit impossible values (e.g. birth year 9, height 78cm, weight 10kg).
  const by = Number(body.birth_year || NaN);
  if (!Number.isNaN(by)) {
    if (by < 1900 || by > 2020) { console.error('apply_spam year'); return true; }  // loose plausible birth range
  }
  const h = Number(body.height_cm || NaN);
  if (!Number.isNaN(h) && h != 0 && (h < 120 || h > 220)) { console.error('apply_spam height'); return true; }
  const w = Number(body.weight_kg || NaN);
  if (!Number.isNaN(w) && w != 0 && (w < 30 || w > 200)) { console.error('apply_spam weight'); return true; }

  // 4) Gibberish detector (per-field): a single field that is pure alphanumeric, no spaces/CJK,
  //    >= 12 chars is bot-signature (human names/phrases contain spaces, CJK or punctuation).
  for (const field of ['name_zh', 'name_en', 'bio']) {
    const v = String(body[field] || '').trim();
    if (!v) continue;
    if (/^[A-Za-z0-9]{12,}$/.test(v)) {
      // Stronger flag: very high (>=95%) letters ratio (no hyphens/dots) => random string, not a number-ish token.
      const letters = (v.match(/[A-Za-z]/g) || []).length;
      if (letters / v.length >= 0.9) { console.error('apply_spam gibberish ' + field); return true; }
    }
  }

  // 5) Email sanity (best effort) + dotted-gibberish bot signature.
  const email = String(body.email || '').trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return true;
  // a.b.c.x32 / g.a.w.of.a.x.a.8.3-style dotted addresses are machine-generated spam.
  const lpart = (email.split('@')[0] || '').trim();
  if (lpart.split('.').filter(Boolean).length >= 4) return true;          // 3+ dots
  if (/^(?=.*\d)[a-z0-9.]+$/.test(lpart) && lpart.split('.').filter(Boolean).length >= 3) return true;
  return false;
}

async function applySubmit(res, body) {
  // Click-to-verify: require a valid, unexpired challenge token (fetched by the
  // "I'm not a robot" click on the form). Silently drop fake/scripted submissions.
  if (!verifyChallenge(body.challenge)) return json(res, 200, { ok: true, spam: true });
  if (isSpam(body)) return json(res, 200, { ok: true, spam: true }); // silently drop
  const row = pick(body, ARTIST_FIELDS);
  if (!row.name_zh) return json(res, 400, { error: 'name_zh_required' });
  row.status = 'pending';
  const r = await sb('/rest/v1/sd_artists', { method: 'POST', body: row });
  if (!r.ok) return json(res, r.status, { error: 'db_error', detail: r.data });
  const id = (r.data && r.data[0] && r.data[0].id) || null;
  // Best-effort manager notification so a new application is never missed.
  sendApplyEmail({ ...row, id }).catch(e => { console.error('apply_email_err', e); });
  return json(res, 200, { ok: true, id });
}

// Public (no auth): approved artists for the public site (front/back sync).
async function artistsPublic(res) {
  const r = await sb('/rest/v1/sd_artists?select=name_zh,name_en,gender,height_cm,comp_card_images,strengths&status=eq.approved&order=created_at.desc');
  if (!r.ok) return json(res, r.status, { error: 'db_error', detail: r.data });
  return json(res, 200, { ok: true, artists: r.data });
}
async function galleryPublic(res) {
  const r = await sb('/rest/v1/sd_gallery?select=slot,image_url&order=slot.asc');
  if (!r.ok) return json(res, r.status, { error: 'db_error', detail: r.data });
  return json(res, 200, { ok: true, gallery: r.data });
}
/* ---------- gallery ---------- */
async function galleryList(res) {
  const r = await sb('/rest/v1/sd_gallery?select=*&order=slot.asc');
  if (!r.ok) return json(res, r.status, { error: 'db_error', detail: r.data });
  return json(res, 200, { ok: true, gallery: r.data });
}

async function galleryUpload(res, body) {
  const slot = parseInt(body.slot, 10);
  if (!(slot >= 1 && slot <= 12)) return json(res, 400, { error: 'slot_invalid' });
  let b64 = String(body.data || '').trim();
  if (!b64) return json(res, 400, { error: 'data_required' });
  if (/^data:/i.test(b64)) b64 = b64.replace(/^data:[^,]+,/, '');
  const mime = String(body.mime || 'image/jpeg').replace(/[^a-z0-9/+.-]/gi, '');
  let buf;
  try { buf = Buffer.from(b64, 'base64'); } catch (e) { return json(res, 400, { error: 'bad_base64' }); }
  if (!buf.length) return json(res, 400, { error: 'empty_file' });
  const name = `slot-${slot}.jpg`;
  const up = await fetch(`${SUPABASE_URL}/storage/v1/object/${GALLERY_BUCKET}/${name}`, {
    method: 'POST',
    headers: { apikey: SERVICE_KEY, Authorization: 'Bearer ' + SERVICE_KEY,
      'Content-Type': mime, 'x-upsert': 'true' },
    body: buf
  });
  if (!up.ok) return json(res, up.status, { error: 'upload_failed', detail: await safeText(up) });
  const url = `${SUPABASE_URL}/storage/v1/object/public/${GALLERY_BUCKET}/${name}`;
  await sb('/rest/v1/sd_gallery', { method: 'POST', body: { slot, image_url: url, updated_at: new Date().toISOString() } });
  // if the slot already has a row, POST conflicts on PK — PATCH it instead
  await sb('/rest/v1/sd_gallery?slot=eq.' + slot, { method: 'PATCH', body: { image_url: url, updated_at: new Date().toISOString() } });
  return json(res, 200, { ok: true, slot, url });
}

async function galleryRemove(res, body) {
  const slot = parseInt(body.slot, 10);
  if (!(slot >= 1 && slot <= 12)) return json(res, 400, { error: 'slot_invalid' });
  // delete the row so homepage falls back to the static default
  const del = await sb('/rest/v1/sd_gallery?slot=eq.' + slot, { method: 'DELETE' });
  if (!del.ok && del.status !== 404 && !(Array.isArray(del.data) && del.data.length === 0)) {
    return json(res, del.status, { error: 'db_error', detail: del.data });
  }
  // also remove the uploaded file (best effort)
  const up = await fetch(`${SUPABASE_URL}/storage/v1/object/${GALLERY_BUCKET}/slot-${slot}.jpg`, {
    method: 'DELETE', headers: { apikey: SERVICE_KEY, Authorization: 'Bearer ' + SERVICE_KEY }
  });
  return json(res, 200, { ok: true, slot, reverted: true });
}

async function safeText(r) { try { return await r.text(); } catch (e) { return ''; } }

async function list(res, body) {
  const q = String(body.q || '').trim();
  const status = String(body.status || '').trim();
  let url = `/rest/v1/sd_artists?select=*&order=created_at.desc`;
  if (status) url += `&status=eq.${escEq(status)}`;
  if (q) {
    const term = escEq(q);
    url += `&or=(name_zh.ilike.%25${term}%25,name_en.ilike.%25${term}%25,phone.ilike.%25${term}%25,email.ilike.%25${term}%25,instagram.ilike.%25${term}%25,city.ilike.%25${term}%25)`;
  }
  const r = await sb(url);
  if (!r.ok) return json(res, r.status, { error: 'db_error', detail: r.data });
  return json(res, 200, { ok: true, artists: r.data });
}

async function create(res, body) {
  const row = pick(body, ARTIST_FIELDS);
  if (!row.name_zh) return json(res, 400, { error: 'name_zh_required' });
  const r = await sb('/rest/v1/sd_artists', { method: 'POST', body: row });
  if (!r.ok) return json(res, r.status, { error: 'db_error', detail: r.data });
  return json(res, 200, { ok: true, id: r.data[0].id });
}

async function update(res, body) {
  const id = String(body.id || '');
  if (!id) return json(res, 400, { error: 'id_required' });
  const row = pick(body, ARTIST_FIELDS);
  if (!Object.keys(row).length) return json(res, 400, { error: 'no_fields' });
  // Self-heal: ensure updated_at column exists (older sd_artists schema lacks it).
  await pg("ALTER TABLE public.sd_artists ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();");
  const r = await sb(`/rest/v1/sd_artists?id=eq.${id}`, { method: 'PATCH', body: row });
  if (!r.ok) return json(res, r.status, { error: 'db_error', detail: r.data });
  return json(res, 200, { ok: true, id });
}

async function remove(res, body) {
  const id = String(body.id || '');
  if (!id) return json(res, 400, { error: 'id_required' });
  // fetch the row first so we can also delete its storage files
  const get = await sb(`/rest/v1/sd_artists?id=eq.${id}&select=*`);
  if (!get.ok) return json(res, get.status, { error: 'db_error', detail: get.data });
  const row = (get.data || [])[0];
  const r = await sb(`/rest/v1/sd_artists?id=eq.${id}`, { method: 'DELETE' });
  if (!r.ok) return json(res, r.status, { error: 'db_error', detail: r.data });
  let filesDeleted = 0;
  if (row) {
    const names = [].concat(row.comp_card_images || [], row.comp_card_video ? [row.comp_card_video] : [])
      .map(fileNameFromUrl).filter(Boolean);
    for (const n of names) filesDeleted += await deleteStorageFile(n);
  }
  return json(res, 200, { ok: true, removed: id, files_deleted: filesDeleted });
}

module.exports = async function handler(req, res) {
  if (!['GET', 'POST'].includes(req.method)) return json(res, 405, { error: 'method_not_allowed' });

  let body = {};
  try {
    const raw = req.body;
    body = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : {};
  } catch (e) { return json(res, 400, { error: 'bad_json' }); }
  body = Object.assign({}, req.query || {}, body);
  const action = String(body.action || req.query.action || 'list');

  // Public reads - no admin token needed (homepage shows admin data).
  if (action === 'gallery_public') return await galleryPublic(res);
  if (action === 'artists_public') return await artistsPublic(res);
  if (action === 'apply_upload_url') return await applyUploadUrl(res, body);
  if (action === 'apply_upload') return await applyUpload(res, body);
  if (action === 'apply_submit') return await applySubmit(res, body);

  // Public click-to-verify: issue a fresh token for the application form page.
  if (action === 'challenge') return json(res, 200, { ok: true, token: issueChallenge() });

  if (!isAdmin(req)) return json(res, 403, { error: 'forbidden' });

  try {
    switch (action) {
      case 'list': return await list(res, body);
      case 'create': return await create(res, body);
      case 'update': return await update(res, body);
      case 'remove': return await remove(res, body);
      case 'gallery_list': return await galleryList(res);
      case 'gallery_upload': return await galleryUpload(res, body);
      case 'gallery_remove': return await galleryRemove(res, body);
      case 'submissions_list': return await submissionsList(res, body);
      case 'submission_update': return await submissionUpdate(res, body);
      case 'submissions_cleanup': return await submissionsCleanup(res, body);

      default: return json(res, 400, { error: 'unknown_action' });
    }
  } catch (e) {
    return json(res, 500, { error: 'internal', detail: String(e.message || e) });
  }
}