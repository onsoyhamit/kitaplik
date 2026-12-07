import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {
	createVerifiedUser,
	requireEmulator,
	signInViaEmulator,
	uniqueEmail,
	verifyEmail
} from './helpers.ts';

test.describe('emülatörsüz', () => {
	test('giriş yapmadan / açılınca /giris', async ({ page }) => {
		await page.goto('/');
		// Koşunun ilk sayfası: soğuk önbellek ve emülatör ısınması birkaç saniye sürebilir.
		await expect(page).toHaveURL(/\/giris$/, { timeout: 15_000 });
		await expect(page.getByRole('button', { name: 'Google ile devam et' })).toBeVisible();
	});

	test('kayıtta şifre kuralı alanın altında görünür', async ({ page }) => {
		await page.goto('/kayit');
		await page.getByLabel('Adın').fill('Ali');
		await page.getByLabel('E-posta').fill('ali@test.dev');
		await page.getByLabel('Şifre', { exact: true }).fill('abcdefgh');
		await page.getByRole('button', { name: 'Kayıt ol' }).click();
		await expect(page.getByText('Şifre en az bir rakam içermeli.')).toBeVisible();
	});

	test('kayıt, şifre tekrarı ve onay olmadan yapılmaz', async ({ page }) => {
		await page.goto('/kayit');
		await page.getByLabel('Adın').fill('Ali');
		await page.getByLabel('E-posta').fill('ali@test.dev');
		await page.getByLabel('Şifre', { exact: true }).fill('abc12345');
		await page.getByLabel('Şifre tekrar', { exact: true }).fill('abc12346');
		await page.getByRole('button', { name: 'Kayıt ol' }).click();
		await expect(page.getByText('Şifreler aynı değil.')).toBeVisible();
		await expect(page.getByRole('alert')).toContainText('kabul et');
		await page.getByText('Gizlilik politikası, kullanım şartları ve izinler').click();
		await expect(page.getByRole('heading', { name: 'Gizlilik Politikası' })).toBeVisible();
		await expect(page).toHaveURL(/\/kayit$/);
	});

	test('şifre göster/gizle', async ({ page }) => {
		await page.goto('/giris');
		const pw = page.getByLabel('Şifre', { exact: true });
		await expect(pw).toHaveAttribute('type', 'password');
		await page.getByRole('button', { name: 'Şifreyi göster' }).click();
		await expect(pw).toHaveAttribute('type', 'text');
	});

	for (const path of ['/giris', '/kayit', '/sifre-sifirla']) {
		test(`${path} sayfasında ciddi erişilebilirlik hatası yok`, async ({ page }) => {
			await page.goto(path);
			await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
			const { violations } = await new AxeBuilder({ page }).analyze();
			const serious = violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
			expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
		});
	}
});

test.describe('emülatörle', () => {
	requireEmulator();

	test('kayıt → doğrulama → Kitaplar', async ({ page }) => {
		const email = uniqueEmail('kayit');
		await page.goto('/kayit');
		await page.getByLabel('Adın').fill('Ayşe');
		await page.getByLabel('E-posta').fill(email);
		await page.getByLabel('Şifre', { exact: true }).fill('abc12345');
		await page.getByLabel('Şifre tekrar', { exact: true }).fill('abc12345');
		await page.getByRole('checkbox', { name: /kabul ediyorum/ }).check();
		await page.getByRole('button', { name: 'Kayıt ol' }).click();
		await expect(page).toHaveURL(/\/dogrula$/);
		await verifyEmail(email);
		await page.evaluate(() => window.dispatchEvent(new Event('focus')));
		await expect(page).toHaveURL(/\/$/);
		await expect(page.getByText("Ayşe'nin Kütüphanesi")).toBeVisible();
	});

	test('yanlış şifre mesajı', async ({ page }) => {
		const email = uniqueEmail('yanlis');
		await createVerifiedUser(email, 'abc12345');
		await page.goto('/giris');
		await page.getByLabel('E-posta').fill(email);
		await page.getByLabel('Şifre', { exact: true }).fill('yanlis999');
		await page.getByRole('button', { name: 'Giriş yap' }).click();
		await expect(page.getByRole('alert')).toHaveText(/^E-posta veya şifre hatalı./);
	});

	test('tarayıcı Google penceresini engellerse aynı sekmede Google sayfasına gidilir', async ({ page }) => {
		// Safari ve mobil tarayıcılar pencereyi engelleyebilir: hata yerine yönlendirmeyle devam edilmeli.
		await page.addInitScript(() => {
			window.open = () => null;
		});
		await page.goto('/giris');
		await page.getByRole('button', { name: 'Google ile devam et' }).click();
		await expect(page).toHaveURL(/\/auth\/handler/, { timeout: 15_000 });
	});

	test('Google ile giriş (emülatör hesabı)', async ({ page }) => {
		await page.goto('/giris');
		const popupPromise = page.waitForEvent('popup');
		await page.getByRole('button', { name: 'Google ile devam et' }).click();
		const popup = await popupPromise;
		// Emülatörün Google penceresi dar ekranda formu gizliyor; pencere bizim arayüzümüz değil.
		await popup.waitForLoadState('domcontentloaded');
		await popup.setViewportSize({ width: 1024, height: 800 });
		await popup.reload();
		await popup.getByText('Add new account').click();
		await popup.getByText('Auto-generate user information').click();
		await popup.getByText('Sign in with Google.com').click();
		await expect(page).toHaveURL(/\/$/);
	});

	test('masaüstünde yan menü, mobilde alt sekmeler', async ({ page, isMobile }) => {
		const email = uniqueEmail('kabuk');
		await createVerifiedUser(email, 'abc12345');
		await signInViaEmulator(page, email, 'abc12345');
		const side = page.getByRole('navigation', { name: 'Ana menü' });
		const tabs = page.getByRole('navigation', { name: 'Sekmeler' });
		if (isMobile) {
			await expect(tabs).toBeVisible();
			await expect(side).toBeHidden();
		} else {
			await expect(side).toBeVisible();
			await expect(tabs).toBeHidden();
		}
	});
});
