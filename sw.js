const CACHE_NAME = "keystone-kapers-v1";

const ASSETS = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/game.js",
  "./manifest.json",
  "./assets/images/icon.png",
  "./assets/images/keystone.png",
  "./assets/images/cop.png",
  "./assets/images/thief.png",
  "./assets/images/preso.png",
  "./assets/images/level1.png",
  "./assets/images/level2.png",
  "./assets/images/level3.png",
  "./assets/images/level4.png",
  "./assets/images/elmetto.png",
  "./assets/images/elmetto_empty.png",
  "./assets/images/start1.png",
  "./assets/images/start2.png",
  "./assets/images/start3.png",
  "./assets/images/catched1.png",
  "./assets/images/catched2.png",
  "./assets/images/catched3.png",
  "./assets/images/gameover1.png",
  "./assets/images/gameover2.png",
  "./assets/images/gameover3.png",
  "./assets/images/gameover_banner.png",
  "./assets/images/pavimento.png",
  "./assets/images/pavimento_0.png",
  "./assets/images/pavimento_1.png",
  "./assets/images/pavimento_2.png",
  "./assets/images/pavimento_scalasx.png",
  "./assets/images/pavimento_scaladx.png",
  "./assets/images/pavimento_carrello.png",
  "./assets/images/pavimento_bloccointero.png",
  "./assets/images/pavimento_bloccoparzialedx.png",
  "./assets/sounds/avviogioco.ogg",
  "./assets/sounds/fase_passata.ogg",
  "./assets/sounds/vitapersa.ogg",
  "./assets/sounds/catchedharry.ogg",
  "./assets/sounds/gameover.ogg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => {
      return cached || fetch(event.request);
    })
  );
});
