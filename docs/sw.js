// Offline for the home-screen app: network first, cache as fallback, so updates show up at once.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request).then((r) => {
    const copy = r.clone();
    caches.open("openings").then((c) => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request)));
});
