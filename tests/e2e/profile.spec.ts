import { expect, test } from '@playwright/test';
import { ACCENTS } from '../../src/lib/design/themes.ts';
import {
	createVerifiedUser,
	requireEmulator,
	signInViaEmulator,
	uniqueEmail,
	openProfile
} from './helpers.ts';
import { listDocsAsAdmin, seedDocs, storageMeta, uploadAsOwner } from './books-helpers.ts';

test('kayıtlı tema ve yazı boyutu uygulama kodu yüklenmeden uygulanır (yanıp sönme yok)', async ({
	page
}) => {
	await page.goto('/giris');
	await page.evaluate(() =>
		localStorage.setItem('kitapligim.settings', JSON.stringify({ theme: 'dark', fontScale: 1.3 }))
	);
	// Uygulama JS'i hiç gelmezse bile ilk çizim doğru temada olmalı.
	await page.route('**/_app/**/*.js', (r) => r.abort());
	await page.reload({ waitUntil: 'domcontentloaded' });
	const html = page.locator('html');
	await expect(html).toHaveAttribute('data-theme', 'dark');
	expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('20.8px');
	expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(15, 26, 43)');
});

test('kayıtlı vurgu rengi uygulama kodu yüklenmeden uygulanır', async ({ page }) => {
	await page.goto('/giris');
	await page.evaluate(() =>
		localStorage.setItem(
			'kitapligim.settings',
			JSON.stringify({ theme: 'light', fontScale: 1, accent: 'forest' })
		)
	);
	await page.route('**/_app/**/*.js', (r) => r.abort());
	await page.reload({ waitUntil: 'domcontentloaded' });
	await expect(page.locator('html')).toHaveAttribute('data-accent', 'forest');
	expect(
		await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())
	).toBe(ACCENTS.forest.light.accent.toLowerCase());
});

test('kayıtlı özel renk uygulama kodu yüklenmeden uygulanır', async ({ page }) => {
	await page.goto('/giris');
	await page.evaluate(() =>
		localStorage.setItem(
			'kitapligim.settings',
			JSON.stringify({
				theme: 'light',
				fontScale: 1,
				accent: '#5c29a3',
				accentVars: {
					light: { accent: '#5c29a3', onAccent: '#FFFFFF' },
					dark: { accent: '#a175dc', onAccent: '#0F1A2B' }
				}
			})
		)
	);
	await page.route('**/_app/**/*.js', (r) => r.abort());
	await page.reload({ waitUntil: 'domcontentloaded' });
	await expect(page.locator('html')).toHaveAttribute('data-accent', 'custom');
	expect(
		await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())
	).toBe('#5c29a3');
});

test.describe('emülatörle', () => {
	requireEmulator();

	test('tema ve yazı boyutu kalıcı', async ({ page }) => {
		const email = uniqueEmail('tema');
		await createVerifiedUser(email, 'abc12345');
		await signInViaEmulator(page, email, 'abc12345');
		await openProfile(page, 'Uygulama görünümü');
		await page.getByRole('radio', { name: 'Koyu', exact: true }).check();
		await page.getByRole('radio', { name: '%130', exact: true }).check();
		await page.getByRole('radio', { name: 'Kehribar', exact: true }).check();
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
		await expect(page.locator('html')).toHaveAttribute('data-accent', 'amber');
		await page.reload();
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
		await expect(page.locator('html')).toHaveAttribute('data-accent', 'amber');
		expect(await page.evaluate(() => getComputedStyle(document.body).fontSize)).toBe('20.8px');
	});

	test('özel renk seçilir, iki yenilemede de kalır; hazır renge dönülür', async ({ page }) => {
		const email = uniqueEmail('renk');
		await createVerifiedUser(email, 'abc12345');
		await signInViaEmulator(page, email, 'abc12345');
		await openProfile(page, 'Uygulama görünümü');
		const html = page.locator('html');
		const accent = () =>
			page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
		await expect(page.getByRole('slider', { name: 'Ton' })).toHaveCount(0);
		await page.getByRole('radio', { name: 'Özel renk', exact: true }).check();
		await page.getByRole('slider', { name: 'Renk' }).fill('120');
		await page.getByRole('slider', { name: 'Ton' }).fill('30');
		await expect(html).toHaveAttribute('data-accent', 'custom');
		const chosen = await accent();
		await page.reload();
		await expect(html).toHaveAttribute('data-accent', 'custom');
		expect(await accent()).toBe(chosen);
		await openProfile(page, 'Uygulama görünümü');
		await expect(page.getByRole('slider', { name: 'Renk' })).toHaveValue('120');
		await page.getByRole('radio', { name: 'Erik', exact: true }).check();
		await expect(html).toHaveAttribute('data-accent', 'plum');
		expect(await accent()).toBe(ACCENTS.plum.light.accent.toLowerCase());
	});

	test('çıkış → /giris', async ({ page }) => {
		const email = uniqueEmail('cikis');
		await createVerifiedUser(email, 'abc12345');
		await signInViaEmulator(page, email, 'abc12345');
		await openProfile(page, 'Hesabım ve güvenlik');
		await page.getByRole('button', { name: 'Çıkış yap' }).click();
		await expect(page).toHaveURL(/\/giris$/);
	});

	test('iki sekme açıkken çıkış bu cihazdaki önbelleği siler (ortak cihaz)', async ({ page, context }) => {
		const email = uniqueEmail('ikisekme');
		await createVerifiedUser(email, 'abc12345');
		await signInViaEmulator(page, email, 'abc12345');
		const other = await context.newPage();
		await other.goto('/');
		await expect(other.getByRole('link', { name: 'Profil' }).first()).toBeVisible();
		const firestoreDbs = () =>
			page.evaluate(
				async () => (await indexedDB.databases()).filter((d) => d.name?.startsWith('firestore/')).length
			);
		await expect.poll(firestoreDbs).toBeGreaterThan(0);
		await openProfile(page, 'Hesabım ve güvenlik');
		await page.getByRole('button', { name: 'Çıkış yap' }).click();
		await expect(page).toHaveURL(/\/giris$/);
		await expect(other).toHaveURL(/\/giris$/);
		await expect.poll(firestoreDbs, { timeout: 10_000 }).toBe(0);
		await expect(page.getByRole('status')).toHaveCount(0);
	});

	test('hesap silme → /giris, aynı bilgilerle giriş başarısız', async ({ page }) => {
		const email = uniqueEmail('sil');
		await createVerifiedUser(email, 'abc12345');
		await signInViaEmulator(page, email, 'abc12345');
		await openProfile(page, 'Hesabım ve güvenlik');
		await page.getByRole('button', { name: 'Hesabımı ve tüm verilerimi sil' }).click();
		const dialog = page.getByRole('dialog');
		await dialog.getByLabel('Onay için şifren', { exact: true }).fill('abc12345');
		await dialog.getByRole('button', { name: 'Kalıcı olarak sil' }).click();
		// Silme: yeniden kimlik doğrulama + kapaklar + bütün koleksiyonlar; emülatörde birkaç saniye sürebilir.
		await expect(page).toHaveURL(/\/giris$/, { timeout: 20_000 });
		await page.getByLabel('E-posta').fill(email);
		await page.getByLabel('Şifre', { exact: true }).fill('abc12345');
		await page.getByRole('button', { name: 'Giriş yap' }).click();
		await expect(page.getByRole('alert')).toHaveText(/^E-posta veya şifre hatalı./);
	});

	test('hesap silme notları, not fotoğraflarını, ödünçleri ve kişileri de siler', async ({ page }) => {
		test.setTimeout(60_000);
		const email = uniqueEmail('sil-not');
		const uid = await createVerifiedUser(email, 'abc12345');
		const now = new Date();
		const photo = `users/${uid}/notes/n1/foto1.webp`;
		await uploadAsOwner(photo);
		await seedDocs(uid, 'notes', [
			{
				id: 'n1',
				bookId: 'b1',
				text: 'Not',
				page: null,
				photoPaths: [photo],
				photoUrls: [],
				createdAt: now,
				updatedAt: now
			}
		]);
		await seedDocs(uid, 'people', [{ id: 'p1', name: 'Ahmet', createdAt: now, updatedAt: now }]);
		await seedDocs(uid, 'loans', [
			{
				id: 'l1',
				bookId: 'b1',
				personId: 'p1',
				lentAt: now,
				dueAt: null,
				returnedAt: null,
				note: '',
				createdAt: now,
				updatedAt: now
			}
		]);
		await signInViaEmulator(page, email, 'abc12345');
		await openProfile(page, 'Hesabım ve güvenlik');
		await page.getByRole('button', { name: 'Hesabımı ve tüm verilerimi sil' }).click();
		const dialog = page.getByRole('dialog');
		await dialog.getByLabel('Onay için şifren', { exact: true }).fill('abc12345');
		await dialog.getByRole('button', { name: 'Kalıcı olarak sil' }).click();
		await expect(page).toHaveURL(/\/giris$/, { timeout: 20_000 });
		for (const col of ['notes', 'loans', 'people']) expect(await listDocsAsAdmin(uid, col), col).toEqual([]);
		expect(await storageMeta(photo)).toBeNull();
	});
});
