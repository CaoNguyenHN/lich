/* Service worker: chạy ngoại tuyến + kích hoạt bản cập nhật do người dùng chọn.
 *
 * KHI PHÁT HÀNH BẢN MỚI: chỉ cần đổi VERSION bên dưới (ví dụ "1.0.1" -> "1.0.2").
 * Số này đồng thời là: tên cache, số phiên bản hiển thị ở chân trang
 * và số phiên bản trong thông báo cập nhật.
 */
const VERSION = "1.0.1";

const CACHE_PREFIX = "lich-van-nien-";
const CACHE_NAME = CACHE_PREFIX + "v" + VERSION;

// Mọi tệp ứng dụng cần để chạy ngoại tuyến. Thêm tệp mới vào đây nếu có.
// (Các ảnh minh họa README *.png / images/ không cần cho ứng dụng nên không lưu.)
const APP_SHELL = [
  "./",
  "./index.html",
  "./jquery.amlich.css",
  "./amlich-vanilla.min.js",
  "./data-min.json",
  "./pwa.css",
  "./pwa-register.js",
  "./pwa-install.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-32.png",
  "./icons/icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // cache: "reload" bỏ qua HTTP cache của trình duyệt/CDN để bản mới chắc chắn
    // chứa tệp mới nhất. Nếu một tệp lỗi, cả lần cài đặt bị hủy và bản cũ vẫn dùng tiếp.
    await Promise.all(APP_SHELL.map(async (path) => {
      const response = await fetch(new Request(path, { cache: "reload" }));
      if (!response.ok) throw new Error("Không tải được " + path + " (" + response.status + ")");
      await cache.put(path, response);
    }));
    // Không skipWaiting ở đây: người dùng tự chọn lúc kích hoạt bản mới.
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
  } else if (data.type === "GET_VERSION") {
    const reply = { type: "VERSION", version: VERSION };
    if (event.ports && event.ports[0]) event.ports[0].postMessage(reply);
    else if (event.source) event.source.postMessage(reply);
  }
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Ưu tiên cache của đúng phiên bản đang chạy (nhanh, và dùng được khi mất mạng).
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request, { ignoreSearch: request.mode === "navigate" });
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok) cache.put(request, response.clone());
      return response;
    } catch (_) {
      if (request.mode === "navigate") {
        return (await cache.match("./index.html")) || Response.error();
      }
      return Response.error();
    }
  })());
});
