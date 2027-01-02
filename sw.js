// Network first, cache as offline fallback. Raise V with every release.
const V = 'lern-v27';
// „Unterwegs“, „Fragen“ and the start page work with bad or no network from the first visit on: these files are stored at once.
const K = 'core/katex/', FONT = K + 'fonts/KaTeX_';
const SET = ['./', 'unterwegs/', 'plan.json', 'unterwegs/data.json', 'unterwegs/manifest.webmanifest', 'fragen/', 'fragen/manifest.webmanifest', 'algo/icons/icon-192.png',
  ...['core.css', 'journey.css', 'hub.css', 'weg.css', 'hub.js', 'weg.js', 'ui.js', 'icons.js', 'subjects.js', 'topics.js', 'counts.js', 'schedule.js', 'plan.js', 'today.js', 'store.js', 'merge.js', 'sync.js', 'sync-url.js', 'vault.js', 'walk.js', 'math.js', 'tex.js', 'figs.js', 'sheets.js', 'focus.js', 'fragen.css', 'tutor.css', 'fragen.js', 'ask.js', 'live.js', 'media.js', 'errbook.js', 'answer.js', 'grade.js', 'tutor-url.js'].map((f) => 'core/' + f),
  K + 'katex.min.js', K + 'katex.min.css', ...['Main-Regular', 'Main-Bold', 'Math-Italic', 'Math-BoldItalic', 'AMS-Regular', 'Size1-Regular', 'Size2-Regular', 'Size3-Regular', 'Size4-Regular'].map((f) => FONT + f + '.woff2')];
const at = (f) => new URL(f, self.location).href;
const find = (c, f) => c.match(f, { ignoreSearch: true });

/** Whole or as good as possible, but never a reason to fail: files of one release belong together, so an incomplete load keeps the complete older set. */
async function stock() {
  const c = await caches.open(V), whole = async (x) => { const r = await Promise.all(SET.map((f) => find(x, at(f)))); return r.every(Boolean) ? r : null; };
  if (await whole(c)) return; // another subject's worker was here already
  const got = await Promise.all(SET.map(async (f) => { try { const r = await fetch(at(f), { cache: 'no-cache', signal: AbortSignal.timeout?.(40000) }); return r.ok ? new Response(await r.blob(), { headers: { 'Content-Type': r.headers.get('Content-Type') || '' } }) : null; } catch { return null; } }));
  let old = null; if (!got.every(Boolean)) for (const k of (await caches.keys()).filter((k) => k.startsWith('lern-') && k !== V)) old ||= await whole(await caches.open(k));
  await Promise.all(SET.map((f, i) => { const r = old ? old[i] : got[i]; return r && c.put(at(f), r); }));
}
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(stock().catch(() => {})); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('lern-') && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

const load = (req) => fetch(req, { cache: 'no-cache' }).then((r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((x) => x.put(req, c)).catch(() => {}); } return r; });
const copy = (req) => caches.open(V).then((c) => find(c, req));
const orCopy = (req, net) => net.catch(() => copy(req).then((m) => m || Response.error()));

/** Start page, „Unterwegs“ and „Fragen“ wait at most 2.5 s, then the copy is used. One late answer is enough: for the next 20 s copies come at once, otherwise every import would wait again. */
const WAIT = 2500, pages = new Set(), swift = (u) => { const p = new URL(u).pathname, b = new URL('./', self.location).pathname; return p === b || p === b + 'index.html' || p.startsWith(b + 'unterwegs/') || p.startsWith(b + 'fragen/'); };
let late = 0;
async function first(e, net) {
  if (e.request.mode === 'navigate' ? !swift(e.request.url) : !pages.has(e.clientId)) { // after a restart the worker has forgotten its pages
    const page = e.request.mode !== 'navigate' && e.clientId ? await self.clients.get(e.clientId).catch(() => null) : null;
    if (!page || !swift(page.url)) return orCopy(e.request, net);
  }
  const old = await copy(e.request); if (!old) return orCopy(e.request, net);
  let timer; const wait = new Promise((r) => { timer = setTimeout(() => { if (Date.now() > late) late = Date.now() + 20000; r(old); }, Date.now() < late ? 0 : WAIT); });
  return Promise.race([net.then((r) => (r.ok ? r : old), () => old), wait]).finally(() => clearTimeout(timer));
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === 'navigate' && e.resultingClientId && swift(e.request.url)) pages.add(e.resultingClientId);
  const net = load(e.request); e.waitUntil(net.catch(() => {})); e.respondWith(first(e, net));
});