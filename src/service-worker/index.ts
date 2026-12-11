// Uygulama kabuğu önbellekten açılır; ağ beklenmez (1.x'teki açılış takılmasının ana nedeni ağ öncelikliydi).
// Yeni sürüm arka planda kurulur ve kullanıcı "Yenile" diyene kadar bekler (skipWaiting yalnız mesajla).
import { self } from '$app/service-worker';
import { assets, immutable } from '$app/manifest';
import { version } from '$app/env';
import { swHandles } from '../lib/pwa/sw-routing.ts';

const CACHE = `kabuk-${version}`;
const SHELL = '/';
// Kabuk ve adı değişmeyen dosyalar tarayıcı önbelleği atlanarak alınır: yoksa yeni sürüm bayat kabukla kurulur.
const FRESH = [SHELL, ...assets.map((f) => f.path)];
const HASHED = immutable.map((f) => f.path);

self.addEventListener('install', (event) => {
	const fresh = FRESH.map((url) => new Request(url, { cache: 'reload' }));
	event.waitUntil(caches.open(CACHE).then((c) => c.addAll([...fresh, ...HASHED])));
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
			await self.clients.claim();
		})()
	);
});

self.addEventListener('message', (event) => {
	if (event.data?.type === 'SKIP_WAITING') void self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method !== 'GET') return;
	const url = new URL(req.url);
	// Dış istekler ve Firebase giriş yardımcıları (/__/auth/…) SW'ye uğramaz.
	if (!swHandles(url, self.location.origin)) return;

	if (req.mode === 'navigate') {
		// Tek sayfa uygulama: her gezinme önbellekteki kabuğu alır.
		event.respondWith(caches.match(SHELL, { ignoreVary: true }).then((hit) => hit ?? fetch(req)));
		return;
	}

	event.respondWith(
		(async () => {
			// Vary (ör. Origin) farkı yüzünden önbellekteki dosya kaçmasın.
			const hit = await caches.match(req, { ignoreVary: true });
			if (hit) return hit;
			const res = await fetch(req);
			if (res.ok && url.pathname.startsWith('/_app/immutable/')) {
				const c = await caches.open(CACHE);
				void c.put(req, res.clone());
			}
			return res;
		})()
	);
});
