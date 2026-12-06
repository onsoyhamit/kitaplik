import { expect, test } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { seedBooks } from './books-helpers.ts';
import { mockCatalog } from './catalog-mock.ts';
import { cameraLaunch, writeFakeCamera } from './fake-camera.ts';

const PW = 'abc12345';
// Kürk Mantolu Madonna, Kuyucaklı Yusuf, Huzur, İnce Memed (kitaplıkta var) sırayla; video döngüde
// tekrar eder, aynı kitap ikinci kez eklenmemeli.
const VIDEO = writeFakeCamera(
	'seri',
	['9780306406157', null, '9780804429573', null, '9789750719387', null, '9789750807145', null],
	8
);
test.use({ launchOptions: cameraLaunch(VIDEO), permissions: ['camera'] });

test.describe('arka arkaya okutma', () => {
	requireEmulator();

	test('okunan kitaplar hemen eklenir; kitaplıktaki ve tekrar okunanlar eklenmez; geri alınabilir', async ({
		page
	}) => {
		test.setTimeout(120_000);
		const email = uniqueEmail('seri');
		const uid = await createVerifiedUser(email, PW);
		await seedBooks(uid, [{ title: 'İnce Memed', isbn: '9789750807145' }]);
		await mockCatalog(page);
		await signInViaEmulator(page, email, PW);
		await expect(page.getByText(/Toplam\s*1\s*kitap/)).toBeVisible();
		await page.getByRole('link', { name: 'Ekle' }).first().click();
		await page.getByRole('link', { name: 'Arka arkaya okut' }).click();
		await expect(page).toHaveURL(/\/ekle\/seri$/);

		const rows = page.getByRole('list', { name: 'Okutulanlar' }).getByRole('listitem');
		await expect(rows).toHaveCount(4, { timeout: 60_000 });
		await expect(rows.filter({ hasText: 'Eklendi' })).toHaveCount(3);
		await expect(rows.filter({ hasText: 'İnce Memed' })).toContainText('Zaten kitaplığında');
		await expect(page.getByText('Bu oturumda eklenen: 3')).toBeVisible();
		// Video bir tur daha döner: yeni satır gelmez.
		await page.waitForTimeout(12_000);
		await expect(rows).toHaveCount(4);

		await page.getByRole('button', { name: 'Huzur eklemesini geri al' }).click();
		await expect(rows.filter({ hasText: 'Huzur' })).toContainText('Geri alındı');
		await expect(page.getByText('Bu oturumda eklenen: 2')).toBeVisible();

		await page.getByRole('link', { name: 'Bitti' }).click();
		await expect(page.getByText(/Toplam\s*3\s*kitap/)).toBeVisible();
		await expect(page.getByRole('link', { name: /Kürk Mantolu Madonna/ })).toBeVisible();
		await expect(page.getByRole('link', { name: /Huzur/ })).toHaveCount(0);
	});

	test('ISBN elle yazılır; katalogda yoksa elle ekleme bağlantısı', async ({ page }) => {
		test.setTimeout(90_000);
		const email = uniqueEmail('seri-elle');
		await createVerifiedUser(email, PW);
		await mockCatalog(page, 'ok', []);
		await signInViaEmulator(page, email, PW);
		await page.goto('/ekle/seri');
		await page.getByLabel('ISBN', { exact: true }).fill('978-0-00-000000-2');
		await page.getByRole('button', { name: 'Ekle', exact: true }).click();
		const row = page
			.getByRole('list', { name: 'Okutulanlar' })
			.getByRole('listitem')
			.filter({ hasText: '9780000000002' });
		await expect(row).toContainText('Katalogda yok');
		await expect(row.getByRole('link', { name: 'Elle ekle' })).toHaveAttribute(
			'href',
			'/ekle?isbn=9780000000002'
		);
		await page.getByLabel('ISBN', { exact: true }).fill('12345');
		await page.getByRole('button', { name: 'Ekle', exact: true }).click();
		await expect(page.getByText('ISBN geçerli görünmüyor.')).toBeVisible();
	});
});
