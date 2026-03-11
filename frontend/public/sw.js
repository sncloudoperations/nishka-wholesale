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
    const url = new URL(event.request.url);
    
    // Bypass Service Worker for API calls and Socket.IO to prevent "Offline" errors
    // in unstable network conditions or production proxy issues.
    if (url.pathname.includes('/api/') || url.pathname.includes('socket.io')) {
        return; // Allow the browser to handle these normally
    }

    // Basic network-only fetch handler for non-API requests
    event.respondWith(
        fetch(event.request).catch(err => {
            console.warn('Service Worker fetch failed:', err);
            // Only return the custom Offline response for non-API requests
            return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
        })
    );
});
