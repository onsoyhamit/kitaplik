import { expect, test } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { listDocsAsAdmin, seedBooks, seedDocs } from './books-helpers.ts';

const PW = 'abc12345';
const DAY = 86_400_000;

test.describe('ödünç', () => {
	requireEmulator();

	test('ödünç ver → detayda ve listede ödünçte; geri geldi → geçmişe düşer', async ({ page }) => {
		test.setTimeout(90_000);
		const email = uniqueEmail('odunc');
		const uid = await createVerifiedUser(email, PW);
		const [id] = await seedBooks(uid, [{ title: 'Huzur' }, { title: 'Dune' }]);
		await signInViaEmulator(page, email, PW);
		await page.goto(`/kitap/${id}`);
		const card = page.getByRole('region', { name: 'Ödünç' });
		await card.getByRole('link', { name: 'Ödünç ver' }).click();

		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect(page.getByText('Kime verdiğini yaz.')).toBeVisible();
		await page.getByLabel('Kime').fill('Ahmet');
		await page.getByLabel('İade tarihi (isteğe bağlı)').fill('2099-01-15');
		await page.getByRole('button', { name: 'Kaydet' }).click();

		await expect(page).toHaveURL(new RegExp(`/kitap/${id}$`));
		await expect(card).toContainText('Ödünçte: Ahmet');
		await expect(card).toContainText('İade: 15 Ocak 2099');
		await expect(card.getByText('Gecikti')).toHaveCount(0);

		await page.getByRole('link', { name: 'Geri' }).click();
		await page.getByRole('button', { name: /^Ödünçte/ }).click();
		const books = page.getByRole('list', { name: 'Kitaplar' }).getByRole('listitem');
		await expect(books).toHaveCount(1);
		await expect(books.first()).toContainText('Ödünçte · Ahmet');

		await books.first().getByRole('link').click();
		await card.getByRole('button', { name: 'Geri geldi' }).click();
		await expect(card.getByRole('link', { name: 'Ödünç ver' })).toBeVisible();
		await expect(card.getByRole('list', { name: 'Ödünç geçmişi' })).toContainText('Ahmet');
		await expect
			.poll(async () => (await listDocsAsAdmin(uid, 'loans'))[0]?.returnedAt ?? null, { timeout: 10_000 })
			.not.toBeNull();
	});

	test('önceki kişi önerilir; farklı yazımla yeni kişi açılmaz; ödünçteki kitap yeniden verilemez', async ({
		page
	}) => {
		test.setTimeout(90_000);
		const email = uniqueEmail('odunc-kisi');
		const uid = await createVerifiedUser(email, PW);
		const [a, b] = await seedBooks(uid, [{ title: 'Huzur' }, { title: 'Dune' }]);
		const now = new Date();
		const [pid] = await seedDocs(uid, 'people', [{ name: 'Ahmet', createdAt: now, updatedAt: now }]);
		await seedDocs(uid, 'loans', [
			{
				bookId: a,
				personId: pid,
				lentAt: new Date(Date.now() - 3 * DAY),
				dueAt: null,
				returnedAt: null,
				note: '',
				createdAt: now,
				updatedAt: now
			}
		]);
		await signInViaEmulator(page, email, PW);

		await page.goto(`/kitap/${a}/odunc`);
		await expect(page.getByText('Bu kitap şu an ödünçte: Ahmet')).toBeVisible();
		await expect(page.getByLabel('Kime')).toHaveCount(0);

		await page.goto(`/kitap/${b}/odunc`);
		await page.getByLabel('Kime').fill('ah');
		await page.getByRole('button', { name: 'Ahmet', exact: true }).click();
		await expect(page.getByLabel('Kime')).toHaveValue('Ahmet');
		await page.getByLabel('Kime').fill('  AHMET ');
		await page.getByRole('button', { name: 'Kaydet' }).click();
		await expect(page).toHaveURL(new RegExp(`/kitap/${b}$`));
		await expect.poll(async () => (await listDocsAsAdmin(uid, 'loans')).length, { timeout: 10_000 }).toBe(2);
		expect(await listDocsAsAdmin(uid, 'people')).toHaveLength(1);
	});

	test('ödünç sayfası: gecikenler rozetle önce; kişi sayfasında geçmiş', async ({ page }) => {
		test.setTimeout(90_000);
		const email = uniqueEmail('odunc-liste');
		const uid = await createVerifiedUser(email, PW);
		const [a, b, c] = await seedBooks(uid, [{ title: 'Huzur' }, { title: 'Dune' }, { title: 'Yaban' }]);
		const now = new Date();
		const [ahmet, ayse] = await seedDocs(uid, 'people', [
			{ name: 'Ahmet', createdAt: now, updatedAt: now },
			{ name: 'Ayşe', createdAt: now, updatedAt: now }
		]);
		const base = { note: '', createdAt: now, updatedAt: now };
		await seedDocs(uid, 'loans', [
			{
				...base,
				bookId: a,
				personId: ahmet,
				lentAt: new Date(Date.now() - 2 * DAY),
				dueAt: null,
				returnedAt: null
			},
			{
				...base,
				bookId: b,
				personId: ayse,
				lentAt: new Date(Date.now() - 40 * DAY),
				dueAt: new Date(Date.now() - DAY),
				returnedAt: null
			},
			{
				...base,
				bookId: c,
				personId: ahmet,
				lentAt: new Date(Date.now() - 90 * DAY),
				dueAt: null,
				returnedAt: new Date(Date.now() - 60 * DAY)
			}
		]);
		await signInViaEmulator(page, email, PW);
		// exact: kitap satırının adı da "Ödünçte" içerir.
		await page.getByRole('link', { name: 'Profil', exact: true }).first().click();
		await page
			.getByRole('main')
			.getByRole('link', { name: /^Ödünç geçmişi/ })
			.click();

		const active = page.getByRole('list', { name: 'Ödünçteki kitaplar' }).getByRole('listitem');
		await expect(active).toHaveCount(2);
		await expect(active.first()).toContainText('Dune');
		await expect(active.first()).toContainText('Gecikti');
		await expect(active.nth(1)).toContainText('Huzur');
		await expect(page.getByRole('list', { name: 'Geçmiş' })).toContainText('Yaban');

		await page.getByRole('list', { name: 'Kişiler' }).getByRole('link', { name: /Ahmet/ }).click();
		await expect(page.getByRole('heading', { level: 1, name: 'Ahmet' })).toBeVisible();
		await expect(page.getByRole('list', { name: 'Şu an elinde' })).toContainText('Huzur');
		await expect(page.getByRole('list', { name: 'Geçmiş' })).toContainText('Yaban');

		await page.goBack();
		await active.first().getByRole('button', { name: 'Geri geldi' }).click();
		await expect(active).toHaveCount(1);
		await expect(page.getByRole('list', { name: 'Geçmiş' })).toContainText('Dune');
	});
});
