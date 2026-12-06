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

test('içerik güvenlik politikası uygulanır ve ihlal yok', async ({ page }) => {
	const violations: string[] = [];
	page.on('console', (m) => {
		if (/Content Security Policy/i.test(m.text())) violations.push(m.text());
	});
	await page.goto('/giris');
	await page.getByRole('heading', { level: 1 }).waitFor();
	// Statik index.html'de meta etiketi, dinamik işlenen yanıtta (önizleme) HTTP başlığı olarak gelir.
	const res = await page.request.get('/giris');
	const meta = (await res.text()).match(/http-equiv="content-security-policy" content="([^"]+)"/)?.[1];
	const csp = res.headers()['content-security-policy'] ?? meta ?? '';
	expect(csp).toContain("object-src 'none'");
	expect(csp).toMatch(/script-src 'self'[^;]*'sha256-/);
	expect(csp).not.toContain('fonts.googleapis.com');
	expect(violations).toEqual([]);
});
