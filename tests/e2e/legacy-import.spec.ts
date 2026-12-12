import { expect, test } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { listDocsAsAdmin, rawDocAsAdmin, seedDocs } from './books-helpers.ts';

requireEmulator();
const PW = 'deneme-sifre-1';

test.describe('1.x kitaplığı', () => {
	test('girişte kendiliğinden görünür; eski belgeler aynen kalır; ikinci açılışta yinelenmez', async ({
		page
	}) => {
		test.setTimeout(90_000);
		const email = uniqueEmail('eski');
		const uid = await createVerifiedUser(email, PW);
		await page.goto('/giris');
		const jpeg = await page.evaluate(() => {
			const c = document.createElement('canvas');
			c.width = 40;
			c.height = 60;
			c.getContext('2d')!.fillRect(0, 0, 40, 60);
			return c.toDataURL('image/jpeg');
		});
		const day = Date.UTC(2025, 4, 1);
		const old = {
			a: 'Frank Herbert',
			y: '',
			isbn: '',
			u: '',
			c: '',
			r: false,
			k: false,
			l: null,
			ad: day,
			x: 0
		};
		await seedDocs(uid, 'library', [
			{
				id: 'main',
				books: [
					{ ...old, id: 'c1', t: 'Eski Dune', n: 'Çöl notu', r: true },
					{ ...old, id: 'c2', t: 'Eski Emanet', n: '', l: { type: 'ver', to: 'Ayşe', d: day } }
				],
				set: { sh: [{ id: 's1', name: 'Eski Raf' }], sa: { c1: 's1' }, lh: [], un: 'Eski Okur' }
			}
		]);
		await seedDocs(uid, 'covers', [{ id: 'c1', d: jpeg }]);
		await seedDocs(uid, 'notePhotos', [{ id: 'f1', b: 'c1', d: jpeg, t: day }]);
		const paths = ['library/main', 'covers/c1', 'notePhotos/f1'].map((p) => `users/${uid}/${p}`);
		const before = await Promise.all(paths.map(rawDocAsAdmin));

		await signInViaEmulator(page, email, PW);
		const books = page.getByRole('list', { name: 'Kitaplar' });
		await expect(books).toContainText('Eski Dune', { timeout: 20_000 });
		await expect(books).toContainText('Eski Emanet');
		await expect
			.poll(async () => (await listDocsAsAdmin(uid, 'meta'))[0]?.media, { timeout: 30_000 })
			.toBeTruthy();

		const saved = await listDocsAsAdmin(uid, 'books');
		const dune = saved.find((b) => b.id === 'c1')!;
		expect(dune.status).toBe('read');
		expect(String(dune.coverThumbUrl)).toContain('c1');
		expect(await listDocsAsAdmin(uid, 'shelves')).toHaveLength(1);
		expect(await listDocsAsAdmin(uid, 'loans')).toHaveLength(1);
		const notes = await listDocsAsAdmin(uid, 'notes');
		expect(notes.map((n) => n.id).sort()).toEqual(['v1n-c1-0', 'v1p-c1-0']);
		expect(JSON.stringify(notes.find((n) => n.id === 'v1p-c1-0')!.photoUrls)).toContain('http');
		expect(await Promise.all(paths.map(rawDocAsAdmin))).toEqual(before);

		await page.getByRole('link', { name: 'Vitrin', exact: true }).first().click();
		await expect(page.getByRole('heading', { name: "Eski Okur'un Kütüphanesi" })).toBeVisible();

		await page.reload();
		await page.waitForTimeout(2000);
		expect(await listDocsAsAdmin(uid, 'books')).toHaveLength(2);
		expect(await listDocsAsAdmin(uid, 'notes')).toHaveLength(2);
	});
});
