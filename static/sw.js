// 1.x service worker'ının yerine geçer: eski önbelleği siler, kaydı kaldırır, açık sekmeleri yeniler.
// Hem kitapligim55 (static/sw.js) hem eski kitapligim.web.app (legacy-redirect/sw.js) bunu sunar.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			for (const key of await caches.keys()) if (key.startsWith('kitaplik-')) await caches.delete(key);
			await self.registration.unregister();
			for (const client of await self.clients.matchAll({ type: 'window' }))
				client.navigate(client.url).catch(() => {});
		})()
	);
});
