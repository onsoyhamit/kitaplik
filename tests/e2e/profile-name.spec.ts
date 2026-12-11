import { expect, test } from '@playwright/test';
import {
	createVerifiedUser,
	openProfile,
	requireEmulator,
	signInViaEmulator,
	uniqueEmail
} from './helpers.ts';

requireEmulator();
const PW = 'deneme-sifre-1';

test('ad değişir: kutuda kalır, vitrine yansır ve yeniden açınca durur', async ({ page }) => {
	test.setTimeout(60_000);
	const email = uniqueEmail('ad');
	await createVerifiedUser(email, PW, 'Eski Ad');
	await signInViaEmulator(page, email, PW);
	await openProfile(page, 'Hesabım ve güvenlik');
	const box = page.getByLabel('Adın');
	await expect(box).toHaveValue('Eski Ad');
	await box.fill('Zeynep');
	await page.getByRole('button', { name: 'Adı kaydet' }).click();
	// Emülatörün ilk yazması soğukken birkaç saniye sürebiliyor.
	await expect(page.getByText('Kaydedildi.')).toBeVisible({ timeout: 20_000 });
	await expect(box).toHaveValue('Zeynep');
	await page.getByRole('link', { name: 'Vitrin', exact: true }).first().click();
	await expect(page.getByRole('heading', { name: "Zeynep'in Kütüphanesi" })).toBeVisible();
	await page.reload();
	await expect(page.getByRole('heading', { name: "Zeynep'in Kütüphanesi" })).toBeVisible();
});
