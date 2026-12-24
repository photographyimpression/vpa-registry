const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date = s => s ? new Intl.DateTimeFormat('en-CA',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(s)) : 'Not recorded';
const logo = `<a class="brand" href="/" aria-label="VPA Registry home"><span>VPA</span> Registry</a>`;
const arrow = '<span aria-hidden="true">↗</span>';
const relation = 'VPA Registry and Impression Photography share ownership. VPA checks the published photography record. The studio is responsible for its statements about the shoot.';
const page = (title, body, privatePage=false) => `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | VPA Registry</title>
<meta name="description" content="Check a product photography record or ask VPA Registry to review a product for registration.">
${privatePage?'<meta name="robots" content="noindex,nofollow,noarchive">':''}
<link rel="stylesheet" href="/style.css"><link rel="icon" href="/mark.svg" type="image/svg+xml">
</head><body><a class="skip" href="#main">Skip to content</a>
<header><nav class="wrap">${logo}<a class="verify" href="/verification">Check a record</a><a class="request" href="/register">Request registration ${arrow}</a></nav></header>
<main id="main">${body}</main>
<footer><div class="wrap"><div>${logo}<p>Product photography records · Montréal</p></div>
<div class="links"><a href="/verification">Check a record</a><a href="/register">Register a product</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></div>
<p class="affiliation">${relation} A match does not establish brand authenticity, ownership, condition or value.</p></div></footer>
</body></html>`;

const lookup = `<form method="get" action="/verification" class="lookup">
<label for="id">VPA record ID</label><div class="lookup-row"><input name="id" id="id" type="text" maxlength="48" placeholder="VPA-…" spellcheck="false" autocapitalize="characters" required>
<button>Check record <span aria-hidden="true">→</span></button></div></form>`;

// A line drawing, never an example presented as a registered client product.
const drawing = `<svg class="lens" viewBox="0 0 480 410" aria-hidden="true" fill="none" stroke="currentColor">
<circle cx="240" cy="205" r="175" opacity=".25"/><circle cx="240" cy="205" r="152" opacity=".55" stroke-dasharray="1 7" stroke-width="6"/>
<circle cx="240" cy="205" r="133" opacity=".35"/><ellipse cx="240" cy="205" rx="231" ry="69" transform="rotate(-18 240 205)" stroke-width="1.2" opacity=".6"/>
<g stroke-linecap="round" stroke-width="1.6">${Array.from({length:8},(_,i)=>`<path d="M161 98 L251 143 L291 168" transform="rotate(${i*45} 240 205)" />`).join('')}</g>
<circle cx="240" cy="205" r="55" stroke-width="1.4"/><circle cx="240" cy="205" r="46" opacity=".35"/>
<path d="M218 205l15 16 32-35" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M240 11v40m0 309v39M45 205h40m310 0h40" opacity=".8"/><circle cx="393" cy="106" r="5" fill="currentColor"/>
</svg>`;

export function home() {
  return page('Check a photography record',`<section class="hero"><div class="wrap hero-grid"><div>
  <p class="eyebrow">Product photography registry</p>
  <h1>Behind the<br><em>product image.</em></h1>
  <p class="intro">See who photographed a product, how the images were prepared and whether the published 360° view still matches its record.</p>
  ${lookup}<p class="hint">You’ll find the ID inside the VPA badge on a product viewer.</p></div>${drawing}</div></section>
  <section class="wrap guide" id="how"><p class="eyebrow">What a match means</p><h2>Three things you can check</h2>
  <div class="columns">
    <article><span>01 / Source</span><h3>Who made the images?</h3><p>Each record identifies the studio and the date of its declaration. The photography date appears when the studio provided one.</p></article>
    <article><span>02 / Preparation</span><h3>What changed?</h3><p>Read the studio’s editing notes, including any disclosures about digital reconstruction and AI-assisted processing.</p></article>
    <article><span>03 / Publication</span><h3>Is this the same view?</h3><p>VPA compares the current publication version, the studio’s statement and the preview image with the saved record.</p></article>
  </div></section>
  <section class="wrap call"><div><p class="eyebrow">For brands and studios</p><h2>Register your product</h2><p>Send a product description and an optional link. A person will review your request and follow up by email.</p></div><a class="button" href="/register">Request registration ${arrow}</a></section>`);
}

export function search(message='') {
  return page('Check a record',`<section class="wrap narrow"><p class="eyebrow">Record lookup</p><h1>Check a record</h1>
  <p>Enter the full ID from the product viewer’s VPA badge.</p>${message?`<p class="alert" role="alert">${esc(message)}</p>`:''}${lookup}
  <p class="small">Have an older certificate? <a href="/register">Request a manual check</a> and include the original reference.</p></section>`,!!message);
}

export function form(message='', values={}) {
  const field = (key,label,size,required=true,type='text',auto='off') => `<label>${label}${required?'':' <span>(optional)</span>'}
    <input type="${type}" name="${key}" autocomplete="${auto}" maxlength="${size}" ${required?'required':''} value="${esc(typeof values?.[key]==='string'?values[key].slice(0,size):'')}"></label>`;
  return page('Request registration',`<section class="wrap request-grid"><div class="aside">
    <p class="eyebrow">For brands and studios</p><h1>Request<br><em>registration.</em></h1>
    <p>Tell us about your product. We’ll review the request and email you about the photos or documents we need.</p>
    <p class="small">No sign-up or payment is required. Submitting this form does not issue a record.</p></div>
    <form class="paper" action="/api/register" method="post">
      ${message?`<p class="alert" role="alert">${esc(message)}</p>`:''}
      <div class="pair">${field('name','Your name',100,true,'text','name')}${field('email','Email',254,true,'email','email')}</div>
      ${field('company','Company or studio',160,false,'text','organization')}
      ${field('product','Product name or model',180)}
      ${field('url','Product link',700,false,'url')}
      <label>What would you like us to check? <span>(optional)</span><textarea name="notes" rows="4" maxlength="1800" placeholder="Include a model number, photography details or an older VPA reference.">${esc(typeof values?.notes==='string'?values.notes.slice(0,1800):'')}</textarea></label>
      <label hidden aria-hidden="true">Leave blank<input name="website" tabindex="-1" autocomplete="off"></label>
      <p class="small">Use public links only. We use your details to review and follow up on this request. <a href="/privacy">Privacy</a></p>
      <button>Send request ${arrow}</button>
    </form></section>`,!!message);
}

export function receipt(ref) {
  return page('Request received',`<section class="wrap narrow"><p class="eyebrow">Awaiting review</p><h1>Request received</h1>
    <p>We saved your request for review. Keep this reference for your records.</p><code>${esc(ref)}</code>
    <p>We’ll follow up by email. A product record has not been issued.</p><a href="/">Back to VPA Registry</a></section>`,true);
}

export function record(r) {
  const rows = list=>list.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');
  return page('Photography record '+r.code,`<section class="wrap record">
    <p class="eyebrow">Photography record · Version ${r.version}</p><h1>${esc(r.product)}</h1>
    <div class="record-grid"><div><div class="poster"><img src="${esc(r.poster)}" width="580" height="580" alt="Published preview of ${esc(r.product)}"></div>
    <p class="small">Preview supplied by ${esc(r.studio)}</p></div>
    <article class="paper result"><span class="match">✓ &nbsp; Record matched</span><code>${esc(r.code)}</code>
      <p>VPA checked the current 360° publication against the stored version, studio declaration and preview image.</p>
      <dl>${rows([['Studio',r.studio],['Photographed',date(r.date)],['Studio declaration',date(r.declared)],['Registered',date(r.created)],
        ...(r.angles?[['Photographed angles',r.angles]]:[]),['Playback frames',r.frames]])}</dl>
      <p class="small">${relation}</p></article></div>
    <div class="explain"><p class="eyebrow">Studio declaration</p><h2>How the view was made</h2>
      ${r.hybrid?`<p>${esc(r.statement)}</p>${r.reconstruction?`<p>${esc(r.reconstruction)}</p>`:''}
        <p class="notice">${esc(r.disclosure)}</p>`:
        `<p>The studio reports that the images show the photographed product and contain no AI-generated imagery.${r.noRetouch?' The studio also reports no product retouching.':''}</p>`}
      <p>${esc(r.processing)}</p>
      <p class="small">The match covers the published record and preview. It cannot establish whether a physical item is genuine or whether the studio’s statements are accurate.</p>
      <a href="/verification">Check another record →</a>
    </div></section>`,true);
}

export function info(kind) {
  const privacy = kind === 'privacy';
  const title = privacy ? 'Privacy' : 'Terms of use';
  return page(title,`<section class="wrap narrow"><p class="eyebrow">VPA Registry</p><h1>${title}</h1>
  ${privacy?`<h3>Registration requests</h3><p>We store the contact and product details you submit on our server and send them to the registry owner for manual review. They are kept separate from public records. Please leave out passwords, payment details and private files.</p>
  <h3>Record checks</h3><p>A record ID lets anyone with that ID see the registered product details, studio statement and preview. We check the studio publication when you open a record. The preview is served by the studio, which receives your browser’s request.</p>
  <p>The registry uses no advertising cookies. The server may process network addresses and request details to operate the service and limit abuse.</p>
  <p>For a correction or removal, use the <a href="/register">request form</a> with the product and reference. Include only the details needed to identify it.</p>`:
  `<h3>Scope of a record</h3><p>VPA compares a specific published photography record and preview with the studio’s current publication. A match cannot establish ownership, value, condition or authenticity of the physical product. A copied badge or ID alone provides no assurance.</p>
  <p>${relation} We do not independently inspect the item or run an AI detector. Check the product, date and preview before relying on a record.</p>
  <h3>Requests</h3><p>Submit only information you have permission to share. A request starts a manual review. It creates no account, subscription or certificate. To report an issue, include the record ID in the <a href="/register">request form</a>.</p>`}
  </section>`);
}
