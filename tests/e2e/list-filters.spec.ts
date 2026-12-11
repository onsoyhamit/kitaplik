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
		// Bütün düğmeler aynı anda ölçülür: giriş animasyonu sürerken tek tek ölçmek farklı yükseklik verir.
		const boxes = await group.evaluate((el) =>
			[...el.querySelectorAll('button')].map((b) => {
				const own = b.getBoundingClientRect();
				return {
					left: own.left,
					right: own.right,
					top: Math.round(own.top),
					fits: [...b.children].every((c) => c.getBoundingClientRect().width <= own.width)
				};
			})
		);
		expect(new Set(boxes.map((b) => b.top)).size).toBe(1); // tek sıra
		expect(Math.min(...boxes.map((b) => b.left))).toBeGreaterThanOrEqual(0);
		expect(Math.max(...boxes.map((b) => b.right))).toBeLessThanOrEqual(width);
		expect(boxes.every((b) => b.fits)).toBe(true); // yazı kutusundan taşmasın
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
