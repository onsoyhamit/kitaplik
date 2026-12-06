import { expect, test } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { mockCatalog } from './catalog-mock.ts';
import { cameraLaunch, writeFakeCamera } from './fake-camera.ts';

const PW = 'abc12345';
// Kamerada önce market barkodu (kitap değil, yok sayılır), sonra Huzur'un ISBN'i.
const VIDEO = writeFakeCamera('tekli', ['8690000000005', '9789750719387']);

test.use({ launchOptions: cameraLaunch(VIDEO), permissions: ['camera'] });

test.describe('barkod okutma', () => {
	requireEmulator();

	test.beforeEach(async ({ page }) => {
		// Testin açtığı kamera akışlarını izler (kapatınca ışık sönüyor mu?).
		await page.addInitScript(() => {
			const w = window as unknown as { __streams: MediaStream[] };
			w.__streams = [];
			const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
			navigator.mediaDevices.getUserMedia = async (c) => {
				const s = await orig(c);
				w.__streams.push(s);
				return s;
			};
		});
	});

	test('barkod okutulunca katalogdan form dolar', async ({ page }) => {
		test.setTimeout(90_000);
		const email = uniqueEmail('barkod');
		await createVerifiedUser(email, PW);
		await mockCatalog(page);
		await signInViaEmulator(page, email, PW);
		await page.getByRole('link', { name: 'Ekle' }).first().click();
		await page.getByRole('button', { name: 'Barkod okut' }).click();
		await expect(page.getByLabel('Kitap adı')).toHaveValue('Huzur', { timeout: 30_000 });
		await expect(page.getByRole('dialog', { name: 'Barkod okut' })).toBeHidden();
		await expect(page.getByLabel('ISBN', { exact: true })).toHaveValue('9789750719387');
		// Tarayıcı kapanınca kamera da kapanır.
		await expect
			.poll(() =>
				page.evaluate(() =>
					(window as unknown as { __streams: MediaStream[] }).__streams
						.flatMap((s) => s.getTracks())
						.every((t) => t.readyState === 'ended')
				)
			)
			.toBe(true);
	});
});
