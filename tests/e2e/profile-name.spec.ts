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

test('yeniden açınca başlık eski kayıt adını hiç göstermez', async ({ page }) => {
	test.setTimeout(60_000);
	// İlk çizimden itibaren başlığın aldığı her değer kaydedilir.
	await page.addInitScript(() => {
		const seen: string[] = [];
		(window as unknown as { titles: string[] }).titles = seen;
		new MutationObserver(() => {
			const label = document.querySelector('h1[aria-label]')?.getAttribute('aria-label');
			if (label && seen.at(-1) !== label) seen.push(label);
		}).observe(document, { subtree: true, childList: true, attributes: true });
	});
	const titles = () => page.evaluate(() => (window as unknown as { titles: string[] }).titles);
	const email = uniqueEmail('ad2');
	await createVerifiedUser(email, PW, 'Sümeyye');
	await signInViaEmulator(page, email, PW);
	await openProfile(page, 'Hesabım ve güvenlik');
	await page.getByLabel('Adın').fill('Hamit Can');
	await page.getByRole('button', { name: 'Adı kaydet' }).click();
	await expect(page.getByText('Kaydedildi.')).toBeVisible({ timeout: 20_000 });
	for (const link of ['Vitrin', "Kütüphane'm"]) {
		await page.getByRole('link', { name: link, exact: true }).first().click();
		await expect(page.getByRole('heading', { name: "Hamit Can'ın Kütüphanesi" })).toBeVisible();
		await page.reload();
		await expect(page.getByRole('heading', { name: "Hamit Can'ın Kütüphanesi" })).toBeVisible();
		expect(await titles()).toEqual(["Hamit Can'ın Kütüphanesi"]);
	}
});
