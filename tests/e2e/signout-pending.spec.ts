import { expect, test } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { readBookAsAdmin } from './books-helpers.ts';

const PW = 'abc12345';

test.describe('gönderilmemiş değişiklikle çıkış', () => {
	requireEmulator();

	test('çevrimdışı eklenen kitap varken çıkış önce uyarır; vazgeçilirse kitap kaybolmaz', async ({
		page,
		context
	}) => {
		test.setTimeout(90_000);
		const email = uniqueEmail('bekleyen');
		const uid = await createVerifiedUser(email, PW);
		await signInViaEmulator(page, email, PW);
		await page.getByRole('link', { name: 'Ekle' }).first().click();
		await expect(page.getByLabel('Kitap adı')).toBeVisible();
		await page.getByRole('link', { name: 'Profil' }).first().hover(); // profil kodu önceden insin
		await context.setOffline(true);
		await page.getByLabel('Kitap adı').fill('Gönderilmemiş Kitap');
		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect(page.getByRole('heading', { level: 1, name: 'Gönderilmemiş Kitap' })).toBeVisible();
		const id = page.url().split('/').at(-1)!;

		await page.getByRole('link', { name: 'Profil' }).first().click();
		await page.getByRole('button', { name: 'Çıkış yap' }).click();
		const dlg = page.getByRole('dialog');
		await expect(dlg.getByText('Henüz gönderilmemiş değişiklikler var')).toBeVisible();
		await dlg.getByRole('button', { name: 'Vazgeç' }).click();
		await expect(page).toHaveURL(/\/profil$/);

		await context.setOffline(false);
		await expect
			.poll(async () => (await readBookAsAdmin(uid, id))?.title, { timeout: 20_000 })
			.toBe('Gönderilmemiş Kitap');
		await page.getByRole('button', { name: 'Çıkış yap' }).click();
		await expect(page).toHaveURL(/\/giris$/);
	});
});
