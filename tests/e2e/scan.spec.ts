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
		await expect(page.getByText('Barkodu çerçeveye tut')).toBeVisible();
		await expect(page.getByLabel('Kitap adı')).toHaveValue('Huzur', { timeout: 30_000 });
		await expect(page.getByText('Barkodu çerçeveye tut')).toBeHidden();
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

	test('Kapat düğmesi kamerayı kapatır', async ({ page }) => {
		test.setTimeout(60_000);
		const email = uniqueEmail('barkod-kapat');
		await createVerifiedUser(email, PW);
		await page.route('https://www.googleapis.com/**', (r) => r.abort());
		await signInViaEmulator(page, email, PW);
		await page.getByRole('link', { name: 'Ekle' }).first().click();
		await page.getByRole('button', { name: 'Barkod okut' }).click();
		await expect(page.getByText('Barkodu çerçeveye tut')).toBeVisible();
		await expect
			.poll(() => page.evaluate(() => (window as unknown as { __streams: MediaStream[] }).__streams.length))
			.toBeGreaterThan(0);
		await page.getByRole('button', { name: 'Kapat' }).click();
		await expect(page.getByText('Barkodu çerçeveye tut')).toBeHidden();
		const live = await page.evaluate(
			() =>
				(window as unknown as { __streams: MediaStream[] }).__streams
					.flatMap((s) => s.getTracks())
					.filter((t) => t.readyState === 'live').length
		);
		expect(live).toBe(0);
	});

	test('kamera izni yoksa anlaşılır mesaj, ISBN elle yazılabilir', async ({ page }) => {
		test.setTimeout(60_000);
		const email = uniqueEmail('barkod-izin');
		await createVerifiedUser(email, PW);
		await page.addInitScript(() => {
			navigator.mediaDevices.getUserMedia = () =>
				Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
		});
		await signInViaEmulator(page, email, PW);
		await page.getByRole('link', { name: 'Ekle' }).first().click();
		await page.getByRole('button', { name: 'Barkod okut' }).click();
		await expect(page.getByRole('alert')).toHaveText("Kameraya izin verilmedi. ISBN'i elle yazabilirsin.");
		await page.getByRole('button', { name: 'Kapat' }).click();
		await expect(page.getByLabel('ISBN, başlık veya yazar')).toBeFocused();
	});
});
