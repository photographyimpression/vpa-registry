import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import jsQR from 'jsqr';
import { website } from '../server.js';
import { database, registry } from '../registry.js';
import { approve, revoke } from '../review.js';
import { inbox } from '../requests.js';

const reviewer={reviewed:'2026-02-01',reviewer:'Private reviewer',evidence:'Private evidence ref',
  matched:true,photoConfirmed:true,public:{product:'Frame & model',studio:'Another studio',date:'2026-01-25',
    processing:'Background simplified.',aiAssisted:true,disclosure:'AI-assisted background.'}};
const img=await sharp({create:{width:1000,height:1200,channels:3,background:'#e5eef3'}})
  .withMetadata({orientation:6}).jpeg().toBuffer();
const setup=async t=>{
  const db=database(':memory:');
  const queue=inbox(db);
  const ref=queue.submit({name:'Private applicant',email:'private@example.org',company:'Private company',
    product:'Private description',notes:'private note',reviewed:'2026-02-01',matched:true});
  const r=registry(db);
  const app=website({db,inbox:queue,registry:r,origin:'https://www.vparegistry.com'});
  app.listen(0,'127.0.0.1');await once(app,'listening');t.after(()=>{app.close();db.close()});
  return {db,r,ref,url:'http://127.0.0.1:'+app.address().port};
};

test('the original seal and buyer question lead, review requests stay separate from approvals',async t=>{
  const {url,db,ref}=await setup(t);
  for (const page of ['/','/terms','/privacy','/verification','/register','/received/'+ref]) {
    const res=await fetch(url+page);assert.equal(res.status,200);
    const html=await res.text();
    assert.doesNotMatch(html,/share ownership|common ownership|same owner|share an owner|independent certification|behind the.{0,15}product image|private@example/i);
    assert.match(html,/\/seal\.png/);
    if(page==='/') { assert.match(html,/Is this a real<br><em>product photo\?/);assert.match(html,/AI can create/); }
    if(page==='/register') assert.match(html,/video call/);
  }
  for(const asset of ['/seal.webp','/seal.png','/favicon.ico','/favicon-32.png','/apple-touch-icon.png','/inter-normal.woff2','/print.js']) {
    const response=await fetch(url+asset);assert.equal(response.status,200);await response.arrayBuffer();
  }
  for (const path of ['/api/approve','/api/certify','/api/watermark','/check','/admin.js','/review.js']) {
    const res=await fetch(url+path,{method:'POST',body:JSON.stringify(reviewer)});
    assert.ok([404,405].includes(res.status));
  }
  assert.equal(db.prepare('SELECT count(*) AS n FROM reviews').get().n,0);
  assert.equal((await fetch(url+'/id/'+ref)).status,404);
  for(const props of [{matched:false},{photoConfirmed:undefined},{reviewer:''},{evidence:''},{reviewed:'2039-01-01'},
    {reviewed:'2026-02-30'},{reviewed:'2026-01-01'},{public:{...reviewer.public,disclosure:''}}]) {
    await assert.rejects(approve(db,ref,{...reviewer,...props},img));
  }
  await assert.rejects(approve(db,ref,reviewer,Buffer.from('invalid')));
  await assert.rejects(approve(db,'REQ-0000000000000001',reviewer,img));
  assert.equal(db.prepare('SELECT count(*) AS n FROM reviews').get().n,0);
});

async function readQr(bytes,size) {
  let input=sharp(bytes);
  if(size) input=input.extract({left:2295,top:2305,width:198,height:195}).resize(size);
  const {data,info}=await input.ensureAlpha().raw().toBuffer({resolveWithObject:true});
  return jsQR(new Uint8ClampedArray(data),info.width,info.height)?.data;
}

test('one live review can certify another studio’s photograph, with verifiable exports and no private data',async t=>{
  const {db,ref,url,r}=await setup(t);
  const code=await approve(db,ref,reviewer,img);
  await assert.rejects(approve(db,ref,reviewer,img),/already recorded/);
  assert.match(code,/^VPA-[A-F0-9]{16}$/);
  const path='/id/'+code, base=url+path;
  const page=await fetch(base);
  const html=await page.text();
  assert.match(html,/Live video review/);assert.match(html,/Frame &amp; model/);assert.match(html,/Another studio/);
  assert.match(html,/AI-assisted background/);assert.doesNotMatch(html,/Private |example.org|REQ-|Impression Photography|360° publication|Playback frames/i);
  assert.ok(!('image' in await r.lookup(code)));
  const original=await fetch(base+'/preview.jpg');
  const preview=await sharp(Buffer.from(await original.arrayBuffer())).metadata();
  assert.equal(preview.exif,undefined);assert.equal(preview.width,1200);
  for (const asset of ['qr.png','banner.png','photo.jpg']) {
    const response=await fetch(base+'/'+asset+'?download');
    assert.equal(response.status,200);
    assert.equal(response.headers.get('cache-control'),'no-store');
    assert.match(response.headers.get('content-disposition'),/attachment/);
    const bytes=Buffer.from(await response.arrayBuffer());
    assert.equal(await readQr(bytes,asset==='qr.png'?undefined:198),'https://www.vparegistry.com'+path);
    if (asset!=='qr.png') {
      const {width,height,hasAlpha}=await sharp(bytes).metadata();assert.deepEqual([width,height],[2500,2500]);
      assert.equal(hasAlpha,asset==='banner.png');
      assert.equal(await readQr(bytes,110),'https://www.vparegistry.com'+path);
    }
  }
  assert.equal((await fetch(base+'/other.jpg')).status,404);
  assert.equal(revoke(db,code),1);assert.equal(revoke(db,code),0);
  for (const suffix of ['','/preview.jpg','/qr.png','/banner.png','/photo.jpg']) assert.equal((await fetch(base+suffix)).status,410);
  await assert.rejects(approve(db,ref,reviewer,img));
});

test('live review of an existing ID preserves the link, cannot override a revoked or changed publication',async t=>{
  const db=database(':memory:');t.after(()=>db.close());
  const t1={id:'QWERTY1234',version:1,declaration:'7'.repeat(24)};
  const evidence={facts:JSON.stringify({studio:'Original',product:'Product',date:'2026-01-25'}),image:img,
    preview:createHash('sha256').update(img).digest('hex')};
  let current=evidence;
  const r=registry(db,async()=>current);
  const {code}=await r.sync(t1);
  assert.equal((await r.lookup(code)).reviewed,undefined);
  current=null;
  await assert.rejects(approve(db,code,reviewer,null,r));
  current=evidence;
  assert.equal(await approve(db,code,reviewer,null,r),code);
  const approved=await r.lookup(code);
  assert.equal(approved.reviewed,reviewer.reviewed);assert.equal(approved.product,'Product');
  current={...evidence,preview:'changed'};
  assert.equal((await r.lookup(code)).status,410);
  current=evidence;
  assert.equal(revoke(db,code),1);
  assert.equal(await r.sync(t1),null);
  assert.equal((await r.lookup(code)).status,410);
});

test('a damaged stored image fails closed and never gets a current certificate',async t=>{
  const {db,r,ref}=await setup(t);
  const code=await approve(db,ref,reviewer,img);
  db.prepare("UPDATE reviews SET preview=x'0102' WHERE code=?").run(code);
  assert.equal((await r.lookup(code)).status,410);
});
