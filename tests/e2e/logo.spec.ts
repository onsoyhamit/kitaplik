import { expect, test } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';

test('açılışta logo ve Kitaplığım yazısı görünür, uygulama hazır olunca kaybolur', async ({
	page,
	request
}) => {
	const html = await (await request.get('/giris')).text();
	expect(html).toContain('id="splash"');
	expect(html.replace(/\s+/g, '')).toContain('id="sp-word"><span>K</span><span>i</span>');
	await page.goto('/giris');
	await expect(page.locator('#splash')).toHaveCount(0);
	await expect(page.getByRole('main').locator('.logo')).toBeVisible();
});

test('sıfırdan açılışta tam animasyon 1,7 sn sürer; aynı oturumda tekrar kısa olur', async ({ page }) => {
	// Otomasyon tarayıcısı kısa hali görür; gerçek bir kullanıcı gibi davran.
	await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
	const t0 = Date.now();
	await page.goto('/giris');
	await expect(page.locator('#sp-word span')).toHaveCount(10);
	await expect(page.locator('#splash')).toHaveCount(0, { timeout: 5000 });
	const took = Date.now() - t0;
	expect(took).toBeGreaterThanOrEqual(1500);
	expect(took).toBeLessThan(4000);
	// Aynı sekme oturumu: kitaplar düşmez.
	await page.reload();
	await expect(page.locator('#splash .fb')).toHaveCount(0);
	await expect(page.locator('#splash')).toHaveCount(0, { timeout: 3000 });
});

test.describe('uygulama içinde', () => {
	requireEmulator();

	test('başlıkta (mobil) ya da yan menüde (masaüstü) logo vardır', async ({ page }) => {
		const email = uniqueEmail('logo');
		await createVerifiedUser(email, 'abc12345');
		await signInViaEmulator(page, email, 'abc12345');
		await expect(page.locator('.logo:visible')).toHaveCount(1);
	});
});
