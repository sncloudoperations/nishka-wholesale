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
    // Simple network-first strategy for generic requests
    // For API calls, always go network
    // For static assets, we could cache, but next.js handles much of this.
    // This SW is primarily to meet PWA installability criteria.
});
