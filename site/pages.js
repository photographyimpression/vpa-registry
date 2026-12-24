const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date = s => s ? new Intl.DateTimeFormat('en-CA',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(s)) : 'Not recorded';
const logo = `<a class="brand" href="/" aria-label="VPA Registry home"><img src="/seal.png" width="52" height="52" alt=""><span>VPA Registry</span></a>`;
const arrow = '<span aria-hidden="true">↗</span>';
const page = (title, body, privatePage=false) => `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | VPA Registry</title>
<meta name="description" content="Was a real product photographed? Check the registered photo, the studio’s evidence and any disclosed AI edits. Request live product verification with VPA Registry.">
${privatePage?'<meta name="robots" content="noindex,nofollow,noarchive">':''}
<link rel="stylesheet" href="/style.css"><link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
</head><body><a class="skip" href="#main">Skip to content</a>
<header><nav class="wrap">${logo}<a class="guide-link" href="/#how">How it works</a><a class="verify" href="/verification">Verify a photo</a><a class="request" href="/register">Get certified ${arrow}</a></nav></header>
<main id="main">${body}</main>
<footer><div class="wrap"><div>${logo}<p>Verified Product Authenticity</p></div>
<div class="links"><a href="/verification">Verify a photo</a><a href="/register">Request a review</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></div></div></footer>
</body></html>`;

const lookup = `<form method="get" action="/verification" class="lookup">
<label for="id">Enter the ID on the VPA seal</label><div class="lookup-row"><input name="id" id="id" type="text" maxlength="48" autocomplete="off" placeholder="VPA-…" spellcheck="false" autocapitalize="characters" required>
<button>Verify photo <span aria-hidden="true">→</span></button></div></form>`;

// Engraved linework frames the original medallion without displaying a sample
// certificate, a customer's image or a QR that doesn't verify a real record.
const rosette = `<div class="medallion" aria-hidden="true"><svg viewBox="-260 -260 520 520" fill="none" stroke="currentColor">
  <defs><ellipse id="petal" rx="183" ry="237"/></defs>
  ${Array.from({length:36},(_,i)=>`<use href="#petal" transform="rotate(${i*5})"/>`).join('')}
  <circle r="247" stroke-dasharray="1 5" stroke-width="3"/><circle r="256"/><circle r="172" stroke-width="2"/>
  </svg><img src="/seal.webp" width="768" height="768" alt=""></div>`;

export function home() {
  return page('Is this a real product photo?',`<section class="hero"><div class="wrap hero-grid"><div>
  <p class="eyebrow">Product image verification</p>
  <h1>Is this a real<br><em>product photo?</em></h1>
  <p class="intro">AI can create a convincing image of a product that never existed. Scan the VPA seal to see what was photographed, compare the details and check how the image was edited.</p>
  ${lookup}<p class="hint">On a 360° view, tap the seal or scan its QR code.</p></div>${rosette}</div></section>
  <section class="wrap guide" id="how"><p class="eyebrow">How it works</p><h2>From the camera to the customer</h2>
  <div class="columns">
    <article><span>01</span><h3>Start with a real photograph</h3><p>The studio identifies the product and explains how it captured the image. The certificate records any edits the studio reports, including AI-assisted work.</p></article>
    <article><span>02</span><h3>Check the evidence</h3><p>VPA checks a published image and its capture details against the registered copy. For a live review, a reviewer also compares the photograph with the product on a video call.</p></article>
    <article><span>03</span><h3>Scan before you buy</h3><p>Compare the shape, markings and finish in the listing with the photo on the certificate. Look for the review method and any reconstructed angles in a 360° view.</p></article>
  </div></section>
  <section class="wrap call"><div><p class="eyebrow">For studios, brands and sellers</p><h2>Give buyers a photo they can check</h2><p>Show the product and its original photographs in a live video review. If they match, VPA can issue a certificate with a seal and a QR code for your images.</p></div><a class="button" href="/register">Request a review ${arrow}</a></section>`);
}

export function search(message='') {
  return page('Verify a photo',`<section class="wrap narrow"><p class="eyebrow">Certificate lookup</p><h1>Verify a photo</h1>
  <p>Check that the photo on the certificate matches the product you’re looking at. Compare the details even if the seal looks familiar.</p>
  ${message?`<p class="alert" role="alert">${esc(message)}</p>`:''}${lookup}
  <p class="small">Have an older certificate or see a mismatch? <a href="/register">Request a manual check</a> and include the original reference.</p></section>`,!!message);
}

export function form(message='', values={}) {
  const field = (key,label,size,required=true,type='text',auto='off') => `<label>${label}${required?'':' <span>(optional)</span>'}
    <input type="${type}" name="${key}" autocomplete="${auto}" maxlength="${size}" ${required?'required':''} value="${esc(typeof values?.[key]==='string'?values[key].slice(0,size):'')}"></label>`;
  return page('Request a live product review',`<section class="wrap request-grid"><div class="aside">
    <p class="eyebrow">For studios, brands and sellers</p><h1>Request a <em>live review</em></h1>
    <p>Tell us about the product and its photos. We’ll contact you by email to arrange a video call.</p>
    <p>Have the product and the original photographs ready. A VPA reviewer will compare visible details, ask about edits and check which images came from the camera.</p>
    <p>After approval, you’ll receive a certificate and a scannable banner for the reviewed photo.</p>
    <p class="small">Submitting a request is free. Certification requires a review.</p></div>
    <form class="paper" action="/api/register" method="post">
      ${message?`<p class="alert" role="alert">${esc(message)}</p>`:''}
      <div class="pair">${field('name','Your name',100,true,'text','name')}${field('email','Email',254,true,'email','email')}</div>
      ${field('company','Company or studio',160,false,'text','organization')}
      ${field('product','Product name or model',180)}
      ${field('url','Product or photo link',700,false,'url')}
      <label>Review details <span>(optional)</span><textarea name="notes" rows="4" maxlength="1800" placeholder="Include photography details, a VPA ID, or a good time and time zone for the call.">${esc(typeof values?.notes==='string'?values.notes.slice(0,1800):'')}</textarea></label>
      <label hidden aria-hidden="true">Leave blank<input name="website" tabindex="-1" autocomplete="off"></label>
      <p class="small">Use public links only. We use your details to review and follow up on this request. <a href="/privacy">Privacy</a></p>
      <button>Send request ${arrow}</button>
    </form></section>`,!!message);
}

export function receipt(ref) {
  return page('Request received',`<section class="wrap narrow"><p class="eyebrow">Awaiting review</p><h1>Request received</h1>
    <p>Keep this request number for your records.</p><code>${esc(ref)}</code>
    <p>We’ll follow up by email. Your request is pending review.</p><a href="/">Back to VPA Registry</a></section>`,true);
}

export function record(r) {
  const rows = list=>list.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');
  const base='/id/'+r.code;
  const live=!!r.reviewed;
  const title=live?'Live product verification':'Product photography certificate';
  const source=r.version ? 'VPA matched the published preview, version and studio statement to the registered copy.' : '';
  const method=live?'Live video review':'Studio declaration and image match';
  const clip=r.angles?`The studio reports photographing this product from ${r.angles} angles and using those photographs to build a ${r.frames}-frame 360° view.`:'';
  return page(`${r.code} · ${title}`,`<section class="wrap record">
    <article class="certificate">
      <div class="certificate-head">
        <img class="seal" src="/seal.png" width="96" height="96" alt="">
        <div><p class="eyebrow">${title}</p><h1>VPA Verified</h1></div>
        <div class="number"><span>Certificate ID</span><code>${esc(r.code)}</code></div>
      </div>
      <div class="record-grid">
        <div class="proof">
          <a class="poster" href="${base}/photo.jpg" target="_blank" rel="noopener"><img src="${base}/photo.jpg" width="580" height="580" alt="Enlarge the image of ${esc(r.product)} with the VPA seal and QR code"></a>
          <a class="original" href="${base}/preview.jpg" target="_blank" rel="noopener">Inspect the photo without the banner ${arrow}</a>
        </div>
        <div class="result">
          <p class="verified"><span aria-hidden="true">✓</span> ${live?'Live review complete':'Studio declaration and photo matched'}</p>
          <h2>${live?'Product matched on camera':r.angles?'Real photos, reconstructed 360° view':'Real product photography'}</h2>
          <p>${live?`On ${date(r.reviewed)}, a VPA reviewer compared this photograph with the product shown live on video and confirmed the visible details matched.`:clip || 'The studio confirms it photographed the product shown here.'}</p>
          ${r.hybrid?`<p class="notice"><strong>Editing disclosure</strong> ${esc(r.disclosure)}</p>`:
            '<p class="editing">The studio reports no AI-generated product imagery.</p>'}
          <dl>${rows([['Product',r.product],['Verification method',method],['Photography studio',r.studio],...(r.date?[['Photographed',date(r.date)]]:[]),
            ...(r.angles?[['Photographed angles',r.angles]]:[]),...(r.frames?[['Playback frames',r.frames]]:[]),
            ['Issued',date(r.issued || r.created)]])}</dl>
          <div class="scan"><a href="${base}/qr.png" target="_blank" rel="noopener"><img src="${base}/qr.png" alt="Enlarge the QR code for this certificate" width="123" height="123"></a>
            <div><h3>Scan to verify</h3><p>Compare this photo with the listing. Check the markings, shape and finish.</p>
            <strong>vparegistry.com</strong></div></div>
        </div>
      </div>
      <div class="scope"><strong>What VPA checked</strong> ${source} ${live?'The live review covers the features visible on camera.':'The studio supplied the capture and editing details. This certificate covers the photography.'}</div>
    </article>
    <div class="tools">
      <button type="button" id="print" hidden>Print or save certificate</button>
      <a href="${base}/photo.jpg?download">Verified photo <span>JPG ↓</span></a>
      <a href="${base}/banner.png?download">Photo banner <span>PNG ↓</span></a>
      <a href="${base}/qr.png?download">QR code <span>PNG ↓</span></a>
    </div>
    <p class="use">Use this banner only on the photograph shown above. Each scan opens this certificate.</p>
    <section class="explain"><div><p class="eyebrow">Image details</p><h2>How the image was made</h2></div>
      <div>${r.statement?`<p>${esc(r.statement)}</p>`:''}${r.reconstruction?`<p>${esc(r.reconstruction)}</p>`:''}
      <p>${esc(r.processing)}${r.noRetouch?' The studio reports no product retouching.':''}</p>
      ${r.declared?`<p class="small">Studio declaration dated ${date(r.declared)} · Version ${r.version}</p>`:''}
      <p class="small"><a href="/verification">Check another photo</a> · <a href="/register">Report a mismatch</a></p></div>
    </section></section><script src="/print.js" defer></script>`,true);
}

export function info(kind) {
  const privacy = kind === 'privacy';
  const title = privacy ? 'Privacy' : 'Terms of use';
  return page(title,`<section class="wrap narrow"><p class="eyebrow">VPA Registry</p><h1>${title}</h1>
  ${privacy?`<h3>Review requests</h3><p>We store the contact and product details you submit and send them to the review team to follow up. Contact details, private notes and review evidence stay separate from public certificates. Please leave out passwords and payment details.</p>
  <h3>Public certificates</h3><p>Anyone with the ID can see the registered photo, product, studio, dates, review method and editing details. VPA checks linked studio publications when you open them. The registry serves the photo and QR code directly.</p>
  <p>The registry uses no advertising cookies. The server may process network addresses and request details to operate the service and limit abuse.</p>
  <p>For a correction or removal, use the <a href="/register">request form</a> with the product and reference. Include only the details needed to identify it.</p>`:
  `<h3>What the seal covers</h3><p>For linked studio publications, VPA checks the published image, version and studio declaration against the registered copy. The studio supplies capture and editing details. A live video review also checks that the visible features of the product match its photograph. Each certificate identifies the method used.</p>
  <p>AI-assisted editing and reconstructed frames can be part of a photographed product view. VPA relies on the stated evidence and does not run an AI detector or certify every playback frame.</p>
  <p>A certificate cannot guarantee brand origin, condition, value or which item a seller will ship. Scanning a copied code may open a genuine certificate for a different product. Compare the photograph and product details before relying on the seal.</p>
  <h3>Use of a seal</h3><p>Use the seal and QR banner only with the registered photograph. Keep the ID, review scope and editing disclosures intact.</p>
  <h3>Requests</h3><p>Submit only information you have permission to share. A request starts a manual review. To report an issue, include the certificate ID in the <a href="/register">request form</a>.</p>`}
  </section>`);
}
