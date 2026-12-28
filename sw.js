// Dollar Heist: shows range alerts as notifications on phones and computers. It keeps no data and changes no page.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((all) => {
    const page = all[0];
    if (!page) return self.clients.openWindow("/");
    page.postMessage("range-alert");
    return page.focus();
  }));
});
