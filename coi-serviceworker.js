/* eslint-disable no-undef */
/**
 * Cross-Origin Isolation Service Worker for static hosts (GitHub Pages).
 * Injects COOP (same-origin) + COEP (credentialless) headers so expo-sqlite
 * (wa-sqlite + OPFS + SharedArrayBuffer) works offline in the browser while
 * still permitting cross-origin images (e.g., TMDB movie posters).
 */
if (typeof window === 'undefined') {
  self.addEventListener('install', () => {
    self.skipWaiting();
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
  });

  self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') {
      return;
    }

    // Only wrap same-origin requests so third-party APIs/CDNs aren't broken
    const requestUrl = new URL(request.url);
    if (requestUrl.origin !== self.location.origin) {
      return;
    }

    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.status === 0) {
            return response;
          }
          const headers = new Headers(response.headers);
          headers.set('Cross-Origin-Embedder-Policy', 'credentialless');
          headers.set('Cross-Origin-Opener-Policy', 'same-origin');
          return new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers,
          });
        })
        .catch((err) => {
          throw err;
        })
    );
  });
} else {
  (function registerCoiServiceWorker() {
    if (window.crossOriginIsolated) return;
    if (!window.isSecureContext || !('serviceWorker' in navigator)) return;

    const currentScript = document.currentScript;
    const swUrl =
      currentScript && currentScript.src
        ? currentScript.src
        : './coi-serviceworker.js';

    const reloadKey = 'monolith_coi_reloaded';

    navigator.serviceWorker
      .register(swUrl)
      .then((registration) => {
        if (registration.active && !navigator.serviceWorker.controller) {
          if (!sessionStorage.getItem(reloadKey)) {
            sessionStorage.setItem(reloadKey, '1');
            window.location.reload();
          }
          return;
        }
        registration.addEventListener('updatefound', () => {
          const worker = registration.installing;
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'activated' && !window.crossOriginIsolated) {
              if (!sessionStorage.getItem(reloadKey)) {
                sessionStorage.setItem(reloadKey, '1');
                window.location.reload();
              }
            }
          });
        });
      })
      .catch(() => {
        // Non-fatal: expo-sqlite async worker can still run via OPFS in supporting browsers
      });
  })();
}
