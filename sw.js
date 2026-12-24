// Eerst het net, anders de bewaarde versie: updates komen vanzelf binnen en de site werkt ook zonder bereik.
const C = 'smart-darts';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'style.css', 'vision.js', 'game.js', 'voice.js', 'watcher.js', 'proefbord.js', 'app.js', 'icon.png']))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return; e.respondWith(fetch(e.request).then(r => { const k = r.clone(); if (r.ok) caches.open(C).then(c => c.put(e.request, k)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())))); });
