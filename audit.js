/* The function is self-contained so it can be injected into the user-selected tab. */
function auditPage() {
  const doc = document;
  const all = sel => Array.from(doc.querySelectorAll(sel));
  const meta = name => all('meta[name]').filter(el => (el.getAttribute('name') || '').toLowerCase() === name);
  const property = name => all('meta[property]').filter(el => (el.getAttribute('property') || '').toLowerCase() === name);
  const present = els => els.some(el => (el.getAttribute('content') || '').trim());
  const check = (key, status, values = {}) => ({ key, status, ...values });
  const checks = [];
  const titleLen = (doc.title || '').trim().length;
  checks.push(check('title', titleLen ? 'pass' : 'review', {length: titleLen}));
  const descriptions = meta('description');
  const descLen = (descriptions[0]?.getAttribute('content') || '').trim().length;
  checks.push(check('description', descLen > 0 && descriptions.length === 1 ? 'pass' : 'review', {length: descLen, count: descriptions.length}));
  const canonicals = all('link[rel]').filter(el => (el.getAttribute('rel') || '').toLowerCase().split(/\s+/).includes('canonical'));
  let canonicalValid = false;
  try {
    const canonical = new URL(canonicals[0]?.getAttribute('href') || '', doc.baseURI);
    canonicalValid = !!canonicals[0]?.getAttribute('href') && ['https:', 'http:'].includes(canonical.protocol);
  } catch {}
  checks.push(check('canonical', canonicals.length === 1 && canonicalValid ? 'pass' : 'review', {count: canonicals.length}));
  // Report each explicit HTML directive separately; never infer a search engine's actual index state.
  const hasNoindex = name => meta(name).some(el => /(^|[\s,])(?:noindex|none)(?=$|[\s,])/i.test(el.getAttribute('content') || ''));
  const generalNoindex = hasNoindex('robots');
  const googlebotNoindex = hasNoindex('googlebot');
  const bingbotNoindex = hasNoindex('bingbot');
  checks.push(check('robots', generalNoindex || googlebotNoindex || bingbotNoindex ? 'review' : 'pass', {generalNoindex,googlebotNoindex,bingbotNoindex}));
  const ogKeys = ['og:title', 'og:description', 'og:image'];
  const og = ogKeys.map(name => present(property(name)));
  const socialMissing = og.filter(set => !set).length;
  const twitter = ['twitter:card','twitter:title','twitter:description','twitter:image'].map(name => present([...meta(name),...property(name)]));
  const positiveInt = value => /^\d{1,5}$/.test(value || '') && Number(value) > 0 ? Number(value) : 0;
  const declaredWidth = positiveInt(property('og:image:width')[0]?.getAttribute('content'));
  const declaredHeight = positiveInt(property('og:image:height')[0]?.getAttribute('content'));
  checks.push(check('social', socialMissing ? 'review' : 'pass', {missing: socialMissing,ogTitle:og[0],ogDescription:og[1],ogImage:og[2],twitterCard:twitter[0],twitterTitle:twitter[1],twitterDescription:twitter[2],twitterImage:twitter[3],declaredWidth,declaredHeight}));
  const rootLang = (doc.documentElement.getAttribute('lang') || '').trim();
  const languageOK = /^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/i.test(rootLang);
  const direction = getComputedStyle(doc.documentElement).direction === 'rtl' ? 'rtl' : 'ltr';
  const expectsRTL = /^(ar|fa|he|ur)(-|$)/i.test(rootLang);
  // An LTR document may deliberately wrap Arabic content in RTL regions; review, not failure.
  checks.push(check('language', languageOK && (!expectsRTL || direction === 'rtl') ? 'pass' : 'review', {languagePresent: rootLang.length > 0, direction}));
  const headings = all('h1,h2,h3,h4,h5,h6');
  const h1 = headings.filter(el => el.tagName === 'H1').length;
  let skipped = 0, previous = 0;
  for (const el of headings) {
    const level = Number(el.tagName.slice(1));
    if (previous && level > previous + 1) skipped++;
    previous = level;
  }
  checks.push(check('headings', h1 === 1 && skipped === 0 ? 'pass' : 'review', {h1, skipped}));
  const images = all('img');
  // Read existing data only, never fetch an image or disclose its URL/ALT text.
  function imageFormat(source) {
    if (!source) return 'unknown';
    const dataMatch = /^data:image\/(webp|avif|png|jpeg|gif|svg\+xml|bmp|x-icon)[;,]/i.exec(source);
    if (dataMatch) return ({'svg+xml':'svg','x-icon':'ico'}[dataMatch[1].toLowerCase()] || dataMatch[1].toLowerCase());
    try {
      const path = new URL(source, doc.baseURI).pathname.toLowerCase();
      const m = /\.(webp|avif|png|jpg|jpeg|gif|svg|bmp|ico)$/.exec(path);
      return m ? (m[1] === 'jpg' ? 'jpeg' : m[1]) : 'unknown';
    } catch {return 'unknown';}
  }
  const knownTimings = new Map();
  if (typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function') {
    for (const entry of performance.getEntriesByType('resource')) {
      if (entry.initiatorType === 'img' && Number.isFinite(entry.encodedBodySize) && entry.encodedBodySize > 0) knownTimings.set(entry.name,Math.round(entry.encodedBodySize));
    }
  }
  const asPixels = v => Number.isFinite(v) && v > 0 ? Math.round(v) : 0;
  const formats = {webp:0,avif:0,jpeg:0,png:0,gif:0,svg:0,bmp:0,ico:0,unknown:0};
  let missingAlt=0, emptyAlt=0, loadedBytesKnown=0, totalKnownBytes=0, oversized=0;
  const imageDetails=images.map((el,index)=>{
    const altStatus=!el.hasAttribute('alt')?'missing':!(el.getAttribute('alt')||'').trim()?'empty':'present';
    if(altStatus==='missing')missingAlt++;
    if(altStatus==='empty')emptyAlt++;
    const src=el.currentSrc || el.getAttribute('src') || '';
    const format=imageFormat(src);formats[format]++;
    let bytes=null;
    try {bytes=knownTimings.get(new URL(src,doc.baseURI).href)??null;}catch{}
    if(bytes!==null){loadedBytesKnown++;totalKnownBytes+=bytes}
    const rect=typeof el.getBoundingClientRect==='function'?el.getBoundingClientRect():{};
    const width=asPixels(el.naturalWidth),height=asPixels(el.naturalHeight),renderedWidth=asPixels(rect.width),renderedHeight=asPixels(rect.height);
    if(width>0 && renderedWidth>0 && width>renderedWidth*3)oversized++;
    return {index:index+1,altStatus,format,width,height,renderedWidth,renderedHeight,bytes};
  });
  checks.push(check('images', missingAlt ? 'review' : 'pass', {total: images.length, missingAlt, emptyAlt}));
  checks.push(check('imageFormats', 'info', {...formats,loadedBytesKnown,totalKnownBytes,oversized}));
  const controls = all('input,select,textarea').filter(el => !['hidden','submit','reset','button','image'].includes((el.getAttribute('type') || '').toLowerCase()) && !el.hidden && el.getAttribute('aria-hidden') !== 'true');
  const hasNameHint = el => !!((el.getAttribute('aria-label') || '').trim() || (el.getAttribute('aria-labelledby') || '').trim().split(/\s+/).some(id => id && doc.getElementById(id)) || el.labels?.length || el.closest('label') || (el.getAttribute('title') || '').trim());
  const missingLabel = controls.filter(el => !hasNameHint(el)).length;
  checks.push(check('forms', missingLabel ? 'review' : 'pass', {total: controls.length, missingLabel}));
  const links = all('a[href]');
  let internal = 0, external = 0, missingAnchor = 0, malformed = 0, insecure = 0, empty = 0, other = 0;
  const current = new URL(location.href);
  for (const el of links) {
    const raw = (el.getAttribute('href') || '').trim();
    if (!raw) { empty++; continue; }
    try {
      const url = new URL(raw, doc.baseURI);
      if (!['http:', 'https:'].includes(url.protocol)) {other++; continue;}
      if (url.origin === current.origin) internal++; else external++;
      if (current.protocol === 'https:' && url.protocol === 'http:') insecure++;
      const sameDocument = url.origin === current.origin && url.pathname === current.pathname && url.search === current.search;
      if (sameDocument && url.hash.length > 1 && !url.hash.includes(':~:text=')) {
        let id;
        try { id = decodeURIComponent(url.hash.slice(1)); } catch { malformed++; continue; }
        if (!doc.getElementById(id) && !all('a[name]').some(a=>a.getAttribute('name') === id)) missingAnchor++;
      }
    } catch { malformed++; }
  }
  checks.push(check('links', missingAnchor || malformed || insecure || empty ? 'review' : 'pass', {total: links.length,internal,external,missingAnchor,malformed,insecure,empty,other}));
  const mobile = all('meta[name]').some(el => (el.getAttribute('name') || '').toLowerCase() === 'viewport' && /width\s*=\s*device-width/i.test(el.getAttribute('content') || ''));
  checks.push(check('viewport', mobile ? 'pass' : 'review', {mobile}));
  // Prefer review items if the page contains more than 100 images. No URLs or ALT text returned.
  imageDetails.sort((a,b)=>Number(a.altStatus==='present')-Number(b.altStatus==='present') || a.index-b.index);
  return {schemaVersion:3, checks, imageDetails:imageDetails.slice(0,100), totalImages:images.length};
}

/* Explicit user action: scroll to an image as it currently appears in the same page. */
function locateAuditImage(expectedUrl,index,expectedAltStatus) {
  if(location.href!==expectedUrl || !Number.isInteger(index) || index<1)return false;
  const image=document.querySelectorAll('img')[index-1];
  if(!image)return false;
  const current=!image.hasAttribute('alt')?'missing':!(image.getAttribute('alt')||'').trim()?'empty':'present';
  if(current!==expectedAltStatus)return false;
  image.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
  return true;
}
