import { createServer } from 'node:http';
import { artwork, assets, qr } from './artwork.js';
import * as pages from './pages.js';
import { CODE, targetOK } from './registry.js';

const media = /^\/id\/(VPA-[0-9A-F]{16})\/(qr\.png|preview\.jpg|banner\.png|photo\.jpg)$/i;
const registration = /^\/(pricing|enterprise|montreal|signup|login|dashboard(?:\/.*)?)$/;
const problem = (status, message) => Object.assign(new Error(message),{status});

async function body(req) {
  let size=0;
  const chunks=[];
  for await (const b of req) {
    if ((size+=b.length)>16384) throw problem(413,'Please shorten your request.');
    chunks.push(b);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  const type = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
  if (type === 'application/x-www-form-urlencoded') return Object.fromEntries(new URLSearchParams(raw));
  if (type !== 'application/json') throw problem(415,'Use the registration form to send your request.');
  try { return JSON.parse(raw); } catch { throw problem(400,'Please check the request format.'); }
}

function respond(res, status, data, mime='text/html; charset=utf-8') {
  res.writeHead(status,{'Content-Type':mime});
  res.end(data);
}
const json = (res,status,data)=>respond(res,status,JSON.stringify(data),'application/json; charset=utf-8');
function go(res,path) {
  res.writeHead(303, {Location:path});
  res.end();
}

function limit() {
  const buckets = new Map();
  return (key, max) => {
    const now = Date.now();
    if (buckets.size>5000) {
      for (const [ip,b] of buckets) if (b.end<=now) buckets.delete(ip);
      if (buckets.size>5000 && !buckets.has(key)) return false;
    }
    let b=buckets.get(key);
    if (!b || b.end<=now) {
      b = {end:now+600000,count:0};
      buckets.set(key,b);
    }
    return ++b.count<=max;
  };
}

export function website({ registry, inbox, origin, db, proxy=false }) {
  const allow = limit(), makeImage = artwork();
  return createServer({requestTimeout:15000}, async (req,res)=>{
    res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Cache-Control','no-store');
    const ip = proxy && req.headers['x-real-ip'] || req.socket.remoteAddress;
    try {
      const url = new URL(req.url,origin);
      const path = url.pathname.replace(/\/+$/,'') || '/';
      // Browsers can send Origin: null for form posts under no-referrer.
      // Retain the same-origin check even on retry after a validation error.
      if (path==='/register' || path==='/api/register') res.setHeader('Referrer-Policy','same-origin');
      if (path==='/api/register' && req.method==='POST') {
        const api = req.headers['content-type']?.startsWith('application/json');
        let fields;
        try {
          if ((req.headers.origin && req.headers.origin!==origin) || req.headers['sec-fetch-site']==='cross-site') throw problem(403,'Please submit from the VPA registration page.');
          if (!allow('form'+ip,8)) throw problem(429,'Too many requests. Please try again in ten minutes.');
          fields = await body(req);
          const ref = inbox.submit(fields);
          if (api) return json(res,201,{ref,status:'pending'});
          return go(res,'/received/'+ref);
        } catch (err) {
          const status = err.status || 503;
          const msg = err.status ? err.message : 'Your request could not be saved. Please try again later.';
          if (api) return json(res,status,{error:msg});
          return respond(res,status,pages.form(msg,fields));
        }
      }
      if (path.startsWith('/api/') && path!=='/api/health') return json(res,404,{error:'Unavailable'});
      if (!['GET','HEAD'].includes(req.method)) return respond(res,405,'Method unavailable','text/plain');
      if (assets.has(path)) {
        const [type,bytes]=assets.get(path);
        res.setHeader('Cache-Control',/\.(css|js)$/.test(path)?'no-cache':'public, max-age=86400');
        return respond(res,200,bytes,type);
      }
      if (path==='/api/health') {
        db.prepare('SELECT 1 FROM requests LIMIT 1').get();
        return json(res,200,{ok:true});
      }
      if (path==='/robots.txt') return respond(res,200,'User-agent: *\nDisallow: /id/\nDisallow: /received/\n','text/plain');
      if (path==='/mark.svg') return go(res,'/seal.png');
      if (path==='/') return respond(res,200,pages.home());
      if (path==='/register') return respond(res,200,pages.form());
      if (path==='/privacy'||path==='/terms') return respond(res,200,pages.info(path.slice(1)));
      if (path==='/cookies') return go(res,'/privacy');
      if (registration.test(path)) return go(res,'/register');
      if (path==='/solutions'||path==='/platform') return go(res,'/#how');
      if (/^\/received\/REQ-[A-F0-9]{16}$/.test(path)) {
        const ref=path.slice(10);
        if (db.prepare('SELECT 1 FROM requests WHERE ref=?').get(ref)) return respond(res,200,pages.receipt(ref));
      }
      if (path==='/verify'||path==='/verification') {
        if (!url.searchParams.has('id')) return respond(res,200,pages.search());
        const code = url.searchParams.get('id').toUpperCase().replace(/\s/g,'');
        if (!CODE.test(code)) return respond(res,400,pages.search('Enter the full VPA ID, including the dash and all 16 characters.'));
        return go(res,'/id/'+code);
      }
      if (path.startsWith('/id/')) {
        res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
        const file = media.exec(path);
        if (file) {
          const code=file[1].toUpperCase(), name=file[2].toLowerCase();
          const source=name==='photo.jpg' || name==='preview.jpg';
          const render=name==='banner.png' || name==='photo.jpg';
          if (!allow((render?'create':'view')+ip,render?60:720)) return respond(res,429,'Try again later','text/plain');
          try {
            const result=await registry.lookup(code,source);
            if (result.status!==200) return respond(res,result.status,'Image unavailable','text/plain');
            const bytes=name==='qr.png'?await qr(code):name==='preview.jpg'?result.image:await makeImage(result,name);
            const disposition=url.searchParams.has('download')?'attachment':'inline';
            res.setHeader('Content-Disposition',disposition+'; filename="'+code+'-'+name+'"');
            res.setHeader('Content-Length',bytes.length);
            return respond(res,200,bytes,name.endsWith('.png')?'image/png':'image/jpeg');
          } catch { return respond(res,503,'Image check unavailable','text/plain'); }
        }
        const code = path.slice(4).toUpperCase();
        if (!allow('check'+ip,180)) return respond(res,429,pages.search('Please try again in ten minutes.'));
        if (CODE.test(code)) {
          const result = await registry.lookup(code);
          if (result.status===200) return respond(res,200,pages.record(result));
          if (result.status===410) return respond(res,410,pages.search('This verification is no longer current. Ask the seller for the latest VPA seal.'));
        }
        return respond(res,404,pages.search('We couldn’t find that VPA ID. Check the number on the seal or request a manual review.'));
      }
      return respond(res,404,pages.search('This page could not be found.'));
    } catch {
      return respond(res,503,pages.search('The studio publication is unavailable. We couldn’t verify this image. Please try again later.'));
    }
  });
}

// Separate listener on the private deployment network, never published by nginx.
export function studioService(registry) {
  return createServer({requestTimeout:15000},async (req,res)=>{
    if (req.method!=='POST' || req.url!=='/check') return json(res,404,{});
    try {
      const target=await body(req);
      if (!targetOK(target)) return json(res,400,{});
      const record=await registry.sync(target);
      return json(res,record?200:409,record || {});
    } catch (err) { return json(res,err.status || 503,{}); }
  });
}
