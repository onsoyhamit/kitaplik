import { expect, test } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { seedBooks } from './books-helpers.ts';

const PW = 'abc12345';

test.describe('dar ekran', () => {
	requireEmulator();

	test('hiçbir sayfa telefonda yana taşmaz', async ({ page }) => {
		test.setTimeout(90_000);
		await page.setViewportSize({ width: 360, height: 800 });
		const email = uniqueEmail('tasma');
		const uid = await createVerifiedUser(email, PW);
		const [id] = await seedBooks(uid, [{ title: 'Dune' }]);
		await signInViaEmulator(page, email, PW);
		const book = `/kitap/${id}`;
		const paths = [
			'/',
			'/kutuphane',
			'/istatistik',
			'/ekle',
			'/ekle/seri',
			'/odunc',
			'/notlar',
			'/raflar',
			'/cop',
			'/profil'
		];
		for (const path of [...paths, book, `${book}/duzenle`, `${book}/not`, `${book}/odunc`]) {
			await page.goto(path);
			await expect(page.getByRole('heading').first()).toBeVisible();
			await page.waitForTimeout(500); // kayıtlar yerleşsin
			const width = await page.evaluate(() => document.documentElement.scrollWidth);
			expect.soft(width, path).toBeLessThanOrEqual(360);
		}
		await page.goto('/profil');
		for (const summary of await page.locator('summary').all()) await summary.click();
		await page.waitForTimeout(500);
		const open = await page.evaluate(() => document.documentElement.scrollWidth);
		expect.soft(open, '/profil (bölümler açık)').toBeLessThanOrEqual(360);
	});
});
