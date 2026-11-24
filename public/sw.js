
self.addEventListener("push", (event) => {
  let payload = {};

  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {
      body: event.data?.text() || "Ada pembaruan pesanan.",
    };
  }

  const title = payload.title || "JajanGuys";
  const options = {
    body: payload.body || "Ada pembaruan pesanan.",
    icon: "/brand/kantin-app-icon.png",
    badge: "/brand/kantin-app-icon.png",
    tag: payload.tag || `jajanguys-${Date.now()}`,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: [200, 100, 200],
    timestamp: Date.now(),
    dir: "auto",
    lang: "id-ID",
    data: {
      url: payload.url || "/orders",
    },
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const target = new URL(
    event.notification.data?.url || "/orders",
    self.location.origin
  );

  if (target.origin !== self.location.origin) {
    target.href = new URL("/orders", self.location.origin).href;
  }

  event.waitUntil(
    self.clients
      .matchAll({
        type: "window",
        includeUncontrolled: true,
      })
      .then((clients) => {
        const existing = clients.find(
          (client) => new URL(client.url).origin === target.origin
        );

        if (existing) {
          return existing.navigate(target.href).then(() => existing.focus());
        }

        return self.clients.openWindow(target.href);
      })
  );
});
