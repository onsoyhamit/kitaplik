import { expect, test } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { readBookAsAdmin, seedBooks } from './books-helpers.ts';
import { mockCatalog } from './catalog-mock.ts';

const PW = 'abc12345';

test.describe('katalogdan ekleme', () => {
	requireEmulator();

	test('başlıkla ara, sonucu seç, form dolar, kaydedilir', async ({ page }) => {
		test.setTimeout(60_000);
		const email = uniqueEmail('katalog');
		const uid = await createVerifiedUser(email, PW);
		await mockCatalog(page);
		await signInViaEmulator(page, email, PW);
		await page.getByRole('link', { name: 'Ekle' }).first().click();

		await page.getByLabel('ISBN, başlık veya yazar').fill('sabahattin');
		await page.getByRole('button', { name: 'Ara', exact: true }).click();
		const results = page.getByRole('list', { name: 'Katalog sonuçları' });
		await expect(results.getByRole('listitem')).toHaveCount(2);
		await results.getByRole('button', { name: 'Kuyucaklı Yusuf seç' }).click();

		await expect(page.getByText('Bilgiler katalogdan geldi; kontrol edip kaydet.')).toBeVisible();
		await expect(page.getByLabel('Kitap adı')).toHaveValue('Kuyucaklı Yusuf');
		await expect(page.getByLabel('Yazarlar')).toHaveValue('Sabahattin Ali');
		await expect(page.getByLabel('Yayınevi')).toHaveValue('Yapı Kredi Yayınları');
		await expect(page.getByLabel('ISBN', { exact: true })).toHaveValue('9780804429573');
		await expect(page.getByLabel('Sayfa sayısı')).toHaveValue('224');
		await page.getByRole('button', { name: 'Kaydet' }).click();

		await expect(page).toHaveURL(/\/kitap\/[\w-]+$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Kuyucaklı Yusuf' })).toBeVisible();
		await expect(
			page.locator('img[src^="https://books.google.com/books/content?id=9780804429573"]').last()
		).toBeVisible();
		const id = page.url().split('/').pop()!;
		// Kayıt sunucuya arkada gider: belge gelene kadar beklenir.
		await expect
			.poll(async () => (await readBookAsAdmin(uid, id))?.coverUrlExternal, { timeout: 10_000 })
			.toBe('https://books.google.com/books/content?id=9780804429573&img=1');
		expect((await readBookAsAdmin(uid, id))?.status).toBe('unread');
	});

	test('?isbn= ile açılınca form dolu gelir', async ({ page }) => {
		test.setTimeout(60_000);
		const email = uniqueEmail('katalog-isbn');
		await createVerifiedUser(email, PW);
		await mockCatalog(page);
		await signInViaEmulator(page, email, PW);
		await page.goto('/ekle?isbn=9789750719387');
		await expect(page.getByLabel('Kitap adı')).toHaveValue('Huzur');
		await expect(page.getByLabel('Yazarlar')).toHaveValue('Ahmet Hamdi Tanpınar');
	});

	test('kitaplıktaki ISBN-10 kitap ISBN-13 ile bulununca uyarır', async ({ page }) => {
		test.setTimeout(60_000);
		const email = uniqueEmail('katalog-cift');
		const uid = await createVerifiedUser(email, PW);
		const [id] = await seedBooks(uid, [{ title: 'Kürk Mantolu Madonna', isbn: '0-306-40615-2' }]);
		await mockCatalog(page);
		await signInViaEmulator(page, email, PW);
		await expect(page.getByText(/Toplam\s*1\s*kitap/)).toBeVisible();
		await page.getByRole('link', { name: 'Ekle' }).first().click();
		await page.getByLabel('ISBN, başlık veya yazar').fill('978-0-306-40615-7');
		await page.getByRole('button', { name: 'Ara', exact: true }).click();
		// ISBN aramasında tek sonuç kendiliğinden seçilir.
		await expect(page.getByLabel('Kitap adı')).toHaveValue('Kürk Mantolu Madonna');
		const warn = page.getByRole('status').filter({ hasText: 'Bu kitap zaten kitaplığında' });
		await expect(warn).toBeVisible();
		await expect(warn.getByRole('link')).toHaveAttribute('href', `/kitap/${id}`);
	});

	test('katalog bulunamaz ya da ulaşılamazsa elle giriş açık kalır', async ({ page }) => {
		test.setTimeout(60_000);
		const email = uniqueEmail('katalog-yok');
		await createVerifiedUser(email, PW);
		await mockCatalog(page);
		await signInViaEmulator(page, email, PW);
		await page.getByRole('link', { name: 'Ekle' }).first().click();
		await page.getByLabel('ISBN, başlık veya yazar').fill('olmayan kitap adı');
		await page.getByRole('button', { name: 'Ara', exact: true }).click();
		await expect(page.getByText('Katalogda bulunamadı. Bilgileri elle yazabilirsin.')).toBeVisible();

		await page.unrouteAll({ behavior: 'ignoreErrors' });
		await mockCatalog(page, 'down');
		await page.getByLabel('ISBN, başlık veya yazar').fill('huzur');
		await page.getByRole('button', { name: 'Ara', exact: true }).click();
		await expect(page.getByText('Kataloğa ulaşılamadı. Bilgileri elle yazabilirsin.')).toBeVisible();
		await expect(page.getByLabel('Kitap adı')).toBeEditable();
	});

	test('çevrimdışıyken arama kapalı, mesaj görünür', async ({ page, context }) => {
		test.setTimeout(60_000);
		const email = uniqueEmail('katalog-cevrimdisi');
		await createVerifiedUser(email, PW);
		await signInViaEmulator(page, email, PW);
		await page.getByRole('link', { name: 'Ekle' }).first().click();
		await expect(page.getByLabel('ISBN, başlık veya yazar')).toBeVisible();
		await context.setOffline(true);
		await expect(page.getByText('Katalogda aramak için internet gerekiyor.')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Ara', exact: true })).toBeDisabled();
		await context.setOffline(false);
		await expect(page.getByRole('button', { name: 'Ara', exact: true })).toBeEnabled();
	});
});
