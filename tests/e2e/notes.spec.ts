import { expect, test, type Page } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { listDocsAsAdmin, seedBooks, seedDocs, storageMeta } from './books-helpers.ts';

const PW = 'abc12345';

async function smallJpeg(page: Page): Promise<Buffer> {
	const b64 = await page.evaluate(async () => {
		const cv = new OffscreenCanvas(600, 800);
		const g = cv.getContext('2d')!;
		g.fillStyle = '#2f5d50';
		g.fillRect(0, 0, 600, 800);
		const bytes = new Uint8Array(await (await cv.convertToBlob({ type: 'image/jpeg' })).arrayBuffer());
		return btoa(String.fromCharCode(...bytes));
	});
	return Buffer.from(b64, 'base64');
}

test.describe('notlar', () => {
	requireEmulator();

	test('not eklenir, düzenlenir ve silinir', async ({ page }) => {
		test.setTimeout(90_000);
		const email = uniqueEmail('not');
		const uid = await createVerifiedUser(email, PW);
		const [id] = await seedBooks(uid, [{ title: 'Huzur', pageCount: 400 }]);
		await signInViaEmulator(page, email, PW);
		await page.goto(`/kitap/${id}`);
		const card = page.getByRole('region', { name: 'Notlar' });
		await expect(card.getByText('Henüz not yok.')).toBeVisible();
		await card.getByRole('link', { name: 'Not ekle' }).click();

		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect(page.getByText('Notu yaz ya da fotoğraf ekle.')).toBeVisible();
		await page.getByLabel('Not', { exact: true }).fill('Mümtaz ile Nuran Boğaz’da.');
		await page.getByLabel('Sayfa').fill('401');
		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect(page.getByText('Sayfa, kitabın sayfa sayısından büyük olamaz.')).toBeVisible();
		await page.getByLabel('Sayfa').fill('45');
		await page.getByRole('button', { name: 'Kaydet' }).click();

		await expect(page).toHaveURL(new RegExp(`/kitap/${id}$`));
		const list = card.getByRole('list', { name: 'Notlar' });
		await expect(list.getByRole('listitem')).toHaveCount(1);
		await expect(list).toContainText('s. 45');
		await expect(list).toContainText('Mümtaz ile Nuran');
		await expect.poll(async () => (await listDocsAsAdmin(uid, 'notes')).length, { timeout: 10_000 }).toBe(1);

		await list.getByRole('link', { name: /Mümtaz/ }).click();
		await expect(page.getByLabel('Not', { exact: true })).toHaveValue('Mümtaz ile Nuran Boğaz’da.');
		await page.getByLabel('Not', { exact: true }).fill('Mümtaz, Nuran ve İstanbul.');
		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect(list).toContainText('Mümtaz, Nuran ve İstanbul.');

		await list.getByRole('link', { name: /Mümtaz/ }).click();
		await page.getByRole('button', { name: 'Notu sil' }).click();
		await page.getByRole('dialog').getByRole('button', { name: 'Sil' }).click();
		await expect(page).toHaveURL(new RegExp(`/kitap/${id}$`));
		await expect(card.getByText('Henüz not yok.')).toBeVisible();
		await expect.poll(async () => (await listDocsAsAdmin(uid, 'notes')).length, { timeout: 10_000 }).toBe(0);
	});

	test('fotoğraflı not: küçültülüp Storage’a yüklenir, notta görünür', async ({ page }) => {
		test.setTimeout(90_000);
		const email = uniqueEmail('not-foto');
		const uid = await createVerifiedUser(email, PW);
		const [id] = await seedBooks(uid, [{ title: 'Dune' }]);
		await signInViaEmulator(page, email, PW);
		await page.goto(`/kitap/${id}/not`);
		await page
			.getByLabel('Fotoğraf ekle')
			.setInputFiles({ name: 'sayfa.jpg', mimeType: 'image/jpeg', buffer: await smallJpeg(page) });
		await expect(page.getByRole('img', { name: 'Eklenecek fotoğraf 1' })).toBeVisible();
		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect(page).toHaveURL(new RegExp(`/kitap/${id}$`));
		const list = page.getByRole('list', { name: 'Notlar' });
		await expect(list.locator('img')).toHaveCount(1, { timeout: 30_000 });
		// Ekrandaki fotoğraf yerel yazmadan gelir; sunucuya varmasını bekle.
		await expect
			.poll(async () => (await listDocsAsAdmin(uid, 'notes'))[0]?.photoPaths ?? null, { timeout: 30_000 })
			.toHaveProperty('values');
		const [note] = await listDocsAsAdmin(uid, 'notes');
		const paths = (note.photoPaths as { values: { stringValue: string }[] }).values.map((x) => x.stringValue);
		expect(paths).toHaveLength(1);
		expect(paths[0]).toMatch(new RegExp(`^users/${uid}/notes/${note.id}/[\\w-]+\\.webp$`));
		expect((await storageMeta(paths[0]))?.contentType).toBe('image/webp');
	});

	test('bütün notlarda Türkçe duyarsız arama; çöpteki kitabın notu çıkmaz', async ({ page }) => {
		test.setTimeout(60_000);
		const email = uniqueEmail('not-ara');
		const uid = await createVerifiedUser(email, PW);
		const [huzur, dune] = await seedBooks(uid, [
			{ title: 'Huzur', authors: ['Ahmet Hamdi Tanpınar'] },
			{ title: 'Dune', deletedAt: new Date() }
		]);
		const now = new Date();
		await seedDocs(uid, 'notes', [
			{
				bookId: huzur,
				text: 'Işık Boğaz’ın üstüne düşüyordu.',
				page: 12,
				photoPaths: [],
				photoUrls: [],
				createdAt: now,
				updatedAt: now
			},
			{
				bookId: huzur,
				text: 'Mümtaz’ın müzik sevgisi.',
				page: null,
				photoPaths: [],
				photoUrls: [],
				createdAt: now,
				updatedAt: now
			},
			{
				bookId: dune,
				text: 'Işık ve kum.',
				page: null,
				photoPaths: [],
				photoUrls: [],
				createdAt: now,
				updatedAt: now
			}
		]);
		await signInViaEmulator(page, email, PW);
		await page.getByRole('link', { name: 'Profil', exact: true }).first().click();
		await page.getByRole('main').getByRole('link', { name: 'Notlarım' }).click();
		const results = page.getByRole('list', { name: 'Not sonuçları' });
		await expect(results.getByRole('listitem')).toHaveCount(2);
		await page.getByLabel('Notlarda ara').fill('ISIK');
		await expect(results.getByRole('listitem')).toHaveCount(1);
		await expect(results).toContainText('Huzur');
		await expect(results).toContainText('s. 12');
		await page.getByLabel('Notlarda ara').fill('tanpinar muzik');
		await expect(results.getByRole('listitem')).toHaveCount(1);
		await expect(results).toContainText('Mümtaz’ın müzik sevgisi.');
		await page.getByLabel('Notlarda ara').fill('kum');
		await expect(page.getByText('Aramana uyan not yok.')).toBeVisible();
		await page.getByLabel('Notlarda ara').fill('');
		await results.getByRole('link').first().click();
		await expect(page).toHaveURL(new RegExp(`/kitap/${huzur}$`));
	});

	test('çevrimdışı not hemen görünür, bağlantı gelince gider; fotoğraf alanı kapalı', async ({
		page,
		context
	}) => {
		test.setTimeout(90_000);
		const email = uniqueEmail('not-cevrimdisi');
		const uid = await createVerifiedUser(email, PW);
		const [id] = await seedBooks(uid, [{ title: 'Dune' }]);
		await signInViaEmulator(page, email, PW);
		await page.goto(`/kitap/${id}/not`);
		await expect(page.getByLabel('Not', { exact: true })).toBeVisible();
		await context.setOffline(true);
		await expect(page.getByText('Fotoğraf eklemek için internet gerekiyor.')).toBeVisible();
		await page.getByLabel('Not', { exact: true }).fill('Çevrimdışı not');
		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect(page.getByRole('list', { name: 'Notlar' })).toContainText('Çevrimdışı not');
		expect(await listDocsAsAdmin(uid, 'notes')).toHaveLength(0);
		await context.setOffline(false);
		await expect.poll(async () => (await listDocsAsAdmin(uid, 'notes')).length, { timeout: 20_000 }).toBe(1);
	});
	test('seçilen fotoğraf varken bağlantı koparsa kaydetme durur ve söylenir', async ({ page, context }) => {
		test.setTimeout(60_000);
		const email = uniqueEmail('not-kopuk');
		const uid = await createVerifiedUser(email, PW);
		const [id] = await seedBooks(uid, [{ title: 'Dune' }]);
		await signInViaEmulator(page, email, PW);
		await page.goto(`/kitap/${id}/not`);
		await page
			.getByLabel('Fotoğraf ekle')
			.setInputFiles({ name: 'sayfa.jpg', mimeType: 'image/jpeg', buffer: await smallJpeg(page) });
		await expect(page.getByRole('img', { name: 'Eklenecek fotoğraf 1' })).toBeVisible();
		await context.setOffline(true);
		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect(page.getByRole('alert')).toContainText('fotoğraflar yüklenemez');
		await expect(page).toHaveURL(new RegExp(`/kitap/${id}/not$`));
		await context.setOffline(false);
		expect(await listDocsAsAdmin(uid, 'notes')).toHaveLength(0);
	});
});
