const UPSTREAM = "https://antidote-tingling-coherent.ngrok-free.dev";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname !== "/api" && !url.pathname.startsWith("/api/") && !url.pathname.startsWith("/flower-shop/")) {
    return;
  }
  event.respondWith(proxy(request, url));
});

async function proxy(request, url) {
  const headers = new Headers(request.headers);
  headers.set("ngrok-skip-browser-warning", "1");
  headers.delete("host");

  const init = {
    method: request.method,
    headers,
    redirect: "manual",
    credentials: "omit",
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = await request.blob();
  }

  return fetch(`${UPSTREAM}${url.pathname}${url.search}`, init);
}
