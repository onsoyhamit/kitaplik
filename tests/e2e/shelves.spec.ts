import { expect, test, type Page } from '@playwright/test';
import {
	createVerifiedUser,
	requireEmulator,
	signInViaEmulator,
	uniqueEmail,
	openProfile
} from './helpers.ts';
import { seedBooks } from './books-helpers.ts';

const PW = 'abc12345';

async function openShelves(page: Page) {
	await openProfile(page, 'Veriler');
	await page.getByRole('main').getByRole('link', { name: 'Raflar' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Raflar' })).toBeVisible();
}

async function openBook(page: Page, title: string) {
	await page.getByRole('link', { name: "Kütüphane'm", exact: true }).first().click();
	await page.getByRole('link', { name: new RegExp(title) }).click();
	await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
}

test.describe('raflar', () => {
	requireEmulator();

	test('oluştur, kitaba ekle, listede süz, yeniden adlandır, sil', async ({ page }) => {
		test.setTimeout(90_000);
		const email = uniqueEmail('raf');
		const uid = await createVerifiedUser(email, PW);
		await seedBooks(uid, [{ title: 'Kürk Mantolu Madonna' }, { title: 'Dune' }]);
		await signInViaEmulator(page, email, PW);
		await expect(page.getByText(/Toplam\s*2\s*kitap/)).toBeVisible();

		await openShelves(page);
		await page.getByRole('button', { name: 'Raf ekle' }).click();
		await expect(page.getByText('Rafın adını yaz.')).toBeVisible();
		await page.getByLabel('Yeni raf').fill('Roman');
		await page.getByRole('button', { name: 'Raf ekle' }).click();
		await expect(page.getByRole('listitem').filter({ hasText: 'Roman' })).toBeVisible();

		await openBook(page, 'Kürk Mantolu Madonna');
		await page.getByRole('link', { name: 'Düzenle' }).click();
		await page.getByRole('checkbox', { name: 'Roman' }).check();
		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect(page.getByRole('list', { name: 'Raflar' })).toContainText('Roman');

		await page.getByRole('link', { name: 'Geri' }).click();
		await page.getByLabel('Raf', { exact: true }).selectOption({ label: 'Roman' });
		const rows = page.getByRole('list', { name: 'Kitaplar' }).getByRole('listitem');
		await expect(rows).toHaveCount(1);
		await expect(rows).toContainText('Kürk Mantolu Madonna');
		await page.getByLabel('Raf', { exact: true }).selectOption({ label: 'Bütün raflar' });
		await expect(rows).toHaveCount(2);

		await openShelves(page);
		await page.getByRole('button', { name: 'Roman rafının adını değiştir' }).click();
		await page.getByLabel('Rafın yeni adı').fill('Romanlar');
		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect(page.getByRole('listitem').filter({ hasText: 'Romanlar' })).toBeVisible();
		await openBook(page, 'Kürk Mantolu Madonna');
		await expect(page.getByRole('list', { name: 'Raflar' })).toContainText('Romanlar');

		await openShelves(page);
		await page.getByRole('button', { name: 'Romanlar rafını sil' }).click();
		await page.getByRole('dialog').getByRole('button', { name: 'Rafı sil' }).click();
		await expect(page.getByText('Henüz raf yok.')).toBeVisible();
		await openBook(page, 'Kürk Mantolu Madonna');
		await expect(page.getByRole('list', { name: 'Raflar' })).toHaveCount(0);
	});
});
