// يحفظ ملفات الموقع على الجهاز ليفتح بلا إنترنت. البيانات نفسها لا تمر من هنا
const V = 'store-v2';
const CORE = ['/', '/index.html', '/css/app.css', '/icon.svg', '/js/app.js', '/js/ui.js', '/js/i18n.js', '/js/offline.js', '/js/store-supabase.js', '/js/store-demo.js', '/js/views-main.js', '/js/views-money.js', '/js/views-goods.js', '/js/views-orders.js', '/js/views-pos.js', '/js/barcode.js', '/js/xlsx.js', '/js/ai-spec.js',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => Promise.allSettled(CORE.map((u) => c.add(u))))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.pathname.startsWith('/api/') || u.hostname.endsWith('supabase.co')) return;
  const same = u.origin === location.origin;
  if (!same && !/cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com/.test(u.hostname)) return;
  if (same) {   // الشبكة أولاً حتى تصل التحديثات، والمحفوظ عند الانقطاع
    e.respondWith(fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(V).then((x) => x.put(r.mode === 'navigate' ? '/index.html' : r, c)); } return res; })
      .catch(() => caches.match(r.mode === 'navigate' ? '/index.html' : r, { ignoreSearch: r.mode === 'navigate' })));
  } else {      // المكتبات والخطوط: المحفوظ أولاً
    e.respondWith(caches.match(r).then((m) => m || fetch(r).then((res) => { const c = res.clone(); caches.open(V).then((x) => x.put(r, c)); return res; })));
  }
});
