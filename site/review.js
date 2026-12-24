import { createHash, randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { CODE, registry } from './registry.js';

export const REQUEST = /^REQ-[A-F0-9]{16}$/;
const line = (s,n=160) => typeof s==='string' && s.trim().length>0 && s.length<=n && !/[\x00-\x1f\x7f]/.test(s);
const day = s => typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0,10)===s && s<=new Date().toISOString().slice(0,10);

// Operator only. Never registered as an HTTP route. A request contains no
// approved facts. Only the explicit public fields below can reach a certificate.
export async function approve(db, id, entry, jpeg, source=registry(db)) {
  const fresh=REQUEST.test(id);
  if (!fresh && !CODE.test(id)) throw Error('Expected a request or photography ID');
  if (!day(entry?.reviewed) || !line(entry.reviewer) || !line(entry.evidence,500) ||
      entry.matched!==true || entry.photoConfirmed!==true) {
    throw Error('Confirm the live product match, source photograph, meeting date, reviewer and private evidence reference');
  }
  if (db.prepare('SELECT 1 FROM reviews WHERE code=? OR request_ref=?').get(id,id)) throw Error('Review already recorded');
  let code=id, details=null, preview=null, digest=null;
  if (fresh) {
    if (!db.prepare('SELECT 1 FROM requests WHERE ref=?').get(id)) throw Error('Request not found');
    const p=entry.public;
    if (!line(p?.product,180) || !line(p.studio) || !day(p.date) || p.date>entry.reviewed ||
        !line(p.processing,1000) || typeof p.aiAssisted!=='boolean' ||
        (p.aiAssisted && !line(p.disclosure,1000))) throw Error('Check the public product, studio, capture date and editing declaration');
    if (!Buffer.isBuffer(jpeg) || jpeg.length<4 || jpeg.length>5_000_000 || jpeg.readUInt16BE(0)!==0xffd8) {
      throw Error('Supply the approved JPEG, up to 5 MB');
    }
    const photo=sharp(jpeg,{limitInputPixels:16_000_000,failOn:'warning'});
    if ((await photo.metadata()).format!=='jpeg') throw Error('Expected a photograph in JPEG format');
    // Normalize orientation and strip private location/camera metadata.
    preview=await photo.autoOrient().resize(2500,2500,{fit:'inside',withoutEnlargement:true}).jpeg({quality:96}).toBuffer();
    digest=createHash('sha256').update(preview).digest('hex');
    details=JSON.stringify({product:p.product.trim(),studio:p.studio.trim(),date:p.date,
      processing:p.processing.trim(),hybrid:p.aiAssisted,disclosure:p.aiAssisted?p.disclosure.trim():undefined});
    code='VPA-'+randomBytes(8).toString('hex').toUpperCase();
    if (db.prepare('SELECT 1 FROM records WHERE code=?').get(code)) throw Error('Choose a new certificate number');
  } else {
    const record=await source.lookup(code);
    if (record.status!==200 || record.reviewed || (record.date && record.date>entry.reviewed)) {
      throw Error('Check the current photo record and meeting date');
    }
  }
  db.prepare(`INSERT INTO reviews (code,request_ref,reviewed,issued,reviewer,evidence,details,preview,preview_sha256)
    VALUES (?,?,?,?,?,?,?,?,?)`).run(code,fresh?id:null,entry.reviewed,new Date().toISOString(),
    entry.reviewer.trim(),entry.evidence.trim(),details,preview,digest);
  return code;
}

export function revoke(db, code) {
  if (!CODE.test(code)) throw Error('Expected a VPA ID');
  const now=new Date().toISOString();
  db.exec('BEGIN IMMEDIATE');
  try {
    const r=db.prepare('UPDATE records SET revoked=? WHERE code=? AND revoked IS NULL').run(now,code);
    const v=db.prepare('UPDATE reviews SET revoked=? WHERE code=? AND revoked IS NULL').run(now,code);
    db.exec('COMMIT');
    return Math.max(r.changes,v.changes);
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}
