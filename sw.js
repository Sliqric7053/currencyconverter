const APP_CACHE = 'currency-converter-v9';
const SHELL = ['./','./index.html','./main.css','./main.js','./assistant.js','./suite.css','./local-ai.js','./manifest.json','./favicon.ico'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(APP_CACHE).then(cache => cache.addAll(SHELL)));
});
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all(['currency-converter-v5','currency-converter-v6','currency-converter-v7','currency-converter-v8'].map(cache => caches.delete(cache))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  const scope = new URL(self.registration.scope);
  if (event.request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  event.respondWith(caches.open(APP_CACHE).then(async cache => {
    const request = event.request;
    try { return await fetch(request); }
    catch (error) {
      const saved = await cache.match(request) || (request.mode === 'navigate' && await cache.match('./index.html'));
      if (saved) return saved;
      throw error;
    }
  }));
});
