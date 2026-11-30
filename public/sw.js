const DEFAULT_URL = "/orders";

const APP_ICON = "/brand/kantin-app-icon.png";
const APP_BADGE = "/brand/kantin-app-icon.png";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

function safeTargetUrl(rawUrl) {
  try {
    const url = new URL(rawUrl || DEFAULT_URL, self.location.origin);

    if (url.origin === self.location.origin) {
      return url;
    }
  } catch {}

  return new URL(DEFAULT_URL, self.location.origin);
}

self.addEventListener("push", (event) => {
  let payload = {};

  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {
      body: event.data?.text(),
    };
  }

  const title = payload.title || "JajanGuys";

  const options = {
    body: payload.body || "Ada pembaruan pesanan.",
    icon: payload.icon || APP_ICON,
    badge: payload.badge || APP_BADGE,
    image: payload.image || undefined,

    tag: payload.tag || `jajanguys-${Date.now()}`,
    renotify: true,

    requireInteraction: Boolean(payload.requireInteraction),

    vibrate: [200, 100, 200],
    timestamp: payload.timestamp || Date.now(),

    dir: "auto",
    lang: "id-ID",

    data: {
      url: payload.url || DEFAULT_URL,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const target = safeTargetUrl(event.notification.data?.url);

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      const existing = windows.find((client) => {
        try {
          return new URL(client.url).origin === target.origin;
        } catch {
          return false;
        }
      });

      if (existing) {
        try {
          const client =
            existing.url === target.href
              ? existing
              : (await existing.navigate(target.href)) || existing;

          return await client.focus();
        } catch {}
      }

      return self.clients.openWindow(target.href);
    })(),
  );
});
