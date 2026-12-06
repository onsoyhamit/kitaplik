import { expect, test } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { readBookAsAdmin, seedBooks } from './books-helpers.ts';

const PW = 'abc12345';

test.describe('ekleme ve düzenleme', () => {
	requireEmulator();

	test('boş başlık hatası; geçerli kitap eklenir ve düzenlenir', async ({ page }) => {
		test.setTimeout(60_000);
		const email = uniqueEmail('form');
		const uid = await createVerifiedUser(email, PW);
		await seedBooks(uid, [{ title: 'Dune' }]);
		await signInViaEmulator(page, email, PW);
		await expect(page.getByText(/Toplam\s*1\s*kitap/)).toBeVisible();

		await page.getByRole('link', { name: 'Ekle' }).first().click();
		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect(page.getByText('Kitabın adını yaz.')).toBeVisible();
		await expect(page.getByLabel('Kitap adı')).toBeFocused();

		await page.getByLabel('Kitap adı').fill('Tutunamayanlar');
		await page.getByLabel('Yazarlar').fill('Oğuz Atay');
		await page.getByLabel('Yayınevi').fill('İletişim');
		await page.getByLabel('ISBN', { exact: true }).fill('978-975-470-000-8');
		await page.getByLabel('Sayfa sayısı').fill('724');
		await page.getByRole('button', { name: 'Okundu', exact: true }).click();
		await expect(page.getByLabel('Bitiş tarihi')).toBeVisible();
		await page.getByRole('button', { name: 'Kaydet' }).click();

		await expect(page).toHaveURL(/\/kitap\/[\w-]+$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Tutunamayanlar' })).toBeVisible();
		await expect(page.getByText('İletişim · 724 s.')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Okundu', exact: true })).toHaveAttribute(
			'aria-pressed',
			'true'
		);

		await page.getByRole('link', { name: 'Düzenle' }).click();
		await expect(page.getByLabel('Kitap adı')).toHaveValue('Tutunamayanlar');
		await page.getByLabel('Kitap adı').fill('Tutunamayanlar (Roman)');
		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect(page.getByRole('heading', { level: 1, name: 'Tutunamayanlar (Roman)' })).toBeVisible();
		await page.getByRole('link', { name: 'Geri' }).click();
		await expect(page.getByText(/Toplam\s*2\s*kitap/)).toBeVisible();
		await expect(page.getByRole('link', { name: /Tutunamayanlar \(Roman\)/ })).toBeVisible();
	});

	test('çevrimdışı ekleme listede hemen görünür, bağlantı gelince sunucuya gider', async ({
		page,
		context
	}) => {
		test.setTimeout(60_000);
		const email = uniqueEmail('cevrimdisi');
		const uid = await createVerifiedUser(email, PW);
		await signInViaEmulator(page, email, PW);
		await page.getByRole('link', { name: 'Ekle' }).first().click();
		await expect(page.getByLabel('Kitap adı')).toBeVisible();
		await context.setOffline(true);
		await page.getByLabel('Kitap adı').fill('Çevrimdışı Kitap');
		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect(page.getByRole('heading', { level: 1, name: 'Çevrimdışı Kitap' })).toBeVisible();
		const id = page.url().split('/').at(-1)!;
		await page.getByRole('link', { name: 'Geri' }).click();
		await expect(page.getByRole('link', { name: /Çevrimdışı Kitap/ })).toBeVisible();
		expect(await readBookAsAdmin(uid, id)).toBeNull();
		await context.setOffline(false);
		await expect
			.poll(async () => (await readBookAsAdmin(uid, id))?.title, { timeout: 20_000 })
			.toBe('Çevrimdışı Kitap');
	});
});
