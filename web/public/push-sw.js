self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('ناصح', {
      body: 'عندك تنبيه جديد',
      icon: '/favicon.svg',
      tag: 'naseh-notification',
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const target = new URL('/notifications', self.location.origin).href;
      for (const window of windows) {
        if (new URL(window.url).origin === self.location.origin) {
          await window.navigate(target);
          return window.focus();
        }
      }
      return self.clients.openWindow(target);
    })(),
  );
});
