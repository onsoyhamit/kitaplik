import { expect, test, type Page } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { readBookAsAdmin, storageMeta } from './books-helpers.ts';

const PW = 'abc12345';

/** Telefon fotoğrafı büyüklüğünde (3000×4000) gürültülü bir JPEG üretir. */
async function bigJpeg(page: Page): Promise<Buffer> {
	const b64 = await page.evaluate(async () => {
		const c = new OffscreenCanvas(3000, 4000);
		const g = c.getContext('2d')!;
		const grad = g.createLinearGradient(0, 0, 3000, 4000);
		grad.addColorStop(0, '#7a4b3a');
		grad.addColorStop(1, '#2f5d50');
		g.fillStyle = grad;
		g.fillRect(0, 0, 3000, 4000);
		for (let i = 0; i < 4000; i++) {
			g.fillStyle = `hsl(${i % 360} 60% 50%)`;
			g.fillRect((i * 7919) % 3000, (i * 104729) % 4000, 40, 40);
		}
		const blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
		const bytes = new Uint8Array(await blob.arrayBuffer());
		let s = '';
		for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
		return btoa(s);
	});
	return Buffer.from(b64, 'base64');
}

/** Tek renkli küçük JPEG. */
async function smallJpeg(page: Page, color: string): Promise<Buffer> {
	const b64 = await page.evaluate(async (c) => {
		const cv = new OffscreenCanvas(300, 400);
		const g = cv.getContext('2d')!;
		g.fillStyle = c;
		g.fillRect(0, 0, 300, 400);
		const bytes = new Uint8Array(await (await cv.convertToBlob({ type: 'image/jpeg' })).arrayBuffer());
		return btoa(String.fromCharCode(...bytes));
	}, color);
	return Buffer.from(b64, 'base64');
}

/** HEIC başlığı taşıyan ama tarayıcının çözemediği bayt dizisi. */
const HEIC = Buffer.concat([
	Buffer.from([0, 0, 0, 0x18]),
	Buffer.from('ftypheic', 'ascii'),
	Buffer.alloc(200, 7)
]);

test.describe('kapak fotoğrafı', () => {
	requireEmulator();

	test('büyük JPEG küçültülüp WebP olarak yüklenir, detayda görünür', async ({ page }) => {
		test.setTimeout(90_000);
		const email = uniqueEmail('kapak');
		const uid = await createVerifiedUser(email, PW);
		await signInViaEmulator(page, email, PW);
		await page.getByRole('link', { name: 'Ekle' }).first().click();
		await page.getByLabel('Kitap adı').fill('Kapaklı Kitap');
		const jpeg = await bigJpeg(page);
		expect(jpeg.length).toBeGreaterThan(1_000_000);
		await page
			.getByLabel('Kapak fotoğrafı')
			.setInputFiles({ name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer: jpeg });
		await expect(page.getByRole('img', { name: 'Seçilen kapak' })).toBeVisible();
		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect(page.getByRole('heading', { level: 1, name: 'Kapaklı Kitap' })).toBeVisible();
		const id = page.url().split('/').at(-1)!;
		await expect(page.locator('img.cv').last()).toBeVisible({ timeout: 30_000 });
		await expect(page.locator('img.cv').last()).toHaveJSProperty('complete', true);
		expect(
			await page
				.locator('img.cv')
				.last()
				.evaluate((i: HTMLImageElement) => i.naturalWidth)
		).toBeGreaterThan(0);

		const thumb = await storageMeta(`users/${uid}/covers/${id}/thumb.webp`);
		const full = await storageMeta(`users/${uid}/covers/${id}/full.webp`);
		expect(thumb?.contentType).toBe('image/webp');
		expect(full?.contentType).toBe('image/webp');
		expect(thumb!.size).toBeLessThanOrEqual(200 * 1024);
		expect(full!.size).toBeLessThanOrEqual(1536 * 1024);
	});

	test('kapak değiştirilince yeni görüntü gösterilir (eski adres önbellekte kalmaz)', async ({ page }) => {
		test.setTimeout(120_000);
		const email = uniqueEmail('kapak-degis');
		const uid = await createVerifiedUser(email, PW);
		await signInViaEmulator(page, email, PW);
		await page.getByRole('link', { name: 'Ekle' }).first().click();
		await page.getByLabel('Kitap adı').fill('İki Kapaklı');
		await page
			.getByLabel('Kapak fotoğrafı')
			.setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await smallJpeg(page, '#7a4b3a') });
		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect(page.locator('img.cv').last()).toBeVisible({ timeout: 30_000 });
		const id = page.url().split('/').at(-1)!;
		const first = await page.locator('img.cv').last().getAttribute('src');

		await page.getByRole('link', { name: 'Düzenle' }).click();
		await page
			.getByLabel('Kapak fotoğrafı')
			.setInputFiles({ name: 'b.jpg', mimeType: 'image/jpeg', buffer: await smallJpeg(page, '#2f5d50') });
		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect
			.poll(() => page.locator('img.cv').last().getAttribute('src'), { timeout: 30_000 })
			.not.toBe(first);
		// Ekrandaki görüntü yazma sunucuya varmadan değişebilir; belgeyi varana dek yokla.
		await expect
			.poll(async () => (await readBookAsAdmin(uid, id))?.coverFullUrl, { timeout: 30_000 })
			.not.toBe(first);
	});

	test('çözülemeyen biçimde mesaj; kitap yine kaydedilir', async ({ page }) => {
		const email = uniqueEmail('heic');
		await createVerifiedUser(email, PW);
		await signInViaEmulator(page, email, PW);
		await page.getByRole('link', { name: 'Ekle' }).first().click();
		await page.getByLabel('Kitap adı').fill('HEIC Kitap');
		await page
			.getByLabel('Kapak fotoğrafı')
			.setInputFiles({ name: 'IMG_0002.heic', mimeType: 'image/heic', buffer: HEIC });
		await expect(page.getByText('Bu fotoğraf biçimi desteklenmiyor. JPEG veya PNG dene.')).toBeVisible();
		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect(page.getByRole('heading', { level: 1, name: 'HEIC Kitap' })).toBeVisible();
	});

	test('çevrimdışıyken kapak alanı devre dışı', async ({ page, context }) => {
		const email = uniqueEmail('kapakoff');
		await createVerifiedUser(email, PW);
		await signInViaEmulator(page, email, PW);
		await page.getByRole('link', { name: 'Ekle' }).first().click();
		await expect(page.getByLabel('Kapak fotoğrafı')).toBeEnabled();
		await context.setOffline(true);
		await expect(page.getByLabel('Kapak fotoğrafı')).toBeDisabled();
		await expect(page.getByText('Kapak eklemek için internet gerekiyor.')).toBeVisible();
		await context.setOffline(false);
		await expect(page.getByLabel('Kapak fotoğrafı')).toBeEnabled();
	});
});
