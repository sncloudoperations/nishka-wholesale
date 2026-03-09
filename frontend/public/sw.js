const CACHE_NAME = 'jms-cache-v1';

self.addEventListener('install', (event) => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cache) => {
                    if (cache !== CACHE_NAME) {
                        return caches.delete(cache);
                    }
                })
            );
        })
    );
    self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    // Basic network-only fetch handler to avoid "no-op" warning
    event.respondWith(
        fetch(event.request).catch(err => {
            console.warn('Service Worker fetch failed:', err);
            return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
        })
    );
});
