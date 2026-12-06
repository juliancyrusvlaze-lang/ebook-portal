const CACHE_NAME = "sintaklat-cache-v5";

const CORE_PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/style.css",
  "./css/style.css?v=7",
  "./js/modules_data.js",
  "./js/modules_data.js?v=6",
  "./js/vendor/qrcode.min.js",
  "./js/vendor/qrcode.min.js?v=6",
  "./js/vendor/jsQR.min.js",
  "./js/vendor/jsQR.min.js?v=6",
  "./js/app.js",
  "./js/app.js?v=6",
  "./assets/favicon.png",
  "./assets/favicon.png?v=4",
  "./assets/icon-192.png",
  "./assets/icon-192.png?v=4",
  "./assets/icon.png",
  "./assets/icon.png?v=4",
  "./assets/characters_sprite.png",
  "./assets/audio/quiz/correct_01.mp3",
  "./assets/audio/quiz/correct_02.mp3",
  "./assets/audio/quiz/correct_03.mp3",
  "./assets/audio/quiz/correct_04.mp3",
  "./assets/audio/quiz/correct_05.mp3",
  "./assets/audio/quiz/correct_06.mp3",
  "./assets/audio/quiz/correct_07.mp3",
  "./assets/audio/quiz/correct_08.mp3",
  "./assets/audio/quiz/correct_09.mp3",
  "./assets/audio/quiz/correct_10.mp3",
  "./assets/audio/quiz/incorrect_01.mp3",
  "./assets/audio/quiz/incorrect_02.mp3",
  "./assets/audio/quiz/incorrect_03.mp3",
  "./assets/audio/quiz/incorrect_04.mp3",
  "./assets/audio/quiz/incorrect_05.mp3",
  "./assets/audio/quiz/incorrect_06.mp3",
  "./assets/audio/quiz/incorrect_07.mp3",
  "./assets/audio/quiz/incorrect_08.mp3",
  "./assets/audio/quiz/incorrect_09.mp3",
  "./assets/audio/quiz/incorrect_10.mp3",
  "./assets/audio/quiz/streak_01.mp3",
  "./assets/audio/quiz/streak_02.mp3",
  "./assets/audio/quiz/streak_03.mp3",
  "./assets/audio/quiz/streak_04.mp3"
];

const LECTURE_AUDIO_URLS = [
  "./audio/lectures/g10/1.mp3",
  "./audio/lectures/g10/10.mp3",
  "./audio/lectures/g10/100.mp3",
  "./audio/lectures/g10/101.mp3",
  "./audio/lectures/g10/102.mp3",
  "./audio/lectures/g10/103.mp3",
  "./audio/lectures/g10/104.mp3",
  "./audio/lectures/g10/105.mp3",
  "./audio/lectures/g10/106.mp3",
  "./audio/lectures/g10/107.mp3",
  "./audio/lectures/g10/108.mp3",
  "./audio/lectures/g10/109.mp3",
  "./audio/lectures/g10/11.mp3",
  "./audio/lectures/g10/110.mp3",
  "./audio/lectures/g10/111.mp3",
  "./audio/lectures/g10/112.mp3",
  "./audio/lectures/g10/113.mp3",
  "./audio/lectures/g10/114.mp3",
  "./audio/lectures/g10/115.mp3",
  "./audio/lectures/g10/116.mp3",
  "./audio/lectures/g10/117.mp3",
  "./audio/lectures/g10/118.mp3",
  "./audio/lectures/g10/119.mp3",
  "./audio/lectures/g10/12.mp3",
  "./audio/lectures/g10/120.mp3",
  "./audio/lectures/g10/121.mp3",
  "./audio/lectures/g10/122.mp3",
  "./audio/lectures/g10/123.mp3",
  "./audio/lectures/g10/124.mp3",
  "./audio/lectures/g10/125.mp3",
  "./audio/lectures/g10/126.mp3",
  "./audio/lectures/g10/127.mp3",
  "./audio/lectures/g10/128.mp3",
  "./audio/lectures/g10/129.mp3",
  "./audio/lectures/g10/13.mp3",
  "./audio/lectures/g10/130.mp3",
  "./audio/lectures/g10/131.mp3",
  "./audio/lectures/g10/132.mp3",
  "./audio/lectures/g10/133.mp3",
  "./audio/lectures/g10/134.mp3",
  "./audio/lectures/g10/135.mp3",
  "./audio/lectures/g10/136.mp3",
  "./audio/lectures/g10/137.mp3",
  "./audio/lectures/g10/138.mp3",
  "./audio/lectures/g10/139.mp3",
  "./audio/lectures/g10/14.mp3",
  "./audio/lectures/g10/15.mp3",
  "./audio/lectures/g10/16.mp3",
  "./audio/lectures/g10/17.mp3",
  "./audio/lectures/g10/18.mp3",
  "./audio/lectures/g10/19.mp3",
  "./audio/lectures/g10/2.mp3",
  "./audio/lectures/g10/20.mp3",
  "./audio/lectures/g10/21.mp3",
  "./audio/lectures/g10/22.mp3",
  "./audio/lectures/g10/23.mp3",
  "./audio/lectures/g10/24.mp3",
  "./audio/lectures/g10/25.mp3",
  "./audio/lectures/g10/26.mp3",
  "./audio/lectures/g10/27.mp3",
  "./audio/lectures/g10/28.mp3",
  "./audio/lectures/g10/29.mp3",
  "./audio/lectures/g10/3.mp3",
  "./audio/lectures/g10/30.mp3",
  "./audio/lectures/g10/31.mp3",
  "./audio/lectures/g10/32.mp3",
  "./audio/lectures/g10/33.mp3",
  "./audio/lectures/g10/34.mp3",
  "./audio/lectures/g10/35.mp3",
  "./audio/lectures/g10/36.mp3",
  "./audio/lectures/g10/37.mp3",
  "./audio/lectures/g10/38.mp3",
  "./audio/lectures/g10/39.mp3",
  "./audio/lectures/g10/4.mp3",
  "./audio/lectures/g10/40.mp3",
  "./audio/lectures/g10/41.mp3",
  "./audio/lectures/g10/42.mp3",
  "./audio/lectures/g10/43.mp3",
  "./audio/lectures/g10/44.mp3",
  "./audio/lectures/g10/45.mp3",
  "./audio/lectures/g10/46.mp3",
  "./audio/lectures/g10/47.mp3",
  "./audio/lectures/g10/48.mp3",
  "./audio/lectures/g10/49.mp3",
  "./audio/lectures/g10/5.mp3",
  "./audio/lectures/g10/50.mp3",
  "./audio/lectures/g10/51.mp3",
  "./audio/lectures/g10/52.mp3",
  "./audio/lectures/g10/53.mp3",
  "./audio/lectures/g10/54.mp3",
  "./audio/lectures/g10/55.mp3",
  "./audio/lectures/g10/56.mp3",
  "./audio/lectures/g10/57.mp3",
  "./audio/lectures/g10/58.mp3",
  "./audio/lectures/g10/59.mp3",
  "./audio/lectures/g10/6.mp3",
  "./audio/lectures/g10/60.mp3",
  "./audio/lectures/g10/61.mp3",
  "./audio/lectures/g10/62.mp3",
  "./audio/lectures/g10/63.mp3",
  "./audio/lectures/g10/64.mp3",
  "./audio/lectures/g10/65.mp3",
  "./audio/lectures/g10/66.mp3",
  "./audio/lectures/g10/67.mp3",
  "./audio/lectures/g10/68.mp3",
  "./audio/lectures/g10/69.mp3",
  "./audio/lectures/g10/7.mp3",
  "./audio/lectures/g10/70.mp3",
  "./audio/lectures/g10/71.mp3",
  "./audio/lectures/g10/72.mp3",
  "./audio/lectures/g10/73.mp3",
  "./audio/lectures/g10/74.mp3",
  "./audio/lectures/g10/75.mp3",
  "./audio/lectures/g10/76.mp3",
  "./audio/lectures/g10/77.mp3",
  "./audio/lectures/g10/78.mp3",
  "./audio/lectures/g10/79.mp3",
  "./audio/lectures/g10/8.mp3",
  "./audio/lectures/g10/80.mp3",
  "./audio/lectures/g10/81.mp3",
  "./audio/lectures/g10/82.mp3",
  "./audio/lectures/g10/83.mp3",
  "./audio/lectures/g10/84.mp3",
  "./audio/lectures/g10/85.mp3",
  "./audio/lectures/g10/86.mp3",
  "./audio/lectures/g10/87.mp3",
  "./audio/lectures/g10/88.mp3",
  "./audio/lectures/g10/89.mp3",
  "./audio/lectures/g10/9.mp3",
  "./audio/lectures/g10/90.mp3",
  "./audio/lectures/g10/91.mp3",
  "./audio/lectures/g10/92.mp3",
  "./audio/lectures/g10/93.mp3",
  "./audio/lectures/g10/94.mp3",
  "./audio/lectures/g10/95.mp3",
  "./audio/lectures/g10/96.mp3",
  "./audio/lectures/g10/97.mp3",
  "./audio/lectures/g10/98.mp3",
  "./audio/lectures/g10/99.mp3",
  "./audio/lectures/g7/1.mp3",
  "./audio/lectures/g7/10.mp3",
  "./audio/lectures/g7/11.mp3",
  "./audio/lectures/g7/12.mp3",
  "./audio/lectures/g7/13.mp3",
  "./audio/lectures/g7/14.mp3",
  "./audio/lectures/g7/15.mp3",
  "./audio/lectures/g7/16.mp3",
  "./audio/lectures/g7/17.mp3",
  "./audio/lectures/g7/18.mp3",
  "./audio/lectures/g7/19.mp3",
  "./audio/lectures/g7/2.mp3",
  "./audio/lectures/g7/20.mp3",
  "./audio/lectures/g7/21.mp3",
  "./audio/lectures/g7/22.mp3",
  "./audio/lectures/g7/23.mp3",
  "./audio/lectures/g7/24.mp3",
  "./audio/lectures/g7/25.mp3",
  "./audio/lectures/g7/26.mp3",
  "./audio/lectures/g7/27.mp3",
  "./audio/lectures/g7/28.mp3",
  "./audio/lectures/g7/29.mp3",
  "./audio/lectures/g7/3.mp3",
  "./audio/lectures/g7/30.mp3",
  "./audio/lectures/g7/4.mp3",
  "./audio/lectures/g7/5.mp3",
  "./audio/lectures/g7/6.mp3",
  "./audio/lectures/g7/7.mp3",
  "./audio/lectures/g7/8.mp3",
  "./audio/lectures/g7/9.mp3",
  "./audio/lectures/g8/1.mp3",
  "./audio/lectures/g8/10.mp3",
  "./audio/lectures/g8/11.mp3",
  "./audio/lectures/g8/12.mp3",
  "./audio/lectures/g8/13.mp3",
  "./audio/lectures/g8/14.mp3",
  "./audio/lectures/g8/15.mp3",
  "./audio/lectures/g8/16.mp3",
  "./audio/lectures/g8/17.mp3",
  "./audio/lectures/g8/18.mp3",
  "./audio/lectures/g8/19.mp3",
  "./audio/lectures/g8/2.mp3",
  "./audio/lectures/g8/20.mp3",
  "./audio/lectures/g8/21.mp3",
  "./audio/lectures/g8/22.mp3",
  "./audio/lectures/g8/23.mp3",
  "./audio/lectures/g8/24.mp3",
  "./audio/lectures/g8/25.mp3",
  "./audio/lectures/g8/26.mp3",
  "./audio/lectures/g8/27.mp3",
  "./audio/lectures/g8/28.mp3",
  "./audio/lectures/g8/29.mp3",
  "./audio/lectures/g8/3.mp3",
  "./audio/lectures/g8/30.mp3",
  "./audio/lectures/g8/31.mp3",
  "./audio/lectures/g8/32.mp3",
  "./audio/lectures/g8/33.mp3",
  "./audio/lectures/g8/34.mp3",
  "./audio/lectures/g8/35.mp3",
  "./audio/lectures/g8/36.mp3",
  "./audio/lectures/g8/37.mp3",
  "./audio/lectures/g8/38.mp3",
  "./audio/lectures/g8/39.mp3",
  "./audio/lectures/g8/4.mp3",
  "./audio/lectures/g8/40.mp3",
  "./audio/lectures/g8/41.mp3",
  "./audio/lectures/g8/42.mp3",
  "./audio/lectures/g8/43.mp3",
  "./audio/lectures/g8/44.mp3",
  "./audio/lectures/g8/45.mp3",
  "./audio/lectures/g8/46.mp3",
  "./audio/lectures/g8/47.mp3",
  "./audio/lectures/g8/48.mp3",
  "./audio/lectures/g8/49.mp3",
  "./audio/lectures/g8/5.mp3",
  "./audio/lectures/g8/50.mp3",
  "./audio/lectures/g8/51.mp3",
  "./audio/lectures/g8/52.mp3",
  "./audio/lectures/g8/53.mp3",
  "./audio/lectures/g8/54.mp3",
  "./audio/lectures/g8/55.mp3",
  "./audio/lectures/g8/56.mp3",
  "./audio/lectures/g8/57.mp3",
  "./audio/lectures/g8/58.mp3",
  "./audio/lectures/g8/59.mp3",
  "./audio/lectures/g8/6.mp3",
  "./audio/lectures/g8/60.mp3",
  "./audio/lectures/g8/61.mp3",
  "./audio/lectures/g8/62.mp3",
  "./audio/lectures/g8/63.mp3",
  "./audio/lectures/g8/64.mp3",
  "./audio/lectures/g8/65.mp3",
  "./audio/lectures/g8/66.mp3",
  "./audio/lectures/g8/67.mp3",
  "./audio/lectures/g8/68.mp3",
  "./audio/lectures/g8/69.mp3",
  "./audio/lectures/g8/7.mp3",
  "./audio/lectures/g8/70.mp3",
  "./audio/lectures/g8/71.mp3",
  "./audio/lectures/g8/72.mp3",
  "./audio/lectures/g8/73.mp3",
  "./audio/lectures/g8/74.mp3",
  "./audio/lectures/g8/75.mp3",
  "./audio/lectures/g8/76.mp3",
  "./audio/lectures/g8/77.mp3",
  "./audio/lectures/g8/78.mp3",
  "./audio/lectures/g8/79.mp3",
  "./audio/lectures/g8/8.mp3",
  "./audio/lectures/g8/80.mp3",
  "./audio/lectures/g8/81.mp3",
  "./audio/lectures/g8/82.mp3",
  "./audio/lectures/g8/83.mp3",
  "./audio/lectures/g8/84.mp3",
  "./audio/lectures/g8/9.mp3",
  "./audio/lectures/g9/1.mp3",
  "./audio/lectures/g9/10.mp3",
  "./audio/lectures/g9/11.mp3",
  "./audio/lectures/g9/12.mp3",
  "./audio/lectures/g9/13.mp3",
  "./audio/lectures/g9/14.mp3",
  "./audio/lectures/g9/15.mp3",
  "./audio/lectures/g9/16.mp3",
  "./audio/lectures/g9/17.mp3",
  "./audio/lectures/g9/18.mp3",
  "./audio/lectures/g9/19.mp3",
  "./audio/lectures/g9/2.mp3",
  "./audio/lectures/g9/20.mp3",
  "./audio/lectures/g9/21.mp3",
  "./audio/lectures/g9/22.mp3",
  "./audio/lectures/g9/23.mp3",
  "./audio/lectures/g9/24.mp3",
  "./audio/lectures/g9/25.mp3",
  "./audio/lectures/g9/26.mp3",
  "./audio/lectures/g9/27.mp3",
  "./audio/lectures/g9/28.mp3",
  "./audio/lectures/g9/29.mp3",
  "./audio/lectures/g9/3.mp3",
  "./audio/lectures/g9/30.mp3",
  "./audio/lectures/g9/31.mp3",
  "./audio/lectures/g9/32.mp3",
  "./audio/lectures/g9/33.mp3",
  "./audio/lectures/g9/34.mp3",
  "./audio/lectures/g9/35.mp3",
  "./audio/lectures/g9/36.mp3",
  "./audio/lectures/g9/37.mp3",
  "./audio/lectures/g9/38.mp3",
  "./audio/lectures/g9/39.mp3",
  "./audio/lectures/g9/4.mp3",
  "./audio/lectures/g9/40.mp3",
  "./audio/lectures/g9/41.mp3",
  "./audio/lectures/g9/42.mp3",
  "./audio/lectures/g9/43.mp3",
  "./audio/lectures/g9/44.mp3",
  "./audio/lectures/g9/45.mp3",
  "./audio/lectures/g9/46.mp3",
  "./audio/lectures/g9/5.mp3",
  "./audio/lectures/g9/6.mp3",
  "./audio/lectures/g9/7.mp3",
  "./audio/lectures/g9/8.mp3",
  "./audio/lectures/g9/9.mp3"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

async function warmLectureAudioCache() {
  try {
    const cache = await caches.open(CACHE_NAME);
    const BATCH_SIZE = 6;
    for (let i = 0; i < LECTURE_AUDIO_URLS.length; i += BATCH_SIZE) {
      const batch = LECTURE_AUDIO_URLS.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async url => {
          try {
            const existing = await cache.match(url);
            if (!existing) {
              const res = await fetch(url, { cache: "no-cache" });
              if (res && res.ok && res.status === 200) {
                await cache.put(url, res);
              }
            }
          } catch (e) {}
        })
      );
    }
  } catch (e) {}
}

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
  warmLectureAudioCache();
});

async function buildRangeResponse(cachedResponse, rangeHeader) {
  try {
    const buf = await cachedResponse.arrayBuffer();
    const total = buf.byteLength;
    const match = /^bytes=(d*)-(d*)$/i.exec(String(rangeHeader || "").trim());
    if (!match) {
      return new Response(buf, {
        status: 200,
        statusText: "OK",
        headers: cachedResponse.headers
      });
    }
    let start = match[1] === "" ? 0 : Number(match[1]);
    let end = match[2] === "" ? total - 1 : Number(match[2]);
    if (match[1] === "" && match[2] !== "") {
      const suffixLen = Number(match[2]);
      start = Math.max(0, total - suffixLen);
      end = total - 1;
    }
    if (isNaN(start) || isNaN(end) || start > end || start >= total) {
      return new Response(null, {
        status: 416,
        statusText: "Range Not Satisfiable",
        headers: { "Content-Range": `bytes */${total}` }
      });
    }
    end = Math.min(end, total - 1);
    const slice = buf.slice(start, end + 1);
    const headers = new Headers(cachedResponse.headers);
    headers.set("Content-Range", `bytes ${start}-${end}/${total}`);
    headers.set("Content-Length", String(slice.byteLength));
    headers.set("Accept-Ranges", "bytes");
    return new Response(slice, {
      status: 206,
      statusText: "Partial Content",
      headers
    });
  } catch (e) {
    return cachedResponse;
  }
}

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (/\.(apk|exe)$/i.test(url.pathname)) return;

  const rangeHeader = request.headers.get("range");

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    let cached = await cache.match(request);
    if (!cached) {
      cached = await cache.match(request, { ignoreSearch: true });
    }
    if (!cached && request.mode === "navigate") {
      cached = (await cache.match("./index.html")) || (await cache.match("./"));
    }

    if (cached) {
      if (rangeHeader) {
        return buildRangeResponse(cached, rangeHeader);
      }
      return cached;
    }

    try {
      const networkResponse = await fetch(request);
      if (rangeHeader) {
        if (!networkResponse || networkResponse.status === 206) {
          fetch(new Request(request.url, { method: "GET" }))
            .then(fullRes => {
              if (fullRes && fullRes.ok && fullRes.status === 200) {
                cache.put(request.url, fullRes);
              }
            })
            .catch(() => {});
          return networkResponse;
        }
      }
      if (networkResponse && networkResponse.ok && networkResponse.status === 200) {
        cache.put(request, networkResponse.clone()).catch(() => {});
      }
      return networkResponse;
    } catch (err) {
      if (request.mode === "navigate") {
        const fallback = (await cache.match("./index.html")) || (await cache.match("./"));
        if (fallback) return fallback;
      }
      throw err;
    }
  })());
});
