import { expect, test, type Page } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { seedBooks } from './books-helpers.ts';

requireEmulator();
const PW = 'deneme-sifre-1';

const tab = (page: Page, name: string) =>
	page.getByRole('link', { name, exact: true }).filter({ visible: true }).first().click();
const at = (page: Page, path: string) =>
	expect.poll(() => new URL(page.url()).pathname, { timeout: 10_000 }).toBe(path);

test('sekmelerde dolaştıktan sonra geri tuşu: vitrine, sonra çıkışa', async ({ page }) => {
	test.setTimeout(90_000);
	const email = uniqueEmail('geri');
	const uid = await createVerifiedUser(email, PW);
	const [dune] = await seedBooks(uid, [{ title: 'Dune' }]);
	await signInViaEmulator(page, email, PW); // vitrin → kütüphane
	const book = () => page.getByRole('list', { name: 'Kitaplar' }).getByRole('link').first().click();

	for (let i = 0; i < 2; i++) {
		await tab(page, 'Profil');
		await at(page, '/profil');
		await tab(page, 'Vitrin');
		await at(page, '/');
		await tab(page, "Kütüphane'm");
		await at(page, '/kutuphane');
	}
	// Kitaba gir, ekrandaki "Geri" okuyla çık.
	await book();
	await at(page, `/kitap/${dune}`);
	await page.getByRole('link', { name: 'Geri', exact: true }).first().click();
	await at(page, '/kutuphane');
	// Kitaba gir, düzenle, kaydet, telefonun geri tuşuyla çık.
	await book();
	await page.getByRole('link', { name: 'Düzenle' }).first().click();
	await at(page, `/kitap/${dune}/duzenle`);
	await page.getByRole('button', { name: 'Kaydet' }).click();
	await at(page, `/kitap/${dune}`);
	await page.goBack();
	await at(page, '/kutuphane');
	await page.goBack();
	await at(page, '/');
	// Vitrinden bir geri daha: uygulamanın dışına (girişten önceki sayfaya) çıkılır.
	await page.goBack();
	await expect(page).toHaveURL('about:blank');
});

test('notlar listesinden açılan kitaptan geri dönünce listeye gelinir', async ({ page }) => {
	test.setTimeout(90_000);
	const email = uniqueEmail('geri-not');
	const uid = await createVerifiedUser(email, PW);
	await seedBooks(uid, [{ title: 'Dune' }]);
	await signInViaEmulator(page, email, PW);
	await page.getByRole('list', { name: 'Kitaplar' }).getByRole('link').first().click();
	await page.getByRole('link', { name: /Not ekle/ }).click();
	await page.getByRole('textbox').first().fill('Çöl gezegeni');
	await page.getByRole('button', { name: 'Kaydet' }).click();
	await expect(page.getByText('Çöl gezegeni')).toBeVisible();
	await tab(page, 'Profil');
	await at(page, '/profil');
	await page.getByRole('link', { name: 'Notlarım' }).filter({ visible: true }).last().click();
	await at(page, '/notlar');
	await page.getByRole('main').getByRole('link', { name: /Dune/ }).first().click();
	await expect.poll(() => new URL(page.url()).pathname).toContain('/kitap/');
	await page.goBack();
	await at(page, '/notlar');
	await page.goBack();
	await at(page, '/profil');
});
