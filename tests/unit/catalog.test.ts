import { expect, test } from 'vitest';
import {
	CatalogUnreachableError,
	hitToInput,
	lookupIsbn,
	searchCatalog,
	type CatalogHit
} from '#lib/catalog/lookup.ts';

type Reply = { status?: number; body?: unknown } | 'network';
/** Adrese göre sahte yanıt veren fetch; çağrılan adresleri kaydeder. */
function fakeFetch(route: (url: string) => Reply) {
	const calls: string[] = [];
	const f = (async (input: RequestInfo | URL) => {
		const url = String(input);
		calls.push(url);
		const r = route(url);
		if (r === 'network') throw new TypeError('Failed to fetch');
		return new Response(JSON.stringify(r.body ?? {}), { status: r.status ?? 200 });
	}) as typeof fetch;
	return { f, calls };
}

const GOOGLE_ITEM = {
	volumeInfo: {
		title: 'Kürk Mantolu Madonna',
		authors: ['Sabahattin Ali'],
		publisher: 'Yapı Kredi Yayınları',
		pageCount: 160,
		industryIdentifiers: [
			{ type: 'ISBN_10', identifier: '0306406152' },
			{ type: 'ISBN_13', identifier: '9780306406157' }
		],
		imageLinks: {
			thumbnail: 'http://books.google.com/books/content?id=x&printsec=frontcover&img=1&zoom=1&edge=curl'
		}
	}
};

const OL_BOOK = {
	'ISBN:9780306406157': {
		title: 'Kuyucaklı Yusuf',
		authors: [{ name: 'Sabahattin Ali' }],
		publishers: [{ name: 'YKY' }],
		number_of_pages: 224,
		cover: { medium: 'https://covers.openlibrary.org/b/id/1-M.jpg' }
	}
};

const isGoogle = (u: string) => u.startsWith('https://www.googleapis.com/books/v1/volumes');
const isOl = (u: string) => u.startsWith('https://openlibrary.org/');

test('lookupIsbn Google sonucunu eşler', async () => {
	const { f, calls } = fakeFetch((u) => (isGoogle(u) ? { body: { items: [GOOGLE_ITEM] } } : 'network'));
	const hit = await lookupIsbn('0-306-40615-2', f);
	expect(hit).toEqual<CatalogHit>({
		title: 'Kürk Mantolu Madonna',
		authors: ['Sabahattin Ali'],
		publisher: 'Yapı Kredi Yayınları',
		isbn: '9780306406157',
		pageCount: 160,
		coverUrl: 'https://books.google.com/books/content?id=x&printsec=frontcover&img=1&zoom=1',
		source: 'google'
	});
	expect(calls[0]).toContain('q=isbn%3A9780306406157');
	expect(calls[0]).toContain('country=TR');
	expect(calls).toHaveLength(1);
});

test('Google boşsa Open Library', async () => {
	const { f } = fakeFetch((u) => (isGoogle(u) ? { body: { totalItems: 0 } } : { body: OL_BOOK }));
	const hit = await lookupIsbn('9780306406157', f);
	expect(hit).toMatchObject({
		title: 'Kuyucaklı Yusuf',
		authors: ['Sabahattin Ali'],
		publisher: 'YKY',
		pageCount: 224,
		coverUrl: 'https://covers.openlibrary.org/b/id/1-M.jpg',
		isbn: '9780306406157',
		source: 'openlibrary'
	});
});

test('Google 429 verirse Open Library', async () => {
	const { f } = fakeFetch((u) => (isGoogle(u) ? { status: 429 } : { body: OL_BOOK }));
	expect((await lookupIsbn('9780306406157', f))?.source).toBe('openlibrary');
});

test('iki kaynağa da ulaşılamazsa CatalogUnreachableError', async () => {
	const { f } = fakeFetch(() => 'network');
	await expect(lookupIsbn('9780306406157', f)).rejects.toBeInstanceOf(CatalogUnreachableError);
	const g = fakeFetch((u) => (isGoogle(u) ? { status: 503 } : 'network'));
	await expect(lookupIsbn('9780306406157', g.f)).rejects.toBeInstanceOf(CatalogUnreachableError);
});

test('bir kaynak boş, diğeri ulaşılamaz → bulunamadı (null)', async () => {
	const { f } = fakeFetch((u) => (isGoogle(u) ? { body: {} } : 'network'));
	expect(await lookupIsbn('9780306406157', f)).toBeNull();
});

test('ikisi de boşsa null', async () => {
	const { f } = fakeFetch((u) => (isOl(u) ? { body: {} } : { body: { totalItems: 0 } }));
	expect(await lookupIsbn('9780306406157', f)).toBeNull();
});

test('bozuk yanıt çökmez; eksik alanlar boş kalır', async () => {
	const { f } = fakeFetch((u) =>
		isGoogle(u)
			? {
					body: {
						items: [
							{ volumeInfo: { pageCount: 'abc' } },
							{
								volumeInfo: {
									title: '  Huzur ',
									authors: 'x',
									pageCount: -3,
									imageLinks: { thumbnail: 'ftp://a' }
								}
							}
						]
					}
				}
			: 'network'
	);
	const res = await searchCatalog('huzur', f);
	expect(res).toEqual([
		{ title: 'Huzur', authors: [], publisher: '', isbn: '', pageCount: null, coverUrl: '', source: 'google' }
	]);
});

test('searchCatalog metinle en çok 10 sonuç, başlıksızları atar', async () => {
	const items = Array.from({ length: 12 }, (_, i) => ({ volumeInfo: { title: `Kitap ${i}` } }));
	const { f, calls } = fakeFetch((u) => (isGoogle(u) ? { body: { items } } : 'network'));
	const res = await searchCatalog('kürk mantolu', f);
	expect(res).toHaveLength(10);
	expect(calls[0]).toContain('q=k%C3%BCrk+mantolu');
	expect(calls[0]).toContain('maxResults=10');
});

test('searchCatalog Google boşsa Open Library aramasına düşer', async () => {
	const { f, calls } = fakeFetch((u) =>
		isGoogle(u)
			? { body: {} }
			: {
					body: {
						docs: [
							{
								title: 'Tutunamayanlar',
								author_name: ['Oğuz Atay'],
								publisher: ['İletişim'],
								isbn: ['0306406152', '9780306406157'],
								number_of_pages_median: 724,
								cover_i: 42
							},
							{ author_name: ['Başlıksız'] }
						]
					}
				}
	);
	const res = await searchCatalog('tutunamayanlar', f);
	expect(res).toEqual([
		{
			title: 'Tutunamayanlar',
			authors: ['Oğuz Atay'],
			publisher: 'İletişim',
			isbn: '9780306406157',
			pageCount: 724,
			coverUrl: 'https://covers.openlibrary.org/b/id/42-M.jpg',
			source: 'openlibrary'
		}
	]);
	expect(calls[1]).toContain('openlibrary.org/search.json');
});

test('searchCatalog ISBN girilince ISBN yoluna gider', async () => {
	const { f, calls } = fakeFetch((u) => (isGoogle(u) ? { body: { items: [GOOGLE_ITEM] } } : 'network'));
	const res = await searchCatalog(' 978-0-306-40615-7 ', f);
	expect(res).toHaveLength(1);
	expect(calls[0]).toContain('isbn%3A9780306406157');
});

test('searchCatalog: ulaşılamazsa hata, boş sorguda istek yok', async () => {
	const { f, calls } = fakeFetch(() => 'network');
	await expect(searchCatalog('huzur', f)).rejects.toBeInstanceOf(CatalogUnreachableError);
	calls.length = 0;
	expect(await searchCatalog('   ', f)).toEqual([]);
	expect(calls).toHaveLength(0);
});

test('hitToInput okunmadı durumunda boş forma çevirir', () => {
	const input = hitToInput({
		title: 'Huzur',
		authors: ['Ahmet Hamdi Tanpınar'],
		publisher: 'Dergâh',
		isbn: '9780306406157',
		pageCount: 400,
		coverUrl: 'https://covers.openlibrary.org/b/id/1-M.jpg',
		source: 'openlibrary'
	});
	expect(input).toEqual({
		title: 'Huzur',
		authors: ['Ahmet Hamdi Tanpınar'],
		publisher: 'Dergâh',
		isbn: '9780306406157',
		pageCount: 400,
		currentPage: null,
		status: 'unread',
		startedAt: null,
		finishedAt: null,
		shelfIds: [],
		link1000kitap: '',
		coverUrlExternal: 'https://covers.openlibrary.org/b/id/1-M.jpg',
		addedAt: null
	});
});

test('hitToInput katalog verisini kural sınırlarına kırpar (bozuk sayfa, 10+ yazar, uzun başlık)', async () => {
	const { validateBookInput } = await import('#lib/books/validate.ts');
	const input = hitToInput({
		title: 'x'.repeat(300),
		authors: Array.from({ length: 14 }, (_, i) => `Yazar ${i} ${'y'.repeat(150)}`),
		publisher: 'p'.repeat(250),
		isbn: '9780306406157',
		pageCount: 25000,
		coverUrl: '',
		source: 'google'
	});
	expect(input.title).toHaveLength(200);
	expect(input.authors).toHaveLength(10);
	expect(input.authors.every((a) => a.length <= 100)).toBe(true);
	expect(input.publisher).toHaveLength(200);
	expect(input.pageCount).toBeNull();
	expect(validateBookInput(input).ok).toBe(true);
});
