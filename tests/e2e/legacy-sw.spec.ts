import { expect, test } from '@playwright/test';

// 1.x, kitapligim55.web.app'te /sw.js'i kaydetmişti. 2.0 yayına girince tarayıcı o çalışanı güncellemek için
// /sw.js ister: 2.0 kendini silen bir /sw.js sunar ki eski önbellek ve kayıt temizlensin.
test('1.x service worker kendini siler ve eski önbelleği temizler', async ({ page }) => {
	await page.goto('/giris');
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	const res = await page.request.get('/sw.js');
	expect(res.headers()['content-type']).toMatch(/javascript/);

	await page.evaluate(async () => {
		// 2.0'ın kendi çalışanı bu denemeye karışmasın.
		for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
		const c = await caches.open('kitaplik-v51');
		await c.put('/eski', new Response('1.x'));
		await navigator.serviceWorker.register('/sw.js', { scope: '/' });
	});
	await expect.poll(() => page.evaluate(() => caches.has('kitaplik-v51')), { timeout: 15_000 }).toBe(false);
	await expect
		.poll(
			() =>
				page.evaluate(async () =>
					(await navigator.serviceWorker.getRegistrations()).some((r) =>
						[r.active, r.waiting, r.installing].some((w) => w?.scriptURL.endsWith('/sw.js'))
					)
				),
			{ timeout: 15_000 }
		)
		.toBe(false);
});
