/* =====================================================================
   ミミがそっと支えてくれる、やさしいAIの小さな一歩 — オフライン用
   一度開いたページは、電波のない場所でも読めます。
   ===================================================================== */
const CACHE = "mimi-jp-step-v2";
const SHELL = [
  "./",
  "index.html",
  "styles.css",
  "app.js",
  "episodes.js",
  "manifest.json",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "apple-touch-icon.png",
  "img/cover.jpg",
  "img/mimi-01.png",
  "img/mimi-15.png",
  "img/mimi-16.png",
  "img/quiz-a.jpg",
  "img/quiz-b.jpg",
  "img/quiz-c.jpg",
  "img/quiz-d.jpg",
  "img/reward-01.png",
  "img/s01.png",
  "img/s02.png",
  "img/s03.png",
  "img/s04.png",
  "img/s05.png",
  "img/s06.png",
  "img/s07.png",
  "img/s08.png",
  "img/s09.png",
  "img/s10.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => {
      return Promise.all(
        SHELL.map((url) =>
          cache.add(new Request(url, { cache: "reload" })).catch(() => null)
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // ページを開くときは、新しいものを優先。だめなら、保存したもの。
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() =>
          caches.match(req).then((hit) => hit || caches.match("index.html")).then(
            (hit) => hit || new Response("オフラインです。", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } })
          )
        )
    );
    return;
  }

  // 絵やファイルは、保存したものをすぐ返し、裏で新しいものに入れかえる。
  event.respondWith(
    caches.match(req).then((hit) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => hit);
      return hit || network;
    })
  );
});
