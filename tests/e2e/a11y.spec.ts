import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { seedBooks, seedDocs } from './books-helpers.ts';

async function serious(page: Page): Promise<string[]> {
	// "Yeni kitap ekle" yazısı 2 sn sonra solarak kapanır; solarken ölçülürse karşıtlık yanlış düşük çıkar.
	await expect(page.locator('a.fab:not(.mini)')).toHaveCount(0);
	await page.waitForTimeout(700);
	const { violations } = await new AxeBuilder({ page }).analyze();
	return violations
		.filter((v) => v.impact === 'critical' || v.impact === 'serious')
		.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`);
}

test.describe('erişilebilirlik (giriş sonrası)', () => {
	requireEmulator();

	for (const theme of ['light', 'dark'] as const)
		test(`ana sayfalarda ciddi/kritik axe hatası yok (${theme})`, async ({ page }) => {
			test.setTimeout(240_000);
			const email = uniqueEmail(`axe-${theme}`);
			const uid = await createVerifiedUser(email, 'abc12345');
			const [book, other] = await seedBooks(uid, [
				{
					title: 'Huzur',
					authors: ['Ahmet Hamdi Tanpınar'],
					status: 'reading',
					currentPage: 40,
					pageCount: 400
				},
				{ title: 'Dune', status: 'read' }
			]);
			const now = new Date();
			await seedDocs(uid, 'notes', [
				{
					bookId: book,
					text: 'Işık',
					page: 12,
					photoPaths: [],
					photoUrls: [],
					createdAt: now,
					updatedAt: now
				}
			]);
			const [pid] = await seedDocs(uid, 'people', [{ name: 'Ahmet', createdAt: now, updatedAt: now }]);
			await seedDocs(uid, 'loans', [
				{
					bookId: other,
					personId: pid,
					lentAt: new Date(now.getTime() - 30 * 86_400_000),
					dueAt: new Date(now.getTime() - 2 * 86_400_000),
					returnedAt: null,
					note: '',
					createdAt: now,
					updatedAt: now
				}
			]);
			await page.addInitScript(
				(t) => localStorage.setItem('kitapligim.settings', JSON.stringify({ theme: t, fontScale: 1 })),
				theme
			);
			await signInViaEmulator(page, email, 'abc12345');

			const pages: [string, string][] = [
				['/', 'Toplam'],
				['/kutuphane', 'Huzur'],
				['/istatistik', 'İstatistik'],
				[`/kitap/${book}`, 'Huzur'],
				[`/kitap/${book}/duzenle`, 'Kitap adı'],
				[`/kitap/${book}/not`, 'Not ekle'],
				[`/kitap/${book}/odunc`, 'Kime'],
				['/ekle', 'Kitap adı'],
				['/notlar', 'Notlar'],
				['/odunc', 'Ödünç'],
				[`/odunc/kisi/${pid}`, 'Ahmet'],
				['/profil', 'Profil'],
				['/raflar', 'Raflar'],
				['/cop', 'Çöp']
			];
			const found: string[] = [];
			for (const [path, text] of pages) {
				await page.goto(path);
				await expect(page.locator('main').getByText(text).first()).toBeVisible();
				// Giriş animasyonları bitsin (yarı saydam metin kontrastı yanlış ölçülmesin).
				// Ana sayfadaki sayaçlar yukarı sayarken görünen rakam etiketten geride olur: durmasını bekle.
				if (path === '/')
					await expect(page.getByRole('button', { name: '2 Toplam' }).locator('b')).toHaveText('2');
				await page.waitForTimeout(900);
				for (const v of await serious(page)) found.push(`${path} → ${v}`);
			}
			// Profil'in açılır bölümleri açıkken de taranır.
			await page.goto('/profil');
			for (const summary of await page.locator('summary').all()) await summary.click();
			await page.waitForTimeout(900);
			for (const v of await serious(page)) found.push(`/profil (açık) → ${v}`);
			expect(found).toEqual([]);
		});
});
