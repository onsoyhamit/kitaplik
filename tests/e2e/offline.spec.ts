import { expect, test, type Page } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';

async function waitForController(page: Page) {
	await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15_000 });
}

test('çevrimdışı açılışta giriş ekranı önbellekten gelir', async ({ page, context }) => {
	await page.goto('/giris');
	await page.evaluate(() => navigator.serviceWorker.ready);
	await page.reload();
	await waitForController(page);
	await context.setOffline(true);
	await page.reload();
	await expect(page.getByRole('button', { name: 'Google ile devam et' })).toBeVisible();
	await context.setOffline(false);
});

test('yeni sürüm sayfayı kendiliğinden yenilemez, bildirim gösterir', async ({ page }) => {
	await page.goto('/giris');
	await page.evaluate(() => navigator.serviceWorker.ready);
	await page.reload();
	await waitForController(page);

	await page.getByLabel('E-posta').fill('yazdigim@ornek.com');
	const url = page.url();
	// Yeni sürüm yayımlanmış gibi: aynı kapsamda farklı betik adresiyle yeni bir SW kurulur ve bekler.
	await page.evaluate(() =>
		navigator.serviceWorker.register('/service-worker.js?v=yeni', { type: 'module' })
	);

	await expect(page.getByRole('status').filter({ hasText: 'Yeni sürüm hazır' })).toBeVisible({
		timeout: 15_000
	});
	expect(page.url()).toBe(url);
	await expect(page.getByLabel('E-posta')).toHaveValue('yazdigim@ornek.com');
});

test.describe('emülatörle', () => {
	requireEmulator();

	test('daha önce giriş yapmış kullanıcı çevrimdışı açınca kabuğu görür', async ({ page, context }) => {
		const email = uniqueEmail('cevrimdisi');
		await createVerifiedUser(email, 'abc12345');
		await signInViaEmulator(page, email, 'abc12345');
		await waitForController(page);
		await context.setOffline(true);
		await page.reload();
		await expect(page.getByRole('navigation').first()).toBeVisible();
		await expect(page).not.toHaveURL(/giris/);
		await context.setOffline(false);
	});
});
