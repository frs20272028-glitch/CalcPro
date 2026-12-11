/* CalcPro Service Worker — عمل كامل بدون إنترنت
 * الاستراتيجية: الملفات تُخزَّن عند أول تثبيت، وتُقدَّم من الذاكرة فوراً،
 * وتُحدَّث بصمت في الخلفية كلما توفر إنترنت (stale-while-revalidate).
 * لإجبار التحديث فوراً بعد تعديل ملفات التطبيق: غيّر رقم CACHE_VERSION. */
const CACHE_VERSION = 'v2';   // v2: إضافة قسم التحويلات (نسب • عملات • وحدات)
const CACHE = 'calcpro-' + CACHE_VERSION;
const PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-48.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(PRECACHE.map(u => new Request(u, { cache: 'reload' }))))   // تجاوز كاش المتصفح لنضمن نسخة جديدة فعلاً
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('calcpro-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // لا نتدخل في طلبات المواقع الأخرى

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: true });
    const network = fetch(req).then(res => {
      if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    }).catch(() => null);

    if (cached) { event.waitUntil(network); return cached; }   // فوراً من الذاكرة + تحديث بالخلفية
    const res = await network;
    if (res) return res;
    if (req.mode === 'navigate') {                              // بدون إنترنت وصفحة غير مخزنة
      const fallback = await cache.match('./index.html');
      if (fallback) return fallback;
    }
    return new Response('Offline', { status: 503, statusText: 'Offline', headers: { 'Content-Type': 'text/plain' } });
  })());
});
