/* RIXO AI Trading PRO — offline cache for the simulation app shell.
   Only same-origin app-shell requests are handled here. Cross-origin
   requests (the Cloudflare Worker market-data API) bypass the service
   worker entirely: they go straight to the network and are never cached,
   so a live quote can never be served stale from cache.
   This does not connect to a broker or send any trade. */
const CACHE_NAME = "rixo-pro-v23";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  // Cross-origin (e.g. the Worker market-data API): do not intercept.
  // Returning without respondWith sends the request straight to the
  // network; the response is never stored in any cache.
  if (url.origin !== self.location.origin) return;
  // Same-origin app shell only: cache-first, then network + cache.
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      }).catch((err) => {
        // Offline fallback is for page navigations only. Never return
        // index.html HTML for an asset or API request.
        if (event.request.mode === "navigate") return caches.match("./index.html");
        throw err;
      });
    })
  );
});

self.addEventListener("push",function(e){var d={};try{d=e.data?e.data.json():{}}catch(x){}
 e.waitUntil(self.registration.showNotification(d.title||"RIXO Watchtower",{body:d.body||"Open RIXO to verify."}));});
