import { database, CODE } from './registry.js';
const db=database((process.env.VPA_DATA || './data')+'/registry.db');
const [action,id] = process.argv.slice(2);
if (action==='status') {
  console.table(db.prepare('SELECT COUNT(*) AS records,COUNT(revoked) AS revoked FROM records').all());
  console.table(db.prepare('SELECT COUNT(*) AS requests,COUNT(sent) AS notified, COUNT(*)-COUNT(sent) AS pending FROM requests').all());
} else if (action==='inbox') {
  console.table(db.prepare("SELECT ref,datetime(submitted/1000,'unixepoch') AS submitted,attempts,sent IS NOT NULL AS notified FROM requests ORDER BY submitted DESC LIMIT 100").all());
} else if (action==='request' && /^REQ-[A-F0-9]{16}$/.test(id)) {
  console.log(db.prepare('SELECT payload FROM requests WHERE ref=?').get(id)?.payload || 'No request');
} else if (action==='revoke' && CODE.test(id)) {
  console.log(db.prepare('UPDATE records SET revoked=? WHERE code=? AND revoked IS NULL').run(new Date().toISOString(),id).changes,'revoked');
} else throw new Error('Use status, inbox, request REQ-…, or revoke VPA-…');
db.close();
