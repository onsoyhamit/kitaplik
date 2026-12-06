// Google Books ve Open Library'yi sahte yanıtlarla taklit eder: testler dış ağa çıkmaz.
import type { Page } from '@playwright/test';

export interface FakeBook {
	title: string;
	authors: string[];
	publisher: string;
	isbn: string;
	pages: number;
}

export const CATALOG: FakeBook[] = [
	{
		title: 'Kürk Mantolu Madonna',
		authors: ['Sabahattin Ali'],
		publisher: 'Yapı Kredi Yayınları',
		isbn: '9780306406157',
		pages: 160
	},
	{
		title: 'Kuyucaklı Yusuf',
		authors: ['Sabahattin Ali'],
		publisher: 'Yapı Kredi Yayınları',
		isbn: '9780804429573',
		pages: 224
	},
	{
		title: 'Huzur',
		authors: ['Ahmet Hamdi Tanpınar'],
		publisher: 'Dergâh',
		isbn: '9789750719387',
		pages: 400
	},
	{ title: 'İnce Memed', authors: ['Yaşar Kemal'], publisher: 'YKY', isbn: '9789750807145', pages: 436 }
];

// 1×1 PNG (kapak görselleri için).
const PNG = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
	'base64'
);

const fold = (s: string) => s.toLocaleLowerCase('tr');

/** mode 'down': iki kaynak da ağ hatası verir. Çağrı sayısını döner. */
export async function mockCatalog(page: Page, mode: 'ok' | 'down' = 'ok', books: FakeBook[] = CATALOG) {
	const calls = { google: 0, openlibrary: 0 };
	await page.route('https://www.googleapis.com/books/**', async (route) => {
		calls.google++;
		if (mode === 'down') return route.abort('internetdisconnected');
		const q = new URL(route.request().url()).searchParams.get('q') ?? '';
		const found = q.startsWith('isbn:')
			? books.filter((b) => b.isbn === q.slice(5))
			: books.filter((b) =>
					fold(q)
						.split(/\s+/)
						.every((w) => fold(`${b.title} ${b.authors.join(' ')}`).includes(w))
				);
		await route.fulfill({
			json: {
				totalItems: found.length,
				items: found.map((b) => ({
					volumeInfo: {
						title: b.title,
						authors: b.authors,
						publisher: b.publisher,
						pageCount: b.pages,
						industryIdentifiers: [{ type: 'ISBN_13', identifier: b.isbn }],
						imageLinks: { thumbnail: `http://books.google.com/books/content?id=${b.isbn}&img=1&edge=curl` }
					}
				}))
			}
		});
	});
	await page.route('https://openlibrary.org/**', async (route) => {
		calls.openlibrary++;
		if (mode === 'down') return route.abort('internetdisconnected');
		await route.fulfill({ json: route.request().url().includes('search.json') ? { docs: [] } : {} });
	});
	await page.route('https://books.google.com/**', (route) =>
		route.fulfill({ body: PNG, contentType: 'image/png' })
	);
	return calls;
}
