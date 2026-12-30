const C = "reps-v2", F = ["./", "index.html", "styles.css", "app.js", "manifest.json", "icon.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(C).then((c) => c.addAll(F))));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  if (e.request.url.includes("raw.githubusercontent.com")) {
    e.respondWith(caches.match(e.request).then((h) => h || fetch(e.request).then((r) => {
      if (r.ok) {
        const x = r.clone();
        caches.open(C).then((c) => c.put(e.request, x));
      }
      return r;
    })));
    return;
  }
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) {
      const x = r.clone();
      caches.open(C).then((c) => c.put(e.request, x));
    }
    return r;
  }).catch(() => caches.match(e.request)));
});
