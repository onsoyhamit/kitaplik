import { expect, test } from '@playwright/test';

// Yapılandırmadaki "görüldü" işareti burada sıfırlanır: ilk kez açan biri.
test.use({ storageState: { cookies: [], origins: [] } });

test('ilk açılışta dört tanıtım sayfası bir kez görünür', async ({ page }) => {
	await page.goto('/giris');
	await expect(page.getByRole('heading', { name: 'Tüm kitaplığın cebinde' })).toBeVisible();
	for (const next of [
		'Okuduğunu işaretle',
		'Verdiğin kitabı unutma',
		'Düşüncelerini ve bağlantıları sakla'
	]) {
		await page.getByRole('button', { name: 'Devam et' }).click();
		await expect(page.getByRole('heading', { name: next })).toBeVisible();
	}
	await page.getByRole('button', { name: 'Başla' }).click();
	await expect(page.getByLabel('E-posta')).toBeVisible();
	await page.reload();
	await expect(page.getByLabel('E-posta')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Devam et', exact: true })).toHaveCount(0);
});

test('"Atla" tanıtımı kapatır', async ({ page }) => {
	await page.goto('/giris');
	await page.getByRole('button', { name: 'Atla' }).click();
	await expect(page.getByLabel('E-posta')).toBeVisible();
});
