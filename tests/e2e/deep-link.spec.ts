import { expect, test } from '@playwright/test';

test('iç içe bir adres doğrudan açılınca uygulama yüklenir (dosya yolları mutlak)', async ({ page }) => {
	const missing: string[] = [];
	page.on('response', (r) => r.status() === 404 && missing.push(r.url()));
	await page.goto('/kitap/abc/duzenle');
	await expect(page).toHaveURL(/\/giris$/);
	await expect(page.getByRole('button', { name: 'Giriş yap' })).toBeVisible();
	expect(missing).toEqual([]);
});
