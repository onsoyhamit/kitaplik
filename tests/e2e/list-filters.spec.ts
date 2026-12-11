import { expect, test } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { seedBooks, seedDocs } from './books-helpers.ts';

requireEmulator();
const PW = 'deneme-sifre-1';

test('süzgeçler dar ekrana sığar; "Notlu" ve notlarda arama çalışır', async ({ page }) => {
	test.setTimeout(60_000);
	await page.setViewportSize({ width: 360, height: 740 });
	const email = uniqueEmail('suzgec');
	const uid = await createVerifiedUser(email, PW);
	const [dune] = await seedBooks(uid, [{ title: 'Dune' }, { title: 'Emma' }]);
	const now = new Date();
	await seedDocs(uid, 'notes', [
		{
			bookId: dune,
			text: 'Çöl gezegeni',
			page: null,
			photoPaths: [],
			photoUrls: [],
			createdAt: now,
			updatedAt: now
		}
	]);
	await signInViaEmulator(page, email, PW);

	const group = page.getByRole('group', { name: 'Süz' });
	await expect(group.getByRole('button')).toHaveCount(6);
	for (const width of [360, 320]) {
		await page.setViewportSize({ width, height: 740 });
		const tops = new Set<number>();
		for (const button of await group.getByRole('button').all()) {
			const box = (await button.boundingBox())!;
			tops.add(Math.round(box.y));
			expect(box.x).toBeGreaterThanOrEqual(0);
			expect(box.x + box.width).toBeLessThanOrEqual(width);
			// Yazı kutusundan taşmasın.
			expect(
				await button.evaluate((el) => {
					const own = el.getBoundingClientRect();
					return [...el.children].every((c) => c.getBoundingClientRect().width <= own.width);
				})
			).toBe(true);
		}
		expect(tops.size).toBe(1); // tek sıra
	}

	const rows = page.getByRole('list', { name: 'Kitaplar' }).getByRole('listitem');
	await group.getByRole('button', { name: /^Notlu/ }).click();
	await expect(rows).toHaveCount(1);
	await expect(rows.first()).toContainText('Dune');

	await group.getByRole('button', { name: /^Tümü/ }).click();
	await page.getByRole('searchbox', { name: 'Kitap, yazar veya notlarında ara' }).fill('çöl');
	await expect(rows).toHaveCount(1);
	await expect(rows.first()).toContainText('Dune');
});
