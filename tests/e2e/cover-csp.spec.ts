import { expect, test } from '@playwright/test';

// covers.openlibrary.org kapakları archive.org'a (kök adres ve alt adresler) yönlendirir; güvenlik
// politikası zincirdeki her adrese izin vermezse tarayıcı kapağı engeller.
const PNG = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
	'base64'
);

test('Open Library kapak zincirindeki adresler güvenlik politikasından geçer', async ({ page }) => {
	const urls = [
		'https://covers.openlibrary.org/b/id/1-L.jpg',
		'https://archive.org/download/l_covers_0012/l_covers_0012_25.zip/0012250967-L.jpg',
		'https://ia800100.us.archive.org/view_archive.php?file=0012250967-L.jpg'
	];
	await page.route(/openlibrary\.org|archive\.org/, (route) =>
		route.fulfill({ contentType: 'image/png', body: PNG })
	);
	await page.goto('/giris');
	const loaded = await page.evaluate(
		(list) =>
			Promise.all(
				list.map(
					(src) =>
						new Promise<boolean>((done) => {
							const img = new Image();
							img.onload = () => done(true);
							img.onerror = () => done(false);
							img.src = src;
						})
				)
			),
		urls
	);
	expect(loaded).toEqual([true, true, true]);
});
