import { expect, test } from '@playwright/test';
import {
	createVerifiedUser,
	openProfile,
	requireEmulator,
	signInViaEmulator,
	uniqueEmail
} from './helpers.ts';
import { listDocsAsAdmin, seedBooks } from './books-helpers.ts';

const PW = 'abc12345';

test.describe('1.4.9 ekranları', () => {
	requireEmulator();

	test('başlık, sayaçlar, raf oluşturma ve istatistik', async ({ page }) => {
		const email = uniqueEmail('vitrin');
		const uid = await createVerifiedUser(email, PW, 'Sümeyye');
		await seedBooks(uid, [{ title: 'Dune', status: 'read' }, { title: 'Huzur' }]);
		await signInViaEmulator(page, email, PW);
		await page.getByRole('link', { name: 'Vitrin', exact: true }).first().click();

		const title = page.getByRole('heading', { level: 1, name: "Sümeyye'nin Kütüphanesi" });
		await expect(title).toBeVisible();
		await expect(title).toHaveText("Sümeyye'nin Kütüphanesi");
		await expect(page.getByRole('heading', { name: 'Kitaplığım' })).toHaveCount(0);
		// Başlık, kendi metin alanında ortalı (mobilde logo solda olduğu için alan sayfadan dar).
		const [box, txt] = await Promise.all([title.boundingBox(), title.locator('..').boundingBox()]);
		expect(Math.abs(box!.x + box!.width / 2 - (txt!.x + txt!.width / 2))).toBeLessThan(4);

		await page.getByRole('button', { name: 'Raf oluştur' }).click();
		const dialog = page.getByRole('dialog');
		await dialog.getByLabel('Raf adı').fill('Roman');
		await dialog.getByRole('button', { name: 'Oluştur' }).click();
		await expect
			.poll(async () => (await listDocsAsAdmin(uid, 'shelves')).map((s) => s.name))
			.toEqual(['Roman']);

		await page.getByRole('button', { name: '1 Okundu' }).click();
		await expect(page).toHaveURL(/\/kutuphane$/);
		await expect(page.getByRole('list', { name: 'Kitaplar' }).getByRole('listitem')).toHaveCount(1);

		await page.getByRole('link', { name: 'Vitrin', exact: true }).first().click();
		await page.getByRole('link', { name: 'İstatistiklerini gör' }).click();
		await expect(page).toHaveURL(/\/istatistik$/);
	});

	test('telefonda yana kaydırınca sekme değişir', async ({ page, isMobile }) => {
		test.skip(!isMobile, 'Kaydırma yalnız dokunmatik ekranda');
		const email = uniqueEmail('kaydir');
		await createVerifiedUser(email, PW);
		await signInViaEmulator(page, email, PW);
		const cdp = await page.context().newCDPSession(page);
		const swipe = async (from: number, to: number) => {
			const y = 420;
			const touch = (type: string, x?: number) =>
				cdp.send('Input.dispatchTouchEvent', {
					type: type as 'touchStart',
					touchPoints: x === undefined ? [] : [{ x, y }]
				});
			await touch('touchStart', from);
			for (let i = 1; i <= 5; i++) await touch('touchMove', from + ((to - from) * i) / 5);
			await touch('touchEnd');
		};
		await swipe(350, 60);
		await expect(page).toHaveURL(/\/profil$/);
		await swipe(60, 350);
		await expect(page).toHaveURL(/\/kutuphane$/);
	});

	test('ödünç alınan kitap ayrı listelenir', async ({ page }) => {
		const email = uniqueEmail('oduncal');
		const uid = await createVerifiedUser(email, PW);
		await seedBooks(uid, [{ title: 'Emanet' }]);
		await signInViaEmulator(page, email, PW);
		await page.getByRole('link', { name: /Emanet/ }).click();
		await page.getByRole('link', { name: 'Ödünç al' }).click();
		await page.getByLabel('Kimden').fill('Can');
		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect
			.poll(async () => (await listDocsAsAdmin(uid, 'loans')).map((l) => l.direction))
			.toEqual(['in']);
		await openProfile(page, 'Veriler');
		await page
			.getByRole('main')
			.getByRole('link', { name: /^Ödünç geçmişi/ })
			.click();
		await expect(page.getByRole('list', { name: 'Ödünç aldıkların' })).toContainText('Emanet');
	});

	test('profilden şifre değiştirilir ve yeni şifreyle girilir', async ({ page }) => {
		const email = uniqueEmail('sifre');
		await createVerifiedUser(email, PW);
		await signInViaEmulator(page, email, PW);
		await openProfile(page, 'Hesabım ve güvenlik');
		await page.getByLabel('Mevcut şifre', { exact: true }).fill(PW);
		await page.getByLabel('Yeni şifre', { exact: true }).fill('yeni12345');
		await page.getByRole('button', { name: 'Şifreyi değiştir' }).click();
		await expect(page.getByText('Şifren değiştirildi.')).toBeVisible();
		await page.getByRole('button', { name: 'Çıkış yap' }).click();
		await expect(page).toHaveURL(/\/giris$/);
		await signInViaEmulator(page, email, 'yeni12345');
	});

	test('toplu kapak/ISBN araması eksik alanları doldurur', async ({ page }) => {
		const email = uniqueEmail('toplu');
		const uid = await createVerifiedUser(email, PW);
		await seedBooks(uid, [{ title: 'Dune', authors: ['Frank Herbert'] }]);
		await page.route('https://www.googleapis.com/books/**', (route) =>
			route.fulfill({
				json: {
					items: [
						{
							volumeInfo: {
								title: 'Dune',
								authors: ['Frank Herbert'],
								industryIdentifiers: [{ type: 'ISBN_13', identifier: '9780441013593' }]
							}
						}
					]
				}
			})
		);
		await page.route('https://openlibrary.org/**', (route) => route.fulfill({ json: { docs: [] } }));
		await signInViaEmulator(page, email, PW);
		await openProfile(page, 'Veriler');
		await page.getByRole('button', { name: "Eksik ISBN'leri bul (1)" }).click();
		await expect(page.getByText(/1 ISBN bulundu\./)).toBeVisible();
		await expect.poll(async () => (await listDocsAsAdmin(uid, 'books'))[0]?.isbn).toBe('9780441013593');
	});
});
