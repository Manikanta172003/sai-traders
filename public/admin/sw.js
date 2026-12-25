// Runs on the owner's phone in the background. It shows an alert when the shop says an order has come.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => e.waitUntil((async () => {
  for (const c of await self.clients.matchAll({type: "window"})) c.postMessage("order"); // an open owner page updates at once
  await self.registration.showNotification("New rice order", {body: "Open to see the bags and the buyer.", icon: "/assets/brand/board-512.png", badge: "/assets/brand/board-alert.png", tag: "order", renotify: true});
})()));
self.addEventListener("notificationclick", e => { e.notification.close(); e.waitUntil((async () => {
  const [open] = (await self.clients.matchAll({type: "window"})).filter(c => new URL(c.url).pathname === "/admin/");
  return open ? open.focus() : self.clients.openWindow("/admin/");
})()); });
