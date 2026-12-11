import { expect, test, type Page } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { seedBooks, seedDocs } from './books-helpers.ts';

requireEmulator();
const PW = 'deneme-sifre-1';

/** Ekranda (ve erişilebilir adlarda) kalan Türkçe metinler. Kullanıcının kendi verisi İngilizce tohumlanır. */
const leftovers = (page: Page) =>
	page.evaluate(() => {
		const texts = [document.title];
		const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) texts.push(walker.currentNode.textContent ?? '');
		for (const el of document.querySelectorAll('[aria-label],[placeholder],[title],[alt]'))
			for (const a of ['aria-label', 'placeholder', 'title', 'alt']) texts.push(el.getAttribute(a) ?? '');
		return texts
			.map((s) =>
				s
					.replaceAll('Kitaplığım', '')
					.replaceAll('Türkçe', '')
					.replaceAll('1000Kitap', '')
					.replaceAll('Türkiye', '')
			)
			.filter((s) => /[çğışöüÇĞİŞÖÜ]|\b(Kitap|Raf|Ekle|Geri|Toplam|Notlar|Henüz|Kaydet)\b/.test(s));
	});

test('İngilizce seçilince ekranlar İngilizce olur ve öyle kalır; Türkçeye dönülür', async ({ page }) => {
	test.setTimeout(120_000);
	const email = uniqueEmail('dil');
	const uid = await createVerifiedUser(email, PW, 'Ada');
	await seedDocs(uid, 'shelves', [{ id: 's1', name: 'Classics', order: 1 }]);
	const [id] = await seedBooks(uid, [
		{ title: 'Dune', authors: ['Frank Herbert'], shelfIds: ['s1'], status: 'read' }
	]);
	await signInViaEmulator(page, email, PW);
	await page.goto('/profil');
	await page.getByRole('button', { name: 'English' }).click();
	await expect(page.getByRole('heading', { name: 'Settings & Profile' })).toBeVisible();
	await expect(page.locator('html')).toHaveAttribute('lang', 'en');

	for (const path of [
		'/',
		'/kutuphane',
		'/profil',
		`/kitap/${id}`,
		`/kitap/${id}/duzenle`,
		`/kitap/${id}/not`,
		`/kitap/${id}/odunc`,
		'/ekle',
		'/istatistik',
		'/notlar',
		'/odunc',
		'/raflar',
		'/cop'
	]) {
		await page.goto(path);
		await expect(page.getByRole('main')).toBeVisible();
		await page.waitForTimeout(900);
		if (path === '/profil') for (const s of await page.locator('summary').all()) await s.click();
		await page.waitForTimeout(500);
		expect.soft(await leftovers(page), path).toEqual([]);
	}
	await page.goto('/');
	await expect(page.getByRole('heading', { name: "Ada's Library" })).toBeVisible();

	await page.goto('/profil');
	await page.getByRole('button', { name: 'Türkçe' }).click();
	await expect(page.getByRole('heading', { name: 'Ayarlar & Profil' })).toBeVisible();
});

test('İngilizce giriş ve kayıt ekranlarında Türkçe kalmaz', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('kitapligim.lang', 'en'));
	for (const path of ['/giris', '/kayit', '/sifre-sifirla']) {
		await page.goto(path);
		await expect(page.getByRole('main')).toBeVisible();
		await page.waitForTimeout(700);
		for (const s of await page.locator('summary').all()) await s.click();
		await page.waitForTimeout(500);
		expect.soft(await leftovers(page), path).toEqual([]);
	}
});
