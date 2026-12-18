// Service worker do app Marlene Leads
// Guarda a "casca" do app para abrir mesmo sem internet. Os dados dos leads
// ficam no próprio app (última lista carregada), nunca neste cache.
const CACHE = 'marlene-leads-v11';
const CASCA = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CASCA)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Nunca interceptar o Supabase (dados e login sempre direto da rede)
  if (url.hostname.endsWith('supabase.co')) return;

  // Página do app: rede primeiro (pega versão nova), cache se estiver sem internet
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((r) => { const c = r.clone(); caches.open(CACHE).then((k) => k.put('./index.html', c)); return r; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Demais arquivos (ícones, biblioteca, fontes): cache primeiro
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((r) => {
      if (r.ok && (url.origin === location.origin || url.hostname.includes('jsdelivr') || url.hostname.includes('gstatic') || url.hostname.includes('googleapis'))) {
        const c = r.clone(); caches.open(CACHE).then((k) => k.put(req, c));
      }
      return r;
    }).catch(() => hit))
  );
});

// ---------- notificação de lead novo ----------
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'Novo lead', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Novo lead', {
    body: d.body || 'Toque para ver',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: d.tag || 'lead',
    renotify: true,
    vibrate: [200, 100, 200],
    data: { url: d.url || './' },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  const lead = new URL(url, self.location.href).searchParams.get('lead');
  e.waitUntil((async () => {
    const abertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of abertas) {
      if (c.url.includes('/app/')) { await c.focus(); if (lead) c.postMessage({ lead }); return; }
    }
    await self.clients.openWindow(url);
  })());
});
