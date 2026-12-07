import { expect, test } from '@playwright/test';
import { requireEmulator } from './helpers.ts';

test.describe('telefondan deneme', () => {
	requireEmulator();

	// Telefon emülatöre bilgisayarın ağ adresiyle bağlanır; güvenlik politikası bunu engellememeli.
	test('emülatör derlemesi localhost dışındaki bir adrese de bağlanabilir', async ({ page }) => {
		await page.goto('/giris');
		await expect(page.getByLabel('E-posta')).toBeVisible();
		const reached = await page.evaluate(() =>
			fetch('http://127.0.0.1:9099/').then(
				(r) => r.ok,
				() => false
			)
		);
		expect(reached).toBe(true);
	});
});
