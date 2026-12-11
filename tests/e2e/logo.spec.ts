import { expect, test } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';

test('açılışta logo görünür, uygulama hazır olunca kaybolur', async ({ page, request }) => {
	const html = await (await request.get('/giris')).text();
	expect(html).toContain('id="splash"');
	await page.goto('/giris');
	await expect(page.locator('#splash')).toHaveCount(0);
	await expect(page.getByRole('main').locator('img.logo')).toBeVisible();
});

test.describe('uygulama içinde', () => {
	requireEmulator();

	test('başlıkta (mobil) ya da yan menüde (masaüstü) logo vardır', async ({ page }) => {
		const email = uniqueEmail('logo');
		await createVerifiedUser(email, 'abc12345');
		await signInViaEmulator(page, email, 'abc12345');
		await expect(page.locator('img.logo:visible')).toHaveCount(1);
	});
});
