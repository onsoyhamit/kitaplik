import { expect, test } from '@playwright/test';
import {
	createVerifiedUser,
	requireEmulator,
	signInViaEmulator,
	uniqueEmail,
	openProfile
} from './helpers.ts';
import { readBookAsAdmin, seedBooks, storageMeta, uploadAsOwner } from './books-helpers.ts';

const PW = 'abc12345';
const DAY = 86_400_000;

test.describe('çöp kutusu', () => {
	requireEmulator();

	test('süresi dolan çöp açılışta kapağıyla birlikte kendiliğinden silinir', async ({ page }) => {
		const email = uniqueEmail('cop30');
		const uid = await createVerifiedUser(email, PW);
		const ids = await seedBooks(uid, [
			{ title: 'Eski Çöp', deletedAt: new Date(Date.now() - 31 * DAY) },
			{ title: 'Yeni Çöp', deletedAt: new Date(Date.now() - 2 * DAY) }
		]);
		const [old, recent] = ids;
		await uploadAsOwner(`users/${uid}/covers/${old}/thumb.webp`);
		// Kapak alanı dolu olsun ki kalıcı silme kapağı da silsin.
		await fetch(
			`http://127.0.0.1:8080/v1/projects/demo-kitapligim/databases/(default)/documents/users/${uid}/books/${old}?updateMask.fieldPaths=coverPath`,
			{
				method: 'PATCH',
				headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
				body: JSON.stringify({ fields: { coverPath: { stringValue: `users/${uid}/covers/${old}` } } })
			}
		);
		await signInViaEmulator(page, email, PW);
		await expect.poll(() => readBookAsAdmin(uid, old), { timeout: 20_000 }).toBeNull();
		await expect.poll(() => storageMeta(`users/${uid}/covers/${old}/thumb.webp`)).toBeNull();
		expect(await readBookAsAdmin(uid, recent)).not.toBeNull();
	});

	test('geri al, kalıcı sil ve çöpü boşalt', async ({ page }) => {
		test.setTimeout(60_000);
		const email = uniqueEmail('cop');
		const uid = await createVerifiedUser(email, PW);
		const now = new Date();
		const [, silinecek, , e1, e2] = await seedBooks(uid, [
			{ title: 'Dune' },
			{ title: 'Silinecek', deletedAt: now },
			{ title: 'Geri Gelecek', deletedAt: now },
			{ title: 'Boşaltılacak 1', deletedAt: now },
			{ title: 'Boşaltılacak 2', deletedAt: now }
		]);
		await signInViaEmulator(page, email, PW);
		await expect(page.getByText(/Toplam\s*1\s*kitap/)).toBeVisible();
		await page.getByRole('link', { name: 'Çöp kutusu (4)' }).click();
		await expect(page).toHaveURL(/\/cop$/);

		const row = (t: string) => page.getByRole('listitem').filter({ has: page.getByText(t, { exact: true }) });
		await expect(row('Geri Gelecek')).toContainText('30 gün sonra silinecek');
		await row('Geri Gelecek').getByRole('button', { name: 'Geri al' }).click();
		await expect(row('Geri Gelecek')).toHaveCount(0);

		await row('Silinecek').getByRole('button', { name: 'Kalıcı sil' }).click();
		const dialog = page.getByRole('dialog');
		await expect(dialog).toContainText('Bu işlem geri alınamaz.');
		await dialog.getByRole('button', { name: 'Kalıcı sil' }).click();
		await expect(row('Silinecek')).toHaveCount(0);
		await expect.poll(() => readBookAsAdmin(uid, silinecek)).toBeNull();

		await page.getByRole('button', { name: 'Çöpü boşalt' }).click();
		await page.getByRole('dialog').getByRole('button', { name: 'Çöpü boşalt' }).click();
		await expect(page.getByText('Çöp kutusu boş.')).toBeVisible();
		await expect.poll(() => readBookAsAdmin(uid, e1)).toBeNull();
		await expect.poll(() => readBookAsAdmin(uid, e2)).toBeNull();

		await page.getByRole('link', { name: "Kütüphane'm", exact: true }).first().click();
		await expect(page.getByRole('link', { name: /Geri Gelecek/ })).toBeVisible();
		await expect(page.getByText(/Toplam\s*2\s*kitap/)).toBeVisible();
	});

	test('profilde çöp kutusu bağlantısı sayıyla görünür', async ({ page }) => {
		const email = uniqueEmail('copprofil');
		const uid = await createVerifiedUser(email, PW);
		await seedBooks(uid, [{ title: 'Çöpte', deletedAt: new Date() }]);
		await signInViaEmulator(page, email, PW);
		await openProfile(page, 'Veriler');
		await page.getByRole('link', { name: 'Çöp kutusu · 1' }).click();
		await expect(page).toHaveURL(/\/cop$/);
	});
});
