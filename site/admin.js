import { readFileSync } from 'node:fs';
import { database, CODE } from './registry.js';
import { approve, revoke, REQUEST } from './review.js';
const dir=process.env.VPA_DATA || './data';
const db=database(dir+'/registry.db');
const [action,id] = process.argv.slice(2);
try {
  if (action==='status') {
    console.table(db.prepare('SELECT COUNT(*) AS records,COUNT(revoked) AS revoked FROM records').all());
    console.table(db.prepare('SELECT COUNT(*) AS requests,COUNT(sent) AS notified, COUNT(*)-COUNT(sent) AS pending FROM requests').all());
    console.table(db.prepare('SELECT COUNT(*) AS live_reviews,COUNT(revoked) AS revoked FROM reviews').all());
  } else if (action==='inbox') {
    console.table(db.prepare(`SELECT ref,datetime(submitted/1000,'unixepoch') AS submitted,attempts,
      sent IS NOT NULL AS notified,code AS certificate,revoked FROM requests
      LEFT JOIN reviews ON reviews.request_ref=requests.ref ORDER BY submitted DESC LIMIT 100`).all());
  } else if (action==='request' && REQUEST.test(id)) {
    console.log(db.prepare('SELECT payload FROM requests WHERE ref=?').get(id)?.payload || 'No request');
  } else if (action==='approve' && (REQUEST.test(id) || CODE.test(id))) {
    const input=JSON.parse(readFileSync(0,'utf8'));
    const photo=REQUEST.test(id)?readFileSync(dir+'/reviewed/'+id+'.jpg'):null;
    const code=await approve(db,id,input,photo);
    console.log('https://www.vparegistry.com/id/'+code);
  } else if (action==='revoke' && CODE.test(id)) {
    console.log(revoke(db,id),'revoked');
  } else throw Error('Use status, inbox, request REQ-…, approve REQ-…|VPA-… < review.json, or revoke VPA-…');
} finally { db.close(); }
