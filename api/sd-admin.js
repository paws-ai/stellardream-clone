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
  const r = await sb(`/rest/v1/sd_artists?id=eq.${id}`, { method: 'PATCH', body: { ...row, updated_at: new Date().toISOString() } });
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

export default async function handler(req, res) {
  if (!['GET', 'POST'].includes(req.method)) return json(res, 405, { error: 'method_not_allowed' });

  let body = {};
  try {
    const raw = req.body;
    body = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : {};
  } catch (e) { return json(res, 400, { error: 'bad_json' }); }
  body = Object.assign({}, req.query || {}, body);
  const action = String(body.action || req.query.action || 'list');

  if (!isAdmin(req)) return json(res, 403, { error: 'forbidden' });

  try {
    switch (action) {
      case 'list': return await list(res, body);
      case 'create': return await create(res, body);
      case 'update': return await update(res, body);
      case 'remove': return await remove(res, body);
      default: return json(res, 400, { error: 'unknown_action' });
    }
  } catch (e) {
    return json(res, 500, { error: 'internal', detail: String(e.message || e) });
  }
}