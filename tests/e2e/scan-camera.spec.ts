import { expect, test } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { cameraLaunch, writeFakeCamera } from './fake-camera.ts';

const PW = 'abc12345';
// Kamerada yalnız market barkodu var: kitap sayılmaz, tarayıcı açık kalır.
const VIDEO = writeFakeCamera('kitapsiz', ['8690000000005']);

test.use({ launchOptions: cameraLaunch(VIDEO), permissions: ['camera'] });

test.describe('barkod okutucu kamera', () => {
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

	test('Kapat düğmesi kamerayı kapatır', async ({ page }) => {
		test.setTimeout(60_000);
		const email = uniqueEmail('barkod-kapat');
		await createVerifiedUser(email, PW);
		await signInViaEmulator(page, email, PW);
		await page.getByRole('link', { name: 'Ekle' }).first().click();
		await page.getByRole('button', { name: 'Barkod okut' }).click();
		await expect(page.getByText('Barkodu çerçeveye tut')).toBeVisible({ timeout: 20_000 });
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

	test('tam ekran okutucu modaldır: odak Kapat düğmesinde, Tab sayfaya kaçmaz, Escape kapatır', async ({
		page
	}) => {
		test.setTimeout(60_000);
		const email = uniqueEmail('barkod-modal');
		await createVerifiedUser(email, PW);
		await signInViaEmulator(page, email, PW);
		await page.getByRole('link', { name: 'Ekle' }).first().click();
		await page.getByRole('button', { name: 'Barkod okut' }).click();
		const dialog = page.getByRole('dialog', { name: 'Barkod okut' });
		await expect(dialog).toHaveAttribute('aria-modal', 'true');
		await expect(dialog.getByRole('button', { name: 'Kapat' })).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(dialog.getByRole('button', { name: 'Kapat' })).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(dialog).toBeHidden();
		await expect(page.getByLabel('ISBN, başlık veya yazar')).toBeFocused();
	});
});
