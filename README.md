# Marib Page Audit | أداة مأرب لفحص الصفحات

A small, open-source Firefox extension for inspecting **public** Arabic and English web pages. Built by MARIB AL MADINA as a practical web-quality resource. This is not an affiliate or link-launcher extension.

## Features
- Title, description, canonical and explicit HTML `noindex` / `none` hints, separately for `robots`, `googlebot`, and `bingbot`; Open Graph sharing metadata. A crawler-specific hint is not a site-wide directive.
- Page language/direction, heading outline, image ALT presence and form naming hints.
- Internal/external link counts, malformed URLs and unresolved same-document anchors.
- Mobile viewport tag. One-click redacted JSON export.
- Image review list (missing/empty ALT first), inferred formats including WebP/AVIF, intrinsic and rendered pixel dimensions, and encoded byte sizes when available from existing Resource Timing entries. Locate an image on the current page with an explicit click.
- Open Graph and X/Twitter card field presence, declared OG image dimensions. No extra requests.

**Privacy:** two permissions only: `activeTab` and `scripting`. Explicit click triggers a local, read-only DOM scan of the selected tab. No server requests, telemetry, accounts, cookies, persistent storage or form field values. The export contains aggregate counts/booleans, not titles, URLs, page text, or HTML. The popup displays at most 100 redacted image records. Clicking Locate scrolls the page without changing its content. No automatic publication or external links are opened. Use on public pages; do not audit private pages unnecessarily.

## Test / install (desktop Firefox)
1. Download or clone the source.
2. In Firefox open `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** → choose `manifest.json`.
3. Open a public HTTP(S) page, click the extension icon, then **Audit current tab**. Switch to English or Arabic and optionally export JSON.
4. Temporary installation is removed when Firefox restarts. This project is a development preview, not a signed Mozilla Add-ons listing. Android is not yet verified.

Run unit checks with `node --test tests.cjs`. These checks exercise the audit using representative DOM fixtures, not Firefox itself. Report schema 3 separates the three HTML directive scopes; it does not compute actual crawler behavior.

### Desktop smoke-test checklist (not yet completed)
- Open the public Arabic and English contact pages, and the Ras Al Khaimah pest-control hub. Audit each, switch UI languages, review image details, and export the JSON.
- Verify the three directive labels are separate; compare page-source meta tags and do not assume indexing from any badge.
- On a synthetic HTTP(S) test page with a Bingbot-only `noindex` tag, expect only the Bingbot-specific flag. Verify Locate scrolls to the selected image without changing page content.

## Limitations
This is a preliminary, top-level document DOM audit, not an HTTP crawler. It does not fetch link destinations or check response codes, robots.txt, sitemaps, HTTP headers, search-engine indexing, real mobile layout, contrast, shadow DOM or cross-origin frames. Empty ALT may be intentional; naming/heading checks require manual review. Image file extensions are only hints, not verified MIME types; unavailable dimensions or encoded bytes are reported as unknown. No accessibility certification or ranking guarantee.

## العربية
أداة مفتوحة المصدر لفحص عناوين الصفحات والأوصاف الوصفية وبيانات المشاركة والروابط والمراسي والنصوص البديلة ولغة الموقع واتجاهه. تعمل محليًا في التبويب الذي يختاره المستخدم فقط. لا ترسل بيانات ولا تقرأ القيم المدخلة في النماذج. يُظهر فحص HTML تعليمات robots العامة وGooglebot وBingbot كلًا على حدة. الفحص أولي ويحتاج مراجعة يدوية؛ لا يضمن الأرشفة أو الترتيب ولا يتحقق من استجابة HTTP للروابط.

Source maintained by [MARIB AL MADINA](https://github.com/marabelmadennhsanitation). [Official site](https://maribsanitation.wordpress.com/).
Code licensed under MIT; company logo is separately retained as a brand mark.
