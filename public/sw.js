self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data?.text() || "" };
  }

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        if (clients.some((client) => client.visibilityState === "visible"))
          return;
        return self.registration.showNotification(payload.title || "JajanGuys", {
          body: payload.body || "Pesanan kamu sudah diperbarui.",
          icon: "/brand/kantin-app-icon.png",
          badge: "/brand/kantin-app-icon.png",
          tag: payload.tag || "jajanguys-notification",
          data: { url: payload.url || "/orders" },
        });
      }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(
    event.notification.data?.url || "/orders",
    self.location.origin,
  );
  if (target.origin !== self.location.origin) {
    target.href = new URL("/orders", self.location.origin).href;
  }
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        const existing = clients.find(
          (client) => new URL(client.url).origin === target.origin,
        );
        if (existing) {
          return existing.navigate(target.href).then(() => existing.focus());
        }
        return self.clients.openWindow(target.href);
      }),
  );
});
