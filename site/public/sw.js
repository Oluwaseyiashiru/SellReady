/* Makes SellReady installable as an app. Its scope is /sellready/ only.
   Pages always come fresh from the network and nothing is cached, so the
   free-pack relay, your own AI key calls and the rest of the site are untouched. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(function () {
    return new Response('<!doctype html><meta name=viewport content="width=device-width"><title>SellReady</title><body style="font:16px system-ui;padding:40px;text-align:center;background:#060D20;color:#F3F8FF"><h2>You are offline</h2><p>Connect to the internet and open SellReady again.</p>', { headers: { 'content-type': 'text/html' } });
  }));
});
