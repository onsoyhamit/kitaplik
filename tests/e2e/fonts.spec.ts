import { expect, test } from '@playwright/test';

test('fontlar yerelden gelir, Google Fonts isteği yok', async ({ page }) => {
	const requests: string[] = [];
	page.on('request', (r) => requests.push(r.url()));
	await page.goto('/giris');
	await page.getByRole('heading', { level: 1 }).waitFor();
	await page.evaluate(() => document.fonts.ready);
	expect(requests.some((u) => u.includes('fonts.googleapis.com') || u.includes('fonts.gstatic.com'))).toBe(
		false
	);
	expect(requests.some((u) => u.includes('/fonts/dm-sans-latin-400-normal.woff2'))).toBe(true);
	const family = await page.evaluate(() => getComputedStyle(document.querySelector('h1')!).fontFamily);
	expect(family).toContain('Fraunces');
});
