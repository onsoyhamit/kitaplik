import { expect, test, type Page } from '@playwright/test';
import {
	createVerifiedUser,
	requireEmulator,
	signInViaEmulator,
	uniqueEmail,
	verifyEmail
} from './helpers.ts';
import { seedBooks } from './books-helpers.ts';

requireEmulator();
const PW = 'deneme-sifre-1';
const card = (page: Page) => page.getByRole('dialog', { name: /./ });
const next = (page: Page) => card(page).getByRole('button', { name: 'İleri' }).click();

test('yeni kayıtta tur bir kez açılır; deneme kitabı ve rafı hesaba yazılmaz', async ({ page }) => {
	test.setTimeout(120_000);
	const email = uniqueEmail('tur');
	await page.goto('/kayit');
	await page.getByLabel('Adın').fill('Ece');
	await page.getByLabel('E-posta').fill(email);
	await page.getByLabel('Şifre', { exact: true }).fill(PW);
	await page.getByLabel('Şifre tekrar').fill(PW);
	await page.getByRole('checkbox').check();
	await page.getByRole('button', { name: 'Kayıt ol' }).click();
	await expect(page).toHaveURL(/dogrula/);
	await verifyEmail(email);
	await page.getByRole('button', { name: 'Doğruladım' }).click();

	await expect(card(page).getByRole('heading', { name: 'Hoş geldin' })).toBeVisible({ timeout: 20_000 });
	await next(page);
	await card(page).getByRole('button', { name: 'Örnek kitabı ekle' }).click();
	await expect(page.getByText('Toplam 1 kitap')).toBeVisible();
	await next(page);
	await card(page).getByRole('button', { name: 'Okundu yap' }).click();
	await expect(page.getByRole('button', { name: '1 Okundu' })).toBeVisible();
	await next(page);
	await card(page).getByRole('button', { name: 'Rafı oluştur' }).click();
	await expect(page.getByRole('button', { name: 'Okunacaklar rafını aç' })).toBeVisible();
	for (let i = 0; i < 6; i++) {
		if (await card(page).getByRole('button', { name: 'Turu bitir' }).isVisible()) break;
		await next(page);
		await page.waitForTimeout(400);
	}
	await card(page).getByRole('button', { name: 'Turu bitir' }).click();
	await expect(page.getByRole('heading', { name: 'Kitaplığın henüz boş' })).toBeVisible();
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Kitaplığın henüz boş' })).toBeVisible();
	await page.waitForTimeout(1500);
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Okunacaklar rafını aç' })).toHaveCount(0);
});

test('eski kullanıcıya kendiliğinden açılmaz; Profil’den başlatılır, Atla ile kitapları geri gelir', async ({
	page
}) => {
	test.setTimeout(90_000);
	const email = uniqueEmail('tur-eski');
	const uid = await createVerifiedUser(email, PW);
	await seedBooks(uid, [{ title: 'Dune' }]);
	await signInViaEmulator(page, email, PW);
	await page.waitForTimeout(1500);
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await page.goto('/profil');
	await page.getByRole('button', { name: 'Tanıtım turunu başlat' }).click();
	await expect(card(page).getByRole('heading', { name: 'Hoş geldin' })).toBeVisible();
	await expect(page.getByText('Toplam 0 kitap')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(page.getByText('Toplam 1 kitap')).toBeVisible();
});
