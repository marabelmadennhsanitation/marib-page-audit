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
  const robotsNoindex = [...meta('robots'), ...meta('googlebot'), ...meta('bingbot')].some(el => /(^|[\s,])(?:noindex|none)(?=$|[\s,])/i.test(el.getAttribute('content') || ''));
  checks.push(check('robots', robotsNoindex ? 'review' : 'pass', {noindex: robotsNoindex}));
  const socialMissing = ['og:title', 'og:description', 'og:image'].filter(name => !present(property(name))).length;
  checks.push(check('social', socialMissing ? 'review' : 'pass', {missing: socialMissing}));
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
  const missingAlt = images.filter(el => !el.hasAttribute('alt')).length;
  const emptyAlt = images.filter(el => el.hasAttribute('alt') && !(el.getAttribute('alt') || '').trim()).length;
  checks.push(check('images', missingAlt ? 'review' : 'pass', {total: images.length, missingAlt, emptyAlt}));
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
  return {schemaVersion:1, checks};
}
