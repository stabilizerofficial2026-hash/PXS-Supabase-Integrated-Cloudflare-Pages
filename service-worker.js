const CACHE_NAME = "pxs-shell-v49";
const CORE_FILES = [
  "/index.html",
  "/intro.html",
  "/dashboard.html",
  "/ecosystem.html",
  "/community-programs.html",
  "/member-profile.html",
  "/community.html",
  "/login.html",
  "/whitepaper.html",
  "/knowledge.html",
  "/academy.html",
  "/manifest.webmanifest",
  "/assets/icons/pxs-app-icon.svg",
  "/assets/icons/png/pxs-icon-180.png",
  "/assets/icons/png/pxs-icon-192.png",
  "/assets/icons/png/pxs-icon-512.png",
  "/job-fair.html",
  "/js/job-fair.js",
  "/js/job-fair-talent.js",
  "/css/talent-portal.css",
  "/robots.txt",
  "/404.html",
  "/css/pwa.css",
  "/css/pxs-premium.css",
  "/css/pxs-cinematic-intro.css",
  "/css/pxs-intro-gallery.css",
  "/css/pxs-design-system.css",
  "/css/app.css",
  "/css/member-profile.css",
  "/css/pxs-addons.css",
  "/css/pxs-wallet.css",
  "/css/pxs-responsive-fix.css",
  "/css/community-hub.css",
  "/css/auth-preview.css",
  "/js/pwa.js",
  "/js/pxs-productivity.js",
  "/css/pxs-productivity.css",
  "/js/pxs-ai-assistant.js",
  "/js/pxs-official-news.js",
  "/js/academy-progress.js",
  "/js/ecosystem-journey.js",
  "/assets/pxs-ai-bot-avatar.webp",
  "/assets/wallet/pxs-hero-coin.webp",
  "/assets/wallet/pxs-btc.webp",
  "/assets/wallet/pxs-bnb.webp",
  "/assets/wallet/pxs-sol.webp",
  "/assets/wallet/pxs-eth.webp",
  "/assets/wallet/pxs-cro.webp",
  "/assets/wallet/pxs-usdt.webp",
  "/assets/wallet/pxs-gold.webp",
  "/assets/wallet/pxs-silver-1.webp",
  "/assets/wallet/pxs-silver-2.webp",
  "/assets/wallet/pxs-silver-3.webp",
  "/assets/wallet/pxs-silver-4.webp",
  "/assets/wallet/pxs-oil-barrel.webp",
  "/assets/wallet/pxs-oil-platform.webp",
  "/js/pxs-cinematic-intro.js",
  "/js/pxs-intro-gallery.js",
  "/js/app.js",
  "/js/pxs-sidebar.js",
  "/js/pxs-config.js",
  "/js/pxs-auth.js",
  "/js/member-profile.js",
  "/js/community-hub.js",
  "/js/community-polls.js",
  "/js/community-recognitions.js",
  "/js/community-contributions.js",
  "/js/pxs-dashboard.js",
  "/js/pxs-pow-worker.js",
  "/js/pxs-addons.js",
  "/js/auth-preview.js"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_FILES.map(path => new Request(path, { cache: "reload" }))))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith("pxs-shell-") && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (/\/(auth|rest|functions)\/v1\//i.test(url.pathname)) return;
  if (url.pathname.startsWith("/_")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match("/dashboard.html")) || Response.error())
    );
    return;
  }

  if (/\.(?:css|js|svg|webp|png|jpe?g|woff2?)$/i.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then(cached => {
        const update = fetch(request).then(response => {
          if (response.ok && response.type === "basic") {
            caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
          }
          return response;
        }).catch(() => cached);
        return cached || update;
      })
    );
  }
});
