import { expect, test } from '@playwright/test';

test('uygulama açılıyor', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveTitle(/Kitaplığım$/);
});
