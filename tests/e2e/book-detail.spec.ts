import { expect, test } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { seedBooks } from './books-helpers.ts';

const PW = 'abc12345';

test.describe('kitap detayı', () => {
	requireEmulator();

	test('durum, kaldığın sayfa, çöpe at ve geri al', async ({ page }) => {
		test.setTimeout(60_000);
		const email = uniqueEmail('detay');
		const uid = await createVerifiedUser(email, PW);
		await seedBooks(uid, [
			{ title: 'Kürk Mantolu Madonna', authors: ['Sabahattin Ali'], pageCount: 160 },
			{ title: 'Dune', authors: ['Frank Herbert'] }
		]);
		await signInViaEmulator(page, email, PW);
		await expect(page.getByText(/Toplam\s*2\s*kitap/)).toBeVisible();
		await page.getByRole('link', { name: /Kürk Mantolu Madonna/ }).click();
		await expect(page.getByRole('heading', { level: 1, name: 'Kürk Mantolu Madonna' })).toBeVisible();
		await expect(page.getByText('160 s.')).toBeVisible();

		const reading = page.getByRole('button', { name: 'Okuyorum', exact: true });
		await reading.click();
		await expect(reading).toHaveAttribute('aria-pressed', 'true');
		const today = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
		await expect(page.getByText(`Başladın: ${today}`)).toBeVisible();
		await page.reload();
		await expect(page.getByRole('button', { name: 'Okuyorum', exact: true })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await expect(page.getByText(`Başladın: ${today}`)).toBeVisible();

		const pageField = page.getByLabel('Kaldığın sayfa');
		await pageField.fill('170');
		await pageField.press('Enter');
		await expect(page.getByText('Kaldığın sayfa, sayfa sayısından büyük olamaz.')).toBeVisible();
		await pageField.fill('112');
		await pageField.press('Enter');
		await expect(page.getByText('Kaldığın sayfa, sayfa sayısından büyük olamaz.')).toBeHidden();
		await page.getByRole('link', { name: 'Geri' }).click();
		await expect(page.getByRole('link', { name: /Kürk Mantolu Madonna/ })).toContainText('Okuyorum · s. 112');

		await page.getByRole('link', { name: /Kürk Mantolu Madonna/ }).click();
		await page.getByRole('button', { name: 'Çöpe at' }).click();
		await expect(page).toHaveURL(/\/kutuphane$/);
		const toast = page.getByRole('status').filter({ hasText: 'Kitap çöpe atıldı' });
		await expect(toast).toBeVisible();
		await expect(page.getByRole('link', { name: /Kürk Mantolu Madonna/ })).toHaveCount(0);
		await expect(page.getByText(/Toplam\s*1\s*kitap/)).toBeVisible();
		await toast.getByRole('button', { name: 'Geri al' }).click();
		await expect(page.getByRole('link', { name: /Kürk Mantolu Madonna/ })).toBeVisible();
		await expect(page.getByText(/Toplam\s*2\s*kitap/)).toBeVisible();
	});

	test('olmayan kitap: "Bu kitap bulunamadı"', async ({ page }) => {
		const email = uniqueEmail('yok');
		await createVerifiedUser(email, PW);
		await signInViaEmulator(page, email, PW);
		await page.goto('/kitap/yok');
		await expect(page.getByRole('heading', { name: 'Bu kitap bulunamadı' })).toBeVisible();
		await page.getByRole('link', { name: 'Kitaplara dön' }).click();
		await expect(page).toHaveURL(/\/$/);
	});
});
