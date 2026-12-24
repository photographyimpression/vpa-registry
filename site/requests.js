import { randomBytes, createHash } from 'node:crypto';
import nodemailer from 'nodemailer';

export function validate(fields) {
  const values = {};
  const error = message => { throw Object.assign(new Error(message),{status:400}); };
  if (!fields || typeof fields !== 'object' || Array.isArray(fields) || fields.website) error('Please check the form and try again.');
  for (const [field,limit,required] of [['name',100,true],['email',254,true],['company',160,false],
                                        ['product',180,true],['url',700,false],['notes',1800,false]]) {
    const raw = fields[field] ?? '';
    if (typeof raw !== 'string' || raw.length > limit || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(raw) ||
      (field !== 'notes' && /[\r\n]/.test(raw))) error('Please check the '+field+' field.');
    values[field] = raw.trim();
    if (required && !values[field]) error('Please enter your name, email and product.');
  }
  if (!/^[a-z0-9_+.'%-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(values.email)) error('Enter a valid email address.');
  if (values.url) {
    let u;
    try { u = new URL(values.url); } catch {}
    if (!u || !['http:','https:'].includes(u.protocol) || u.username || u.password) error('Enter a product link that starts with https:// or leave it blank.');
  }
  return values;
}

// Only the owner receives notifications. No mail, account, certificate or
// billing operation is generated for a prospective registrant.
export function mailing(env) {
  if (!env.SMTP_HOST || !env.MAIL_TO || !env.MAIL_FROM) throw new Error('Missing private relay configuration');
  const relay = nodemailer.createTransport({
    host:env.SMTP_HOST, port:25, ignoreTLS:true, connectionTimeout:8000, socketTimeout:15000,
    disableFileAccess:true, disableUrlAccess:true
  });
  return async (row) => {
    const p = JSON.parse(row.payload);
    const result = await relay.sendMail({
      from:env.MAIL_FROM, to:env.MAIL_TO, replyTo:p.email,
      subject:'VPA Registry • Product review '+row.ref,
      messageId:'<'+row.ref+'@www.vparegistry.com>',
      text:['A visitor requested a product review.', 'Reference  '+row.ref, '',
        'Contact  '+p.name, 'Email  '+p.email, 'Business  '+(p.company || 'Unspecified'),
        'Product  '+p.product, 'Product link  '+(p.url || 'None'), '',
        'Visitor notes', p.notes || 'None', '',
        'Follow up to arrange a video review if applicable. A request alone does not issue a certificate.'].join('\n')
    });
    if (!result.accepted?.length || result.rejected?.length) throw new Error('Relay did not accept the message');
  };
}

export function inbox(db, send) {
  const duplicate = db.prepare('SELECT ref FROM requests WHERE fingerprint=? AND submitted>?');
  const add = db.prepare('INSERT INTO requests(ref,submitted,payload,fingerprint,due) VALUES (?,?,?,?,?)');
  const next = db.prepare('SELECT * FROM requests WHERE sent IS NULL AND due<=? ORDER BY due LIMIT 1');
  const done = db.prepare('UPDATE requests SET attempts=attempts+1,sent=? WHERE ref=?');
  const retry = db.prepare('UPDATE requests SET attempts=attempts+1,due=? WHERE ref=?');
  let sending = false;
  return {
    submit(fields, now=Date.now()) {
      const payload = JSON.stringify(validate(fields));
      const fp = createHash('sha256').update(payload).digest('hex');
      const prior = duplicate.get(fp,now-600_000);
      if (prior) return prior.ref;
      const ref = 'REQ-'+randomBytes(8).toString('hex').toUpperCase();
      add.run(ref,now,payload,fp,now);
      return ref;
    },
    async drain(now=Date.now()) {
      if (sending || !send) return;
      const row = next.get(now);
      if (!row) return;
      sending = true;
      try {
        await send(row);
        done.run(Date.now(),row.ref);
      } catch {
        retry.run(now+Math.min(3600000,30000*2**Math.min(8,row.attempts)),row.ref);
        console.warn('Registration notification deferred',row.ref);
      } finally { sending = false; }
    }
  };
}
