import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';

export const STUDIO = 'https://360.impressionphotography.ca';
export const CODE = /^VPA-[A-F0-9]{16}$/;
const sha = b => createHash('sha256').update(b).digest('hex');
const line = (s, limit = 2000) => typeof s === 'string' && s.trim().length > 0 && s.length <= limit;
const isoDay = s => /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0,10) === s && s <= new Date().toISOString().slice(0,10);
export const targetOK = t => t && typeof t.id === 'string' && /^[A-Za-z0-9]{6,32}$/.test(t.id) &&
  Number.isSafeInteger(t.version) && t.version > 0 && typeof t.declaration === 'string' && /^[a-f0-9]{24}$/.test(t.declaration);

export function database(path) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
    CREATE TABLE IF NOT EXISTS records (
      code TEXT PRIMARY KEY, spin TEXT NOT NULL, version INTEGER NOT NULL, declaration TEXT NOT NULL,
      facts TEXT NOT NULL, preview_sha256 TEXT NOT NULL, created TEXT NOT NULL, revoked TEXT,
      UNIQUE(spin,version,declaration)
    );
    CREATE TABLE IF NOT EXISTS requests (
      ref TEXT PRIMARY KEY, submitted INTEGER NOT NULL, payload TEXT NOT NULL, fingerprint TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0, due INTEGER NOT NULL, sent INTEGER
    );
    CREATE TABLE IF NOT EXISTS reviews (
      code TEXT PRIMARY KEY, request_ref TEXT UNIQUE REFERENCES requests(ref),
      reviewed TEXT NOT NULL, issued TEXT NOT NULL, reviewer TEXT NOT NULL, evidence TEXT NOT NULL,
      details TEXT, preview BLOB, preview_sha256 TEXT, revoked TEXT,
      CHECK ((request_ref IS NULL AND details IS NULL AND preview IS NULL AND preview_sha256 IS NULL)
        OR (request_ref IS NOT NULL AND details IS NOT NULL AND preview IS NOT NULL AND preview_sha256 IS NOT NULL))
    );
    CREATE INDEX IF NOT EXISTS retry ON requests(sent,due);
    CREATE INDEX IF NOT EXISTS duplicates ON requests(fingerprint,submitted);`);
  return db;
}

// Registration accepts a locator only from the private studio network. Read
// the evidence ourselves. Never follow caller-supplied URLs, claims or redirects.
async function get(path, mime, max) {
  const r = await fetch(STUDIO + path, { redirect:'error', signal:AbortSignal.timeout(5000), cache:'no-store' });
  if (r.status === 404 || r.status === 410) { await r.body?.cancel(); return null; }
  if (!r.ok || r.headers.get('content-type')?.split(';')[0] !== mime || Number(r.headers.get('content-length')) > max) {
    await r.body?.cancel();
    throw new Error('Unexpected response from photography service');
  }
  const buffers = [];
  let bytes = 0;
  for await (const chunk of r.body) {
    bytes += chunk.length;
    if (bytes > max) throw new Error('Oversize response');
    buffers.push(chunk);
  }
  return Buffer.concat(buffers);
}

export async function observe(t, read = get) {
  if (!targetOK(t)) return null;
  const json = await read(`/m/${t.id}.json`, 'application/json', 64000);
  if (!json) return null;
  const m = JSON.parse(json);
  const a = m?.authenticity;
  const poster = `/media/${t.id}/${t.version}/poster.jpg`;
  if (!a || m.id !== t.id || m.version !== t.version || a.version !== t.version || a.id !== t.declaration ||
      m.poster !== STUDIO + poster || !line(m.title,200) || m.title !== a.productTitle ||
      a.studio !== 'Impression Photography' || !Number.isInteger(m.frames) || m.frames < 1 ||
      !line(a.declaredAt,40) || !Number.isFinite(Date.parse(a.declaredAt)) || Date.parse(a.declaredAt) > Date.now()+60000 ||
      !line(a.processing) || (a.capturedAt !== undefined && (!isoDay(a.capturedAt) ||
        a.capturedAt > a.declaredAt.slice(0,10)))) return null;
  const hybrid = a.mode === 'hybrid';
  if (hybrid) {
    if (!a.capturedAt || a.studioVerified !== true || a.noGenerativeAi !== false || a.noProductRetouching === true ||
        !line(a.disclosure) || !line(a.statement) ||
        (a.photographedAngles !== undefined && (!Number.isSafeInteger(a.photographedAngles) ||
          a.photographedAngles < 2 || !line(a.reconstruction)))) return null;
  } else if (a.mode !== undefined || a.noGenerativeAi !== true || a.studioVerified === true ||
             a.photographedAngles !== undefined || a.disclosure || a.reconstruction) return null;
  const image = await read(poster, 'image/jpeg', 5_000_000);
  if (!image || image.length < 4 || image.readUInt16BE(0) !== 0xffd8 || image.readUInt16BE(image.length-2) !== 0xffd9) return null;
  // Pin every relevant declaration field, excluding the viewer badge and VPA
  // link themselves. An updated declaration always needs a fresh ID.
  const facts = {
    product:m.title, studio:a.studio, frames:m.frames, date:a.capturedAt, declared:a.declaredAt,
    processing:a.processing, hybrid, angles:a.photographedAngles, statement:a.statement,
    disclosure:a.disclosure, reconstruction:a.reconstruction, noRetouch:a.noProductRetouching === true,
    poster:STUDIO + poster
  };
  return { facts: JSON.stringify(facts), preview:sha(image), image };
}

export function registry(db, inspect = observe) {
  const byCode = db.prepare('SELECT * FROM records WHERE code=?');
  const reviewFor = db.prepare('SELECT reviewed, issued, revoked, request_ref IS NOT NULL AS standalone FROM reviews WHERE code=?');
  const bySource = db.prepare('SELECT * FROM records WHERE spin=? AND version=? AND declaration=?');
  const save = db.prepare('INSERT OR IGNORE INTO records (code,spin,version,declaration,facts,preview_sha256,created) VALUES (?,?,?,?,?,?,?)');
  const matches = (row, o) => o && row && !row.revoked && o.facts === row.facts && o.preview === row.preview_sha256;
  // Coalesce simultaneous requests without serving yesterday's match on failure.
  const pending = new Map();
  function check(t) {
    const k = [t.id,t.version,t.declaration].join('/');
    if (!pending.has(k)) pending.set(k, Promise.resolve().then(()=>inspect(t)).finally(()=>pending.delete(k)));
    return pending.get(k);
  }
  return {
    async sync(t) {
      if (!targetOK(t)) return null;
      const key = [t.id,t.version,t.declaration];
      const stored = bySource.get(...key);
      if (stored?.revoked || (stored && reviewFor.get(stored.code)?.revoked)) return null;
      const o = await check(t);
      if (!o) return null;
      const code = 'VPA-' + randomBytes(8).toString('hex').toUpperCase();
      if (reviewFor.get(code)) return null;
      save.run(code,...key,o.facts,o.preview,new Date().toISOString());
      const row = bySource.get(...key);
      if (!matches(row,o) || reviewFor.get(row.code)?.revoked) return null;
      return { code:row.code, id:t.id, version:t.version, declaration:t.declaration };
    },
    async lookup(code, withImage=false) {
      if (!CODE.test(code)) return {status:404};
      const review = reviewFor.get(code);
      if (review?.revoked) return {status:410};
      if (review?.standalone) {
        const saved = db.prepare('SELECT details,preview,preview_sha256 FROM reviews WHERE code=? AND revoked IS NULL').get(code);
        if (!saved || sha(saved.preview)!==saved.preview_sha256) return {status:410};
        return {status:200, code, created:review.issued, reviewed:review.reviewed, issued:review.issued,
          ...JSON.parse(saved.details), ...(withImage ? {image:Buffer.from(saved.preview)} : {})};
      }
      const row = byCode.get(code);
      if (!row) return {status:404};
      if (row.revoked) return {status:410};
      const o = await check({ id:row.spin, version:row.version, declaration:row.declaration });
      const live = reviewFor.get(code);
      if (!matches(byCode.get(code),o) || live?.revoked) return {status:410};
      return {status:200, code, version:row.version, created:row.created, ...JSON.parse(row.facts),
        ...(live ? {reviewed:live.reviewed,issued:live.issued} : {}), ...(withImage ? {image:o.image} : {})};
    }
  };
}
