import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { listDocsAsAdmin, seedBooks } from './books-helpers.ts';

test.describe('yedek', () => {
	requireEmulator();

	test('yedek indirilir ve kitapları içerir', async ({ page }) => {
		const email = uniqueEmail('yedekindir');
		const uid = await createVerifiedUser(email, 'abc12345');
		await seedBooks(uid, [{ title: 'Saatleri Ayarlama Enstitüsü', authors: ['Tanpınar'] }]);
		await signInViaEmulator(page, email, 'abc12345');
		await expect(page.getByText('Saatleri Ayarlama Enstitüsü')).toBeVisible();
		await page.getByRole('link', { name: 'Profil' }).first().click();
		const [json] = await Promise.all([
			page.waitForEvent('download'),
			page.getByRole('button', { name: 'Yedeği indir (JSON)' }).click()
		]);
		expect(json.suggestedFilename()).toMatch(/^kitapligim-yedek-\d{4}-\d{2}-\d{2}\.json$/);
		const data = JSON.parse(await readFile(await json.path(), 'utf8'));
		expect(data.app).toBe('kitapligim');
		expect(data.books.map((b: { title: string }) => b.title)).toEqual(['Saatleri Ayarlama Enstitüsü']);

		const [csv] = await Promise.all([
			page.waitForEvent('download'),
			page.getByRole('button', { name: 'Kitap listesini indir (CSV)' }).click()
		]);
		const text = await readFile(await csv.path(), 'utf8');
		expect(text).toContain('Saatleri Ayarlama Enstitüsü');
	});

	test('yedekten geri yükleme onay sorar ve kayıtları yazar', async ({ page }) => {
		const email = uniqueEmail('yedekgeri');
		const uid = await createVerifiedUser(email, 'abc12345');
		await signInViaEmulator(page, email, 'abc12345');
		await page.getByRole('link', { name: 'Profil' }).first().click();
		const backup = {
			app: 'kitapligim',
			version: 1,
			books: [{ id: 'yk1', title: 'Huzur', authors: ['Tanpınar'], status: 'read' }],
			shelves: [],
			notes: [],
			loans: [],
			people: [{ id: 'yp1', name: 'Ayşe' }]
		};
		await page.getByLabel('Yedek dosyası').setInputFiles({
			name: 'yedek.json',
			mimeType: 'application/json',
			buffer: Buffer.from(JSON.stringify(backup))
		});
		const dialog = page.getByRole('dialog', { name: 'Yedek geri yüklensin mi?' });
		await expect(dialog).toContainText('2 kayıt');
		await dialog.getByRole('button', { name: 'Geri yükle' }).click();
		await expect(page.getByText('2 kayıt geri yüklendi.')).toBeVisible();
		await expect
			.poll(async () => (await listDocsAsAdmin(uid, 'books')).map((b) => b.title))
			.toEqual(['Huzur']);
		await page.getByRole('link', { name: 'Kitaplar' }).first().click();
		await expect(page.getByRole('link', { name: /Huzur/ })).toBeVisible();
	});

	test('yedek olmayan dosya açık bir mesajla reddedilir', async ({ page }) => {
		const email = uniqueEmail('yedekhata');
		await createVerifiedUser(email, 'abc12345');
		await signInViaEmulator(page, email, 'abc12345');
		await page.getByRole('link', { name: 'Profil' }).first().click();
		await page.getByLabel('Yedek dosyası').setInputFiles({
			name: 'x.json',
			mimeType: 'application/json',
			buffer: Buffer.from('{"merhaba":1}')
		});
		await expect(page.getByRole('alert')).toHaveText('Bu dosya bir Kitaplığım yedeği değil.');
	});

	test('CSV’den kitap eklenir, aynı ISBN atlanır', async ({ page }) => {
		const email = uniqueEmail('csvekle');
		const uid = await createVerifiedUser(email, 'abc12345');
		await seedBooks(uid, [{ title: 'Var Olan', isbn: '9789750719387' }]);
		await signInViaEmulator(page, email, 'abc12345');
		await expect(page.getByText('Var Olan')).toBeVisible();
		await page.getByRole('link', { name: 'Profil' }).first().click();
		const csv = 'Başlık;Yazarlar;ISBN\nTutunamayanlar;Oğuz Atay;\nAynı;Biri;978-975-07-1938-7\n';
		await page.getByLabel('CSV dosyası').setInputFiles({
			name: 'liste.csv',
			mimeType: 'text/csv',
			buffer: Buffer.from(csv)
		});
		await expect(page.getByText('1 kitap eklendi. 1 kitap zaten kitaplıkta', { exact: false })).toBeVisible();
		await expect
			.poll(async () => (await listDocsAsAdmin(uid, 'books')).map((b) => b.title).sort())
			.toEqual(['Tutunamayanlar', 'Var Olan']);
	});
});
