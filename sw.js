// sw.js — service worker skeleton for NOEXCUSES
// Place this file at the root of your site (or update registration path).
// IMPORTANT: To receive push while site closed you need:
// 1) Serve site over HTTPS.
// 2) Server side push endpoint that sends Push API messages (VAPID).
// 3) On client call registration.pushManager.subscribe(...) and send subscription to server.
// 4) Server will send pushes to subscription endpoint.
// This sw only handles 'push' event to show notifications when server sends them.

self.addEventListener('install', event => {
    self.skipWaiting();
  });
  
  self.addEventListener('activate', event => {
    event.waitUntil(self.clients.claim());
  });
  
  self.addEventListener('push', function(event) {
    // event.data can contain payload from server (if supported)
    let data = { title: 'NOEXCUSES', body: 'Напоминание!', url: '/' };
    try {
      if (event.data) data = event.data.json();
    } catch(e){}
    const opts = {
      body: data.body,
      tag: 'noexcuses-push',
      renotify: true,
      data: { url: data.url || '/' }
    };
    event.waitUntil(self.registration.showNotification(data.title, opts));
  });
  
  self.addEventListener('notificationclick', function(event) {
    event.notification.close();
    const url = event.notification.data?.url || '/';
    event.waitUntil(
      clients.matchAll({ type: 'window' }).then(windowClients => {
        // try to focus existing tab
        for (let client of windowClients) {
          if (client.url === url && 'focus' in client) return client.focus();
        }
        if (clients.openWindow) return clients.openWindow(url);
      })
    );
  });

  