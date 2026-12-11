import { expect, test } from '@playwright/test';
import { requireEmulator } from './helpers.ts';

requireEmulator();

test('geçici e-postayla kayıt reddedilir, hesap açılmaz', async ({ page }) => {
	await page.goto('/kayit');
	await page.getByLabel('Adın').fill('Deneme');
	await page.getByLabel('E-posta').fill(`gecici-${Date.now()}@mailinator.com`);
	await page.getByLabel('Şifre', { exact: true }).fill('deneme-sifre-1');
	await page.getByLabel('Şifre tekrar').fill('deneme-sifre-1');
	await page.getByRole('checkbox').check();
	let signUps = 0;
	page.on('request', (r) => {
		if (r.url().includes('accounts:signUp')) signUps++;
	});
	await page.getByRole('button', { name: 'Kayıt ol' }).click();
	await expect(page.getByRole('alert')).toContainText('tek kullanımlık');
	await expect(page).toHaveURL(/\/kayit$/);
	expect(signUps).toBe(0);
});
