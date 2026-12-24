import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import QRCode from 'qrcode';

// Use the original VPA seal, icons and April 2026 photo overlay, including
// the printed heading, guilloche and scan instructions. Only serve named files.
const source = name => new URL('../public/' + name, import.meta.url);
const file = name => readFileSync(source(name));
sharp.cache(false);
sharp.concurrency(1);
export const assets = new Map([
  ['/style.css', ['text/css; charset=utf-8',readFileSync(new URL('./public/style.css',import.meta.url))]],
  ['/seal.png', ['image/png',file('vpa-logo-192.png')]],
  ['/seal.webp', ['image/webp',await sharp(file('vpa-logo-square.png')).resize(768).webp({quality:92}).toBuffer()]],
  ['/favicon.ico', ['image/x-icon',file('favicon.ico')]],
  ['/favicon-32.png', ['image/png',file('favicon-32.png')]],
  ['/apple-touch-icon.png', ['image/png',file('apple-touch-icon.png')]]
]);

for (const family of ['inter','playfair-display']) {
  const folder=new URL('./',import.meta.resolve('@fontsource-variable/'+family+'/files/'+family+'-latin-wght-normal.woff2'));
  for (const style of family==='inter'?['normal']:['normal','italic']) {
    assets.set('/'+family+'-'+style+'.woff2',['font/woff2',readFileSync(new URL(family+'-latin-wght-'+style+'.woff2',folder))]);
  }
  assets.set('/'+family+'-license.txt',['text/plain; charset=utf-8',readFileSync(new URL('../LICENSE',folder))]);
}
assets.set('/print.js',['text/javascript; charset=utf-8',readFileSync(new URL('./public/print.js',import.meta.url))]);

// The QR is a direct HTTPS link. The 33-module symbol plus four quiet
// modules on every side prints at exactly 4 pixels per module in the template.
export const certificateUrl = code => 'https://www.vparegistry.com/id/' + code;
export function qr(code, scale=12) {
  return QRCode.toBuffer(certificateUrl(code), {type:'png',errorCorrectionLevel:'M',margin:4,scale});
}
const width = 2500, top = 1960, height = width - top;
const template = await sharp(file('banner-template.png')).extract({top,left:0,width,height}).png().toBuffer();
const backing = await sharp({create:{width,height:185,channels:4,background:'#081e30de'}}).png().toBuffer();

async function banner(record) {
  // The template's QR opening is 175px at (2309, 2317). A white
  // surround keeps the quiet zone intact over black or transparent art.
  const label = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2500" height="540">
    <text x="748" y="460" fill="#ffdd94" font-family="DejaVu Sans Mono,monospace" font-weight="bold" font-size="36" letter-spacing="1">${record.code}</text>
    ${record.hybrid ? '<text x="1810" y="437" text-anchor="middle" fill="white" font-family="DejaVu Sans,sans-serif" font-size="29">Photographed source</text><text x="1810" y="479" text-anchor="middle" fill="#ffdd94" font-family="DejaVu Sans,sans-serif" font-size="27">See editing details</text>':''}
    <rect x="2307" y="356" width="179" height="178" rx="3" fill="white"/>
  </svg>`);
  return sharp({create:{width,height,channels:4,background:'#00000000'}})
    .composite([
      {input:backing,left:0,top:355},
      {input:template,left:0,top:0},
      {input:label,left:0,top:0},
      {input:await qr(record.code,4),left:2315,top:363}
    ]).png().toBuffer();
}

// Render one full-size image at a time. All callers first revalidate their
// record. Cached bytes are never used to decide whether a record is current.
export function artwork() {
  const cache = new Map();
  const jobs = new Map();
  let tail = Promise.resolve(), bytes = 0;
  return function make(record, kind) {
    const key = record.code + '/' + kind;
    if (cache.has(key)) return cache.get(key);
    if (jobs.has(key)) return jobs.get(key);
    if (jobs.size >= 4) throw new Error('Image service busy');
    const work = tail.then(async () => {
      const strip = await banner(record);
      const layers = [{input:strip,left:0,top}];
      const data = kind==='banner.png'
        ? await sharp({create:{width,height:width,channels:4,background:'#00000000'}})
          .composite(layers).png({compressionLevel:5}).toBuffer()
        : await sharp(record.image,{limitInputPixels:25_000_000})
          .autoOrient().resize(width,width,{fit:'contain',background:'white'}).composite(layers)
          .jpeg({quality:94,chromaSubsampling:'4:4:4'}).toBuffer();
      cache.set(key,data);
      bytes+=data.length;
      while (bytes>8_000_000) {
        const oldest=cache.keys().next().value;
        bytes-=cache.get(oldest).length;
        cache.delete(oldest);
      }
      return data;
    }).finally(()=>jobs.delete(key));
    jobs.set(key,work);
    tail=work.catch(()=>{});
    return work;
  };
}
