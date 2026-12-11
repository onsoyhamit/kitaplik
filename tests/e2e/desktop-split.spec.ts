import { expect, test } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { seedBooks } from './books-helpers.ts';

test.describe('masaüstü yerleşimi', () => {
	requireEmulator();

	test('masaüstünde liste ve detay yan yana; kitaptan kitaba geçişte arama ve kaydırma korunur', async ({
		page,
		isMobile
	}) => {
		test.skip(isMobile, 'masaüstü yerleşimi');
		test.setTimeout(60_000);
		const email = uniqueEmail('yanyana');
		const uid = await createVerifiedUser(email, 'abc12345');
		await seedBooks(uid, 40);
		await signInViaEmulator(page, email, 'abc12345');
		await expect(page.getByText('Bir kitap seç')).toBeVisible();

		const search = page.getByLabel('Kitap, yazar veya notlarında ara');
		await search.fill('kitap 00');
		const list = page.getByRole('list', { name: 'Kitaplar' }).last();
		await list.getByRole('link', { name: /Kitap 0030/ }).scrollIntoViewIfNeeded();
		const pane = page.locator('[data-list-pane]');
		const before = await pane.evaluate((el) => el.scrollTop);
		expect(before).toBeGreaterThan(0);

		await list.getByRole('link', { name: /Kitap 0030/ }).click();
		await expect(page.getByRole('heading', { level: 1, name: 'Kitap 0030' })).toBeVisible();
		await expect(list.getByRole('link', { name: /Kitap 0030/ })).toHaveAttribute('aria-current', 'page');
		await expect(search).toHaveValue('kitap 00');
		expect(await pane.evaluate((el) => el.scrollTop)).toBe(before);

		await list.getByRole('link', { name: /Kitap 0029/ }).click();
		await expect(page.getByRole('heading', { level: 1, name: 'Kitap 0029' })).toBeVisible();
		await expect(search).toHaveValue('kitap 00');
		expect(await pane.evaluate((el) => el.scrollTop)).toBe(before);
	});

	test('masaüstünde listeden klavyeyle kitap açılınca odak ayrıntıya geçer', async ({ page, isMobile }) => {
		test.skip(isMobile, 'masaüstü yerleşimi');
		const email = uniqueEmail('yanodak');
		const uid = await createVerifiedUser(email, 'abc12345');
		await seedBooks(uid, [{ title: 'Huzur' }, { title: 'Dune' }]);
		await signInViaEmulator(page, email, 'abc12345');
		await page.getByRole('link', { name: /Huzur/ }).focus();
		await page.keyboard.press('Enter');
		await expect(page.getByRole('heading', { level: 1, name: 'Huzur' })).toBeVisible();
		// Odak listede kalsaydı "Düzenle"ye varmak için bütün listeyi Tab'la geçmek gerekirdi.
		await expect(page.getByRole('region', { name: 'Kitap ayrıntısı' })).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(page.getByRole('link', { name: 'Geri' })).toBeFocused();
	});

	test('telefonda detayda liste yok', async ({ page, isMobile }) => {
		test.skip(!isMobile, 'telefon yerleşimi');
		const email = uniqueEmail('tekbolme');
		const uid = await createVerifiedUser(email, 'abc12345');
		await seedBooks(uid, [{ title: 'Tek Kitap' }, { title: 'İkinci Kitap' }]);
		await signInViaEmulator(page, email, 'abc12345');
		await expect(page.getByText('Bir kitap seç')).toHaveCount(0);
		await page.getByRole('link', { name: /Tek Kitap/ }).click();
		await expect(page.getByRole('heading', { level: 1, name: 'Tek Kitap' })).toBeVisible();
		await expect(page.getByRole('list', { name: 'Kitaplar' })).toHaveCount(0);
	});
});
