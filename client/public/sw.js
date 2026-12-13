self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'SafeHer SOS Alert', body: event.data?.text() || 'Emergency alert triggered!' };
  }

  const title = data.title || 'SafeHer SOS Alert';
  const options = {
    body: data.body || 'Tap to view live video, audio, and GPS location.',
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    vibrate: [500, 250, 500, 250, 500],
    requireInteraction: true,
    tag: 'safeher-sos-alert',
    renotify: true,
    data: { url: data.url || '/' },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
