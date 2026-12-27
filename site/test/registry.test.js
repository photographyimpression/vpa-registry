import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { STUDIO, observe, registry, database } from '../registry.js';
import nodemailer from 'nodemailer';
import { inbox, validate, mailing } from '../requests.js';
import { website, studioService } from '../server.js';

const target={id:'abcXYZ1234',version:1,declaration:'a'.repeat(24)};
const shot = {
  id:target.id,version:1,frames:480,title:'Glasses <test>',poster:STUDIO+'/media/'+target.id+'/1/poster.jpg',
  authenticity:{id:target.declaration,mode:'hybrid',studio:'Impression Photography',productTitle:'Glasses <test>',
    version:1,capturedAt:'2026-01-31',declaredAt:'2026-02-01T00:00:00Z',studioVerified:true,noGenerativeAi:false,
    photographedAngles:48,processing:'sRGB & resizing',disclosure:'AI-assisted transitions possible.',
    statement:'48 camera views',reconstruction:'The studio compared this to the photographs.'}
};
const mock=(m=shot,b=1)=>async path=>path.endsWith('.json')?JSON.stringify(m):Buffer.from([255,216,b,255,217]);
const valid={name:'Visitor',email:'person@example.org',product:'Frame 2',notes:'Check this model.'};
async function listen(t,app) {
  app.listen(0,'127.0.0.1');await once(app,'listening');t.after(()=>app.close());
  return 'http://127.0.0.1:'+app.address().port;
}

test('a trusted published version, studio, approval, processing and preview are all required',async ()=>{
  assert.ok(await observe(target,mock()));
  for (const a of [{studioVerified:false},{mode:'other'},{studio:'Wrong studio'},{version:2},{capturedAt:'2026-02-31'},
    {productTitle:'Different item'},{disclosure:''},{id:'0'.repeat(24)},{noGenerativeAi:true},{photographedAngles:0},{processing:''}]) {
    assert.equal(await observe(target,mock({...shot,authenticity:{...shot.authenticity,...a}})),null);
  }
  assert.equal(await observe({...target,id:'../elsewhere'},()=>assert.fail()),null);
  assert.equal(await observe(target,mock({...shot,poster:'https://elsewhere.invalid'})),null);
  assert.equal(await observe(target,async path=>path.endsWith('.json')?JSON.stringify(shot):null),null);
  const plain={...shot,authenticity:{id:target.declaration,studio:'Impression Photography',productTitle:shot.title,version:1,
    noGenerativeAi:true,processing:'Resized.',declaredAt:'2026-02-01T00:00:00Z'}};
  const o=await observe(target,mock(plain));
  assert.equal(JSON.parse(o.facts).angles,undefined);
  assert.equal(JSON.parse(o.facts).date,undefined);
});

test('records pin the exact declaration and preview, deduplicate and stay revoked',async ()=>{
  const db=database(':memory:');
  let read=mock();
  const r=registry(db,t=>observe(t,read));
  const [a,b]=await Promise.all([r.sync(target),r.sync(target)]);
  assert.equal(a.code,b.code);
  assert.equal((await r.lookup(a.code)).status,200);
  read=mock(shot,2);
  assert.equal((await r.lookup(a.code)).status,410);
  assert.equal(await r.sync(target),null);
  read=mock({...shot,authenticity:{...shot.authenticity,processing:'Different'}});
  assert.equal((await r.lookup(a.code)).status,410);
  db.prepare('UPDATE records SET revoked=?').run('now');
  read=mock();
  assert.equal(await r.sync(target),null);
  assert.equal((await r.lookup(a.code)).status,410);
  db.close();
});

test('public website cannot register records, fake IDs never match, changed or offline source fails closed',async t=>{
  const db=database(':memory:');
  let read=mock();
  const r=registry(db,t=>observe(t,read));
  const internal=await listen(t,studioService(r));
  const url=await listen(t,website({db,registry:r,inbox:inbox(db),origin:'https://www.vparegistry.com'}));
  const post={method:'POST',body:JSON.stringify(target),headers:{'Content-Type':'application/json'}};
  assert.equal((await fetch(url+'/check',post)).status,405);
  for (const path of ['/api/certify','/api/stripe/checkout','/api/watermark']) assert.equal((await fetch(url+path,post)).status,404);
  const {code}=await (await fetch(internal+'/check',post)).json();
  for (const path of ['/id/DEMO-123','/id/VPA-NEW-123','/id/VPA-0000000000000000']) assert.equal((await fetch(url+path)).status,404);
  const page=await fetch(url+'/verification?id='+code.toLowerCase());
  assert.equal(page.url,url+'/id/'+code);
  const s=await page.text();
  assert.match(s,/Glasses &lt;test&gt;/);assert.doesNotMatch(s,/<test>/);
  assert.match(s,/48<\/dd>/);assert.match(s,/480<\/dd>/);assert.match(s,/AI-assisted/);
  assert.match(s,/<p class="editing">Editing disclosure: AI-assisted transitions possible\.<\/p>/);
  assert.doesNotMatch(s,/class="notice"|<strong>Editing disclosure<\/strong>/);
  assert.match(s,/VPA Verified/);assert.match(s,/Studio declaration and image match/);
  assert.doesNotMatch(s,/AI-free|independently certified|share ownership|live video review/i);
  assert.match(page.headers.get('x-robots-tag'),/noindex/);
  read=mock({...shot,version:2});
  assert.equal((await fetch(page.url)).status,410);
  read=()=>{throw Error('upstream failed')};
  const down=await fetch(page.url);
  assert.equal(down.status,503);assert.doesNotMatch(await down.text(),/Record matched/);
  for (const path of ['/','/terms','/privacy','/verification','/pricing','/dashboard','/register','/api/health','/style.css']) assert.equal((await fetch(url+path)).status,200);
  db.close();
});

test('manual form rejects bad input and cross-site posts, shows a private receipt after storage only',async t=>{
  const db=database(':memory:');
  const url=await listen(t,website({db,registry:registry(db),inbox:inbox(db),origin:'https://www.vparegistry.com'}));
  const post=(o,origin)=>fetch(url+'/api/register',{method:'POST',body:new URLSearchParams(o),headers:origin?{origin}:{}});
  for (const extra of [{name:''},{email:'a@b.ca\nBcc:ab'},{url:'file:///tmp'},{website:'bot'},{product:42},{notes:'x'.repeat(1801)}])
    assert.throws(()=>validate({...valid,...extra}));
  assert.equal((await fetch(url+'/register')).headers.get('referrer-policy'),'same-origin');
  assert.equal((await fetch(url+'/verification')).headers.get('referrer-policy'),'no-referrer');
  assert.equal((await post(valid,'null')).status,403);
  assert.equal((await post(valid,'https://example.org')).status,403);
  const retry=await post({...valid,email:'bad'});
  assert.equal(retry.status,400);
  assert.equal(retry.headers.get('referrer-policy'),'same-origin');
  assert.equal((await fetch(url+'/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:'{'})).status,400);
  const receipt=await post(valid,'https://www.vparegistry.com');
  assert.match(receipt.url,/\/received\/REQ-/);
  const html=await receipt.text();
  assert.match(html,/Request received/);assert.doesNotMatch(html,/person@example.org/);
  assert.equal((await post(valid)).url,receipt.url);
  assert.equal(db.prepare('SELECT count(*) AS n FROM requests').get().n,1);
  assert.equal(db.prepare('SELECT count(*) AS n FROM records').get().n,0);
  for (let i=0;i<4;i++) await post(valid);
  assert.equal((await post(valid)).status,429);
  db.close();
  const failed=await listen(t,website({db,inbox:{submit(){throw Error('disk failure')}},origin:'https://www.vparegistry.com'}));
  const fail=await fetch(failed+'/api/register',{method:'POST',body:new URLSearchParams(valid)});
  assert.equal(fail.status,503);assert.match(await fail.text(),/could not be saved/);
});

test('notification failures persist for retry across restarts and repeated clicks do not duplicate requests',async t=>{
  const temp=mkdtempSync(join(tmpdir(),'vpa-test-'));
  t.after(()=>rmSync(temp,{recursive:true,force:true}));
  const path=join(temp,'test.db');
  let db=database(path);
  const q=inbox(db,async()=>{throw Error('offline')});
  const ref=q.submit(valid,100);
  assert.equal(q.submit(valid,110),ref);
  await q.drain(200);
  db.close();
  db=database(path);
  const seen=[];
  const w=inbox(db,async r=>seen.push(r.ref));
  await w.drain(1000);assert.equal(seen.length,0);
  await Promise.all([w.drain(40000),w.drain(40000)]);
  await w.drain(80000);assert.deepEqual(seen,[ref]);
  db.close();
});

test('the form queues an owner-only notification with a reply address and the saved reference', async t => {
  const db = database(':memory:');
  const out = [];
  const formatter = nodemailer.createTransport({ jsonTransport:true });
  t.mock.method(nodemailer, 'createTransport', () => ({
    async sendMail(data) {
      const result = await formatter.sendMail(data);
      out.push(result);
      return { accepted:result.envelope.to, rejected:[] };
    }
  }));
  const queue = inbox(db, mailing({SMTP_HOST:'localhost', MAIL_TO:'owner@example.org', MAIL_FROM:'VPA <registry@example.org>'}));
  const origin = 'https://www.vparegistry.com';
  const url = await listen(t,website({db,registry:registry(db),inbox:queue,origin}));
  const saved = await fetch(url+'/api/register',{ method:'POST', body:new URLSearchParams(valid), headers:{origin} });
  const ref = saved.url.split('/').at(-1);
  assert.match(ref,/^REQ-[0-9A-F]{16}$/);
  assert.equal(out.length,0);
  await queue.drain();
  await queue.drain();
  assert.equal(out.length,1);
  assert.deepEqual(out[0].envelope.to,['owner@example.org']);
  const mail = JSON.parse(out[0].message);
  assert.ok(mail.subject.includes(ref));
  assert.ok(mail.text.includes(valid.product) && mail.text.includes(valid.notes));
  assert.ok(JSON.stringify(mail.replyTo).includes(valid.email));
  assert.ok(db.prepare('SELECT sent FROM requests WHERE ref=?').get(ref).sent);
  db.close();
});
