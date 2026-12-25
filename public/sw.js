const CACHE_NAME = 'nanasore-v63-pwa-standalone-clean';
const WASM_CACHE_NAME = 'nanasore-v8-wasm';
const IMAGE_CACHE_NAME = 'nanasore-v8-images';
const REELS_VIDEO_CACHE_NAME = 'wameet-reels-video-v4';

// URLs de l'App Shell indispensables pour le démarrage hors-ligne immédiat
const STATIC_PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.json?v=nanasore_v8',
  '/manifest-wallet.json?v=wallet_v4',
  '/manifest-pos.json?v=pos_v2',
  '/manifest-market.json?v=market_v2',
  '/manifest-campus.json?v=campus_v2',
  '/nanasore-icon.svg?v=nanasore_v6',
  '/favicon.svg?v=nanasore_v6',
  '/icon.svg?v=nanasore_v6',
  '/apple-touch-icon.png?v=nanasore_v8',
  '/pwa-192x192.png?v=nanasore_v8',
  '/pwa-512x512.png?v=nanasore_v8',
  '/wallet-icon-192.png?v=wallet_v4',
  '/wallet-icon-512.png?v=wallet_v4',
  '/pos-icon.svg?v=pos_v1',
  '/pos-icon-192.png?v=pos_v2',
  '/pos-icon-512.png?v=pos_v2',
  '/market-icon.svg?v=market_v1',
  '/market-icon-192.png?v=market_v2',
  '/market-icon-512.png?v=market_v2',
  '/campus-icon.svg?v=campus_v1',
  '/campus-icon-192.png?v=campus_v2',
  '/campus-icon-512.png?v=campus_v2'
];

// URLs des fichiers WebAssembly FFmpeg à pré-cacher pour le hors-ligne
const FFMPEG_PRECACHE_URLS = [
  'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.js',
  'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.wasm',
];

// 1. Installation du Service Worker et mise en cache résiliente de l'App Shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_NAME).then(async (cache) => {
        console.log('[ServiceWorker] Mise en cache initiale de l’App Shell React');
        // Pré-cache robuste avec allSettled pour ne pas faire échouer l'installation si une ressource optionnelle manque
        await Promise.allSettled(
          STATIC_PRECACHE_URLS.map(async (url) => {
            try {
              const res = await fetch(url);
              if (res && (res.status === 200 || res.type === 'opaque')) {
                await cache.put(url, res);
              }
            } catch (err) {
              console.warn('[ServiceWorker] Pré-cache ignoré pour :', url, err);
            }
          })
        );
      }),
      caches.open(WASM_CACHE_NAME).then(async (cache) => {
        console.log('[ServiceWorker] Pré-cache optionnel FFmpeg.wasm');
        await Promise.allSettled(
          FFMPEG_PRECACHE_URLS.map(async (url) => {
            try {
              const res = await fetch(url);
              if (res && (res.status === 200 || res.type === 'opaque')) {
                await cache.put(url, res);
              }
            } catch (err) {
              // Silencieux
            }
          })
        );
      }),
    ]).then(() => self.skipWaiting())
  );
});

// 2. Activation du Service Worker et purge des anciens caches & anciens workers Firebase
self.addEventListener('activate', (event) => {
  const allowedCaches = [CACHE_NAME, WASM_CACHE_NAME, IMAGE_CACHE_NAME, REELS_VIDEO_CACHE_NAME];
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => !allowedCaches.includes(name))
          .map((name) => {
            console.log('[ServiceWorker] Suppression ancien cache :', name);
            return caches.delete(name);
          })
      );
    }).then(async () => {
      // Désinscription automatique de tout ancien worker Firebase résiduel
      try {
        if (typeof self !== 'undefined' && self.registration && self.registration.scope) {
          const clients = await self.clients.matchAll({ type: 'window' });
          clients.forEach((client) => {
            client.postMessage({ type: 'UNREGISTER_FIREBASE_SW' });
          });
        }
      } catch (_) {}
      return self.clients.claim();
    })
  );
});

// 3. Stratégies de requêtes réseau / cache :
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Ne pas intercepter les requêtes non-GET, APIs externes, WebSockets ou routes dynamiques en temps réel
  if (req.method !== 'GET') return;
  if (
    url.hostname.includes('challenges.cloudflare.com') ||
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('supabaseio.com') ||
    url.hostname.includes('generativelanguage.googleapis.com') ||
    url.hostname.includes('identitytoolkit.googleapis.com') ||
    url.hostname.includes('supabase.co') ||
    url.hostname.includes('workers.dev') ||
    url.hostname.includes('daily.co') ||
    url.pathname.startsWith('/live/') ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/v1/switch/') ||
    url.pathname.startsWith('/auth') ||
    url.pathname.startsWith('/login') ||
    url.pathname.startsWith('/register') ||
    url.pathname.startsWith('/admin')
  ) {
    return;
  }

  // A. Mise en cache pérenne Cache-First pour WebAssembly et Modèles IA (FFmpeg.wasm & Whisper ONNX)
  const isWasmOrModel =
    url.pathname.endsWith('.wasm') ||
    url.pathname.endsWith('.onnx') ||
    url.pathname.endsWith('.bin') ||
    url.hostname.includes('huggingface.co') ||
    url.hostname.includes('cdn-lfs.huggingface.co') ||
    (url.hostname.includes('unpkg.com') && url.pathname.includes('@ffmpeg/core')) ||
    (url.hostname.includes('jsdelivr.net') && url.pathname.includes('ffmpeg'));

  if (isWasmOrModel) {
    event.respondWith(
      caches.open(WASM_CACHE_NAME).then(async (cache) => {
        const cachedResponse = await cache.match(req);
        if (cachedResponse) {
          return cachedResponse;
        }

        try {
          const networkResponse = await fetch(req);
          if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
            cache.put(req, networkResponse.clone());
          }
          return networkResponse;
        } catch (fetchErr) {
          console.warn('[ServiceWorker] Fichier WASM indisponible hors-ligne :', url.href);
          return cachedResponse || new Response('WASM offline', { status: 503 });
        }
      })
    );
    return;
  }

  // B. Navigation HTML : Network-First avec repli systématique vers le App Shell React en cache
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
          const networkRes = await fetch(req);
          if (networkRes && networkRes.status === 200) {
            const resClone = networkRes.clone();
            cache.put(req, resClone);
            if (!url.pathname.startsWith('/nana-wallet')) {
              cache.put('/index.html', networkRes.clone());
              cache.put('/', networkRes.clone());
            }
            return networkRes;
          }
          // Repli direct réseau SPA vers /index.html si la sous-route renvoie 404
          const indexRes = await fetch('/index.html');
          if (indexRes && indexRes.status === 200) {
            cache.put(req, indexRes.clone());
            cache.put('/index.html', indexRes.clone());
            return indexRes;
          }
        } catch (err) {
          console.log('[ServiceWorker] Hors-ligne : chargement de l’App Shell React depuis le cache');
        }

        // Repli hors-ligne : recherche dans le cache sous l'URL exacte ou index.html
        const cachedNavigate = await cache.match(req);
        if (cachedNavigate) return cachedNavigate;

        const cachedIndex = (await cache.match('/index.html')) || (await cache.match('/'));
        if (cachedIndex) return cachedIndex;

        try {
          const rootRes = await fetch('/');
          if (rootRes && rootRes.status === 200) return rootRes;
        } catch (_) {}

        return (await cache.match('/')) || new Response('<!doctype html><html><head><meta http-equiv="refresh" content="0; url=/"></head><body>Redirection...</body></html>', {
          headers: { 'Content-Type': 'text/html' }
        });
      })()
    );
    return;
  }

  // C. Assets statiques de même origine (JS, CSS, polices, Vite chunks) : Stale-While-Revalidate sécurisé
  if (url.origin === self.location.origin) {
    event.respondWith(
      (async () => {
        try {
          const cache = await caches.open(CACHE_NAME);
          const cachedRes = await cache.match(req);

          // Si présent dans le cache et valide (non corrompu par un fallback HTML 404)
          if (cachedRes) {
            const cachedType = cachedRes.headers.get('content-type') || '';
            if (url.pathname.endsWith('.js') && cachedType.includes('text/html')) {
              await cache.delete(req).catch(() => {});
            } else {
              // Revalidation asynchrone non-bloquante
              fetch(req)
                .then((networkRes) => {
                  if (networkRes && networkRes.status === 200) {
                    const netType = networkRes.headers.get('content-type') || '';
                    if (!(url.pathname.endsWith('.js') && netType.includes('text/html'))) {
                      try { cache.put(req, networkRes.clone()); } catch (e) {}
                    }
                  }
                })
                .catch(() => {});
              return cachedRes;
            }
          }

          // Tentative réseau
          const networkRes = await fetch(req);
          if (networkRes && networkRes.status === 200) {
            const netType = networkRes.headers.get('content-type') || '';
            // Si le serveur SPA renvoie index.html pour un chunk JS manquant (404 réécrit)
            if (url.pathname.endsWith('.js') && netType.includes('text/html')) {
              // Purge immédiate de l'ancien index.html pour forcer la mise à jour des chunks
              await cache.delete('/').catch(() => {});
              await cache.delete('/index.html').catch(() => {});
              return new Response('/* Chunk superseded */', { status: 404, statusText: 'Chunk Superseded' });
            }
            try { cache.put(req, networkRes.clone()); } catch (e) {}
            return networkRes;
          }

          // Si le chunk n'existe plus sur le serveur (404 réel suite à un nouveau déploiement)
          if (networkRes && (networkRes.status === 404 || networkRes.status === 410)) {
            await cache.delete('/').catch(() => {});
            await cache.delete('/index.html').catch(() => {});
          }

          return networkRes;
        } catch (err) {
          // Fallback gracieux en cas de coupure réseau ou exception interne
          try {
            const cache = await caches.open(CACHE_NAME);
            const fallbackRes = await cache.match(req);
            if (fallbackRes) return fallbackRes;
          } catch (e) {}
          return new Response('/* Asset offline or superseded */', { status: 503, statusText: 'Offline Asset' });
        }
      })()
    );
    return;
  }

  // D. Mise en cache optimisée des images (produits, bannières, avatars distants)
  const isImageRequest =
    req.destination === 'image' ||
    url.pathname.match(/\.(jpg|jpeg|png|gif|webp|svg|avif)$/i) ||
    url.hostname.includes('images.unsplash.com') ||
    url.hostname.includes('supabasestorage.googleapis.com');

  if (isImageRequest) {
    event.respondWith(
      caches.open(IMAGE_CACHE_NAME).then(async (cache) => {
        const cachedResponse = await cache.match(req);
        if (cachedResponse) {
          // Revalidation discrète en tâche de fond
          fetch(req)
            .then((networkRes) => {
              if (networkRes && (networkRes.status === 200 || networkRes.type === 'opaque')) {
                cache.put(req, networkRes);
              }
            })
            .catch(() => {});
          return cachedResponse;
        }

        try {
          const networkResponse = await fetch(req);
          if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
            cache.put(req, networkResponse.clone());
          }
          return networkResponse;
        } catch (err) {
          return cachedResponse || new Response('', { status: 408 });
        }
      })
    );
    return;
  }

  // E. Mise en cache et lecture hors-ligne des vidéos Reels WaMeet (MP4, WEBM, MOV)
  const isVideoRequest =
    req.destination === 'video' ||
    url.pathname.match(/\.(mp4|webm|mov|m4v)$/i) ||
    url.pathname.includes('/videos/') ||
    url.searchParams.has('video');

  if (isVideoRequest) {
    event.respondWith(
      caches.open(REELS_VIDEO_CACHE_NAME).then(async (cache) => {
        const cachedResponse = (await cache.match(req)) || (await cache.match(req.url));
        if (cachedResponse) {
          return cachedResponse;
        }

        try {
          const networkResponse = await fetch(req);
          if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
            cache.put(req, networkResponse.clone());
          }
          return networkResponse;
        } catch (err) {
          return cachedResponse || new Response('Offline Video', { status: 503 });
        }
      })
    );
    return;
  }
});

// Écoute de messages clients
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// 4. Standard W3C Web Push Notification (Équivalent souverain à supabase-messaging-sw)
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (_e) {
    data = { title: 'Notification NaNa', body: event.data ? event.data.text() : '' };
  }

  const title = data.title || '🎉 Nouvelle Notification NaNa';
  const options = {
    body: data.body || 'Une nouvelle activité est disponible.',
    icon: data.icon || '/icon.svg',
    badge: '/favicon.svg',
    vibrate: [200, 100, 200],
    data: {
      url: data.url || data.link || '/',
      timestamp: Date.now()
    }
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Clic sur la notification Push : Ouvre ou focalise l'onglet correspondant
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url && 'focus' in client) {
          if (client.url.includes(targetUrl)) {
            return client.focus();
          }
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});

