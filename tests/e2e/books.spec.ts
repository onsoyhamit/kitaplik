import { expect, test, type Page } from '@playwright/test';
import {
	createVerifiedUser,
	requireEmulator,
	signInViaEmulator,
	uniqueEmail,
	openProfile
} from './helpers.ts';
import { seedBooks } from './books-helpers.ts';

const PW = 'abc12345';
const rows = (page: Page) => page.getByRole('list', { name: 'Kitaplar' }).getByRole('listitem');
const search = (page: Page) => page.getByRole('searchbox', { name: 'Kitap, yazar veya notlarında ara' });

test.describe('kitap listesi', () => {
	requireEmulator();

	test('sayaç, arama, filtre, sıralama; detaydan dönünce arama korunur', async ({ page }) => {
		const email = uniqueEmail('liste');
		const uid = await createVerifiedUser(email, PW);
		const [kurk] = await seedBooks(uid, [
			{ title: 'Kürk Mantolu Madonna', authors: ['Sabahattin Ali'], status: 'reading', currentPage: 112 },
			{ title: 'Çalıkuşu', authors: ['Reşat Nuri Güntekin'], status: 'read' },
			{ title: 'Cevdet Bey ve Oğulları', authors: ['Orhan Pamuk'] },
			{ title: 'Silinen', deletedAt: new Date() }
		]);
		await signInViaEmulator(page, email, PW);
		await expect(page.getByText(/Toplam\s*3\s*kitap/)).toBeVisible();
		await expect(rows(page)).toHaveCount(3);
		await expect(rows(page).first()).toContainText('Okuyorum · s. 112');

		await search(page).fill('kurk');
		await expect(rows(page)).toHaveCount(1);
		await expect(rows(page)).toContainText('Kürk Mantolu Madonna');
		await search(page).fill('');

		const reading = page.getByRole('button', { name: /^Okuyorum/ });
		await expect(reading).toContainText('1');
		await reading.click();
		await expect(reading).toHaveAttribute('aria-pressed', 'true');
		await expect(rows(page)).toHaveCount(1);
		await page.getByRole('button', { name: /^Tümü/ }).click();
		await expect(rows(page)).toHaveCount(3);

		const sort = page.getByRole('group', { name: 'Sırala' });
		await sort.getByRole('button', { name: /^Başlık/ }).click();
		await expect(rows(page).getByRole('heading')).toHaveText([
			'Cevdet Bey ve Oğulları',
			'Çalıkuşu',
			'Kürk Mantolu Madonna'
		]);

		await search(page).fill('kurk');
		await rows(page).first().getByRole('link').click();
		await expect(page).toHaveURL(new RegExp(`/kitap/${kurk}$`));
		await page.goBack();
		await expect(search(page)).toHaveValue('kurk');
		await expect(rows(page)).toHaveCount(1);
		await expect(sort.getByRole('button', { name: /^Başlık/ })).toHaveAttribute('aria-pressed', 'true');

		// Hızlı açılış kopyası tutulur; çıkışta silinir (ortak cihaz).
		const copy = () => page.evaluate((k) => localStorage.getItem(k), `kitapligim.books.${uid}`);
		await expect.poll(copy).not.toBeNull();
		await openProfile(page, 'Hesabım ve güvenlik');
		await page.getByRole('button', { name: 'Çıkış yap' }).click();
		await expect(page).toHaveURL(/\/giris$/);
		expect(await copy()).toBeNull();
	});

	test('boş kitaplıkta "Kitap ekle" ekleme sayfasına gider', async ({ page }) => {
		const email = uniqueEmail('bos');
		await createVerifiedUser(email, PW);
		await signInViaEmulator(page, email, PW);
		await expect(page.getByRole('heading', { name: 'Kitaplığın şimdilik boş' })).toBeVisible();
		await page.getByRole('main').getByRole('link', { name: 'Kitap ekle' }).click();
		await expect(page).toHaveURL(/\/ekle$/);
	});

	test('1.000 kitapla liste akıcı', async ({ page }, info) => {
		test.skip(info.project.name !== 'desktop', 'ölçüm masaüstünde yapılır');
		test.setTimeout(120_000);
		const email = uniqueEmail('bin');
		const uid = await createVerifiedUser(email, PW);
		await seedBooks(uid, 1000);
		await signInViaEmulator(page, email, PW);
		await expect(rows(page)).toHaveCount(1000, { timeout: 30_000 });
		// Önbellek sıcak: hızlı açılış kopyası yazılmış olsun (anlık görüntüden 800 ms sonra yazılır).
		await expect
			.poll(() => page.evaluate((k) => localStorage.getItem(k)?.length ?? 0, `kitapligim.books.${uid}`))
			.toBeGreaterThan(1000);

		// İlk satırın görünme anını sayfa içinde, gezinme başından itibaren ölç (önbellek sıcak).
		await page.addInitScript(() => {
			const w = window as unknown as { firstRowAt?: number };
			new MutationObserver((_, o) => {
				if (document.querySelector('[data-book-row]')) {
					w.firstRowAt = performance.now();
					o.disconnect();
				}
			}).observe(document, { childList: true, subtree: true });
		});
		await page.reload();
		await expect(rows(page).first()).toBeVisible();
		const firstRowAt = await page.evaluate(() => (window as unknown as { firstRowAt: number }).firstRowAt);
		expect(firstRowAt).toBeLessThanOrEqual(1500);

		// Liste otursun (kalan satırlar ve sunucudan gelen anlık görüntü işlenmiş olsun), sonra ölç.
		await expect(rows(page)).toHaveCount(1000);
		await page.waitForTimeout(1500);
		// Paralel koşan testlerin gürültüsüne karşı üç ölçümün ortancası.
		const times: number[] = [];
		for (let k = 0; k < 3; k++) {
			times.push(
				await page.evaluate(async () => {
					const input = document.querySelector<HTMLInputElement>('input[type="search"]')!;
					const t0 = performance.now();
					input.value = 'Kitap 0999';
					input.dispatchEvent(new Event('input', { bubbles: true }));
					const visible = () => document.querySelectorAll('ul:not([hidden]) > [data-book-row]').length;
					while (visible() !== 1) await new Promise(requestAnimationFrame);
					// Çizim karesi de ölçüme girsin.
					await new Promise(requestAnimationFrame);
					await new Promise((r) => setTimeout(r, 0));
					return performance.now() - t0;
				})
			);
			await search(page).fill('');
			await expect(rows(page)).toHaveCount(1000);
			await page.waitForTimeout(800); // yeniden görünen satırlar çizilsin; ölçüm yalnız aramayı kapsasın
		}
		const searchMs = times.sort((a, b) => a - b)[1];
		expect(searchMs).toBeLessThanOrEqual(150);

		await search(page).fill('');
		await expect(rows(page)).toHaveCount(1000);
		const last = rows(page).last();
		await last.scrollIntoViewIfNeeded();
		await expect(last).toBeVisible();
		await expect(last).toContainText('Kitap 1000');
	});
});
