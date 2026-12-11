import { expect, test } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { seedBooks } from './books-helpers.ts';

requireEmulator();
const PW = 'deneme-sifre-1';

test('raf düğmesi ortada başlar, raf oluşunca solda yüzer; yalnız vitrinde', async ({ page }, info) => {
	test.skip(info.project.name !== 'mobile', 'Yüzen düğmeler telefonda');
	test.setTimeout(90_000);
	const email = uniqueEmail('fab');
	const uid = await createVerifiedUser(email, PW);
	await seedBooks(uid, 3);
	await signInViaEmulator(page, email, PW); // kütüphane'm
	const add = page.getByRole('link', { name: 'Yeni kitap ekle' });
	const floating = page.getByRole('button', { name: 'Yeni raf ekle' });
	await expect(add.getByText('Yeni kitap ekle')).toBeVisible();
	await expect.poll(async () => (await add.boundingBox())!.width, { timeout: 8000 }).toBeLessThan(60);
	await expect(floating).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Raf oluştur' })).toHaveCount(0);

	await page.getByRole('link', { name: 'Vitrin', exact: true }).first().click();
	await expect.poll(async () => (await add.boundingBox())!.width).toBeGreaterThan(120);
	await expect(page.getByText('Günün sözü')).toBeVisible();
	await expect(floating).toHaveCount(0);
	await page.getByRole('button', { name: 'Raf oluştur' }).click();
	await page.getByLabel('Raf adı').fill('Klasikler');
	await page.getByRole('button', { name: 'Oluştur', exact: true }).click();
	await expect(floating).toBeVisible();
	await expect(page.getByRole('button', { name: 'Raf oluştur' })).toHaveCount(0);
	const left = (await floating.boundingBox())!;
	expect(left.x).toBeLessThan(40);
	for (const width of [360, 320]) {
		await page.setViewportSize({ width, height: 700 });
		await page.getByRole('link', { name: "Kütüphane'm", exact: true }).click();
		await page.getByRole('link', { name: 'Vitrin', exact: true }).first().click();
		await page.waitForTimeout(700);
		const [a, b] = [(await floating.boundingBox())!, (await add.boundingBox())!];
		expect(a.x + a.width).toBeLessThanOrEqual(b.x);
	}
	await floating.click();
	await expect(page.getByLabel('Raf adı')).toBeVisible();
});
