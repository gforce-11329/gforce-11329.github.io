/**
 * sw.js — the Service Worker (PLAN.md 6, 7).
 *
 * 1. Keeps the site's own files, so the app opens without a connection.
 *    Files are served from the phone and refreshed in the background, so a
 *    new version reaches everyone on the next open. Change VERSION to drop
 *    the old copies at once.
 * 2. Shows phone notifications. The server sends them through Firebase as
 *    data messages: { title, body, url }.
 *
 * Calls to the server (POST to Apps Script) never pass through this cache;
 * store.js keeps the last answer of each screen instead.
 */
const VERSION = 'gf-20261229-2127';
const SHELL = [
  './', 'index.html', 'styles.css', 'config.js', 'store.js', 'api.js', 'push.js', 'xlsx.js', 'app.js', 'manifest.json',
  'img/login.jpg', 'img/hero-bg.jpg', 'img/icon-tasks.jpg', 'img/empty-tasks.jpg',
  'img/dept-mech.jpg', 'img/dept-cad.jpg', 'img/dept-elec.jpg', 'img/dept-sw.jpg', 'img/dept-brand.jpg',
  'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  const mine = url.origin === location.origin;
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!mine && !fonts) return;
  if (mine && (!url.href.startsWith(self.registration.scope)        // only the site's own files
    || url.pathname.endsWith('/dev.html') || url.pathname.includes('/dev/') || url.searchParams.has('v'))) return;   // the local test page loads fresh copies
  e.respondWith(caches.open(VERSION).then(async cache => {
    const key = req.mode === 'navigate' ? 'index.html' : req;
    const hit = await cache.match(key, { ignoreSearch: true });
    const fresh = fetch(req).then(res => {
      if (res.ok && (mine || res.type === 'cors' || res.type === 'opaque')) cache.put(key, res.clone());
      return res;
    }).catch(() => null);
    if (hit) { e.waitUntil(fresh); return hit; }
    return (await fresh) || new Response('אין חיבור', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }));
});

/* ---------- notifications ---------- */

self.addEventListener('push', e => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch (x) { p = { data: { title: e.data && e.data.text() } }; }
  const d = p.data || p.notification || p;
  e.waitUntil(self.registration.showNotification(d.title || "ג'י פורס", {
    body: d.body || '', dir: 'rtl', lang: 'he', icon: 'icons/icon-192.png', badge: 'icons/favicon-32.png',
    tag: d.tag || undefined, data: { url: d.url || './' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data && e.notification.data.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const open = list.find(c => c.url.startsWith(self.registration.scope));
    if (open) { open.focus(); return open.navigate(url).catch(() => {}); }
    return self.clients.openWindow(url);
  }));
});
