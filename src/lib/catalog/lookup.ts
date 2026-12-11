// Katalogdan kitap bilgisi: önce Google Books, yoksa Open Library. Saf modül; fetch dışarıdan verilebilir.
import { t } from '#lib/i18n/index.ts';
import type { BookInput } from '#lib/books/model.ts';
import { LIMITS } from '#lib/books/validate.ts';
import { cleanIsbn, isValidIsbn, toIsbn13 } from './isbn.ts';

export interface CatalogHit {
	title: string;
	authors: string[];
	publisher: string;
	isbn: string;
	pageCount: number | null;
	coverUrl: string;
	source: 'google' | 'openlibrary';
}

/** İki kaynağa da ağ ya da sunucu hatası yüzünden ulaşılamadı. */
export class CatalogUnreachableError extends Error {
	constructor() {
		super(t('Kataloğa ulaşılamadı.'));
		this.name = 'CatalogUnreachableError';
	}
}

const GOOGLE = 'https://www.googleapis.com/books/v1/volumes';
const OL = 'https://openlibrary.org';
const TIMEOUT = 8000;
const MAX = 10;

type Json = Record<string, unknown>;
const obj = (x: unknown): Json => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Json) : {});
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const str = (x: unknown): string => (typeof x === 'string' ? x.trim() : '');
const pages = (x: unknown): number | null =>
	typeof x === 'number' && Number.isInteger(x) && x > 0 && x < 100_000 ? x : null;
const strs = (x: unknown): string[] => arr(x).map(str).filter(Boolean);

/** Yalnız https kapak kabul edilir; Google'ın http adresi https'e çevrilir, kıvrık köşe efekti atılır. */
function cover(url: string): string {
	const u = url.replace(/^http:\/\//, 'https://').replace(/&edge=curl/g, '');
	return u.startsWith('https://') ? u : '';
}

/** null: kaynak yanıt verdi ama boş; 'down': ulaşılamadı. */
async function getJson(f: typeof fetch, url: string): Promise<Json | 'down'> {
	try {
		const res = await f(url, { signal: AbortSignal.timeout(TIMEOUT) });
		if (!res.ok) return 'down';
		return obj(await res.json());
	} catch {
		return 'down';
	}
}

function fromGoogle(item: unknown, wanted: string): CatalogHit | null {
	const v = obj(obj(item).volumeInfo);
	const title = str(v.title);
	if (!title) return null;
	const ids = arr(v.industryIdentifiers).map(obj);
	const id13 = ids.find((i) => i.type === 'ISBN_13');
	const id10 = ids.find((i) => i.type === 'ISBN_10');
	const isbn = wanted || toIsbn13(str(id13?.identifier)) || toIsbn13(str(id10?.identifier)) || '';
	return {
		title,
		authors: strs(v.authors),
		publisher: str(v.publisher),
		isbn,
		pageCount: pages(v.pageCount),
		coverUrl: cover(str(obj(v.imageLinks).thumbnail)),
		source: 'google'
	};
}

function fromOlBook(d: Json, isbn: string): CatalogHit | null {
	const title = str(d.title);
	if (!title) return null;
	return {
		title,
		authors: arr(d.authors)
			.map((a) => str(obj(a).name))
			.filter(Boolean),
		publisher: str(obj(arr(d.publishers)[0]).name),
		isbn,
		pageCount: pages(d.number_of_pages),
		coverUrl: cover(str(obj(d.cover).medium)),
		source: 'openlibrary'
	};
}

function fromOlDoc(d: Json): CatalogHit | null {
	const title = str(d.title);
	if (!title) return null;
	const isbns = strs(d.isbn);
	const isbn =
		isbns.map(toIsbn13).find((x): x is string => !!x && isbns.includes(x)) ??
		isbns.map(toIsbn13).find(Boolean) ??
		'';
	const coverId = d.cover_i;
	return {
		title,
		authors: strs(d.author_name),
		publisher: strs(d.publisher)[0] ?? '',
		isbn,
		pageCount: pages(d.number_of_pages_median),
		coverUrl: typeof coverId === 'number' ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg` : '',
		source: 'openlibrary'
	};
}

/** ISBN ile tek kitap arar. Bulunamazsa null; iki kaynağa da ulaşılamazsa CatalogUnreachableError. */
export async function lookupIsbn(isbn: string, f: typeof fetch = fetch): Promise<CatalogHit | null> {
	const i13 = toIsbn13(isbn) ?? cleanIsbn(isbn);
	const g = await getJson(
		f,
		`${GOOGLE}?${new URLSearchParams({ q: `isbn:${i13}`, country: 'TR', maxResults: '1' })}`
	);
	if (g !== 'down') {
		const hit = arr(g.items)
			.map((it) => fromGoogle(it, i13))
			.find(Boolean);
		if (hit) return hit;
	}
	const o = await getJson(
		f,
		`${OL}/api/books?${new URLSearchParams({ bibkeys: `ISBN:${i13}`, format: 'json', jscmd: 'data' })}`
	);
	if (o !== 'down') {
		const hit = fromOlBook(obj(o[`ISBN:${i13}`]), i13);
		if (hit) return hit;
	}
	if (g === 'down' && o === 'down') throw new CatalogUnreachableError();
	return null;
}

/** ISBN, başlık ya da yazarla arar (en çok 10 sonuç). */
export async function searchCatalog(query: string, f: typeof fetch = fetch): Promise<CatalogHit[]> {
	const q = query.trim();
	if (!q) return [];
	if (isValidIsbn(q)) {
		const hit = await lookupIsbn(q, f);
		return hit ? [hit] : [];
	}
	const g = await getJson(
		f,
		`${GOOGLE}?${new URLSearchParams({ q, country: 'TR', maxResults: String(MAX), printType: 'books' })}`
	);
	if (g !== 'down') {
		const hits = arr(g.items)
			.map((it) => fromGoogle(it, ''))
			.filter((h): h is CatalogHit => !!h);
		if (hits.length) return hits.slice(0, MAX);
	}
	const o = await getJson(
		f,
		`${OL}/search.json?${new URLSearchParams({
			q,
			limit: String(MAX),
			fields: 'title,author_name,publisher,isbn,number_of_pages_median,cover_i'
		})}`
	);
	if (o !== 'down') {
		const hits = arr(o.docs)
			.map((d) => fromOlDoc(obj(d)))
			.filter((h): h is CatalogHit => !!h);
		if (hits.length) return hits.slice(0, MAX);
	}
	if (g === 'down' && o === 'down') throw new CatalogUnreachableError();
	return [];
}

/** Katalog sonucunu forma başlangıç değeri yapar. */
export function hitToInput(hit: CatalogHit): BookInput {
	// Katalog verisi kural sınırlarına kırpılır: bozuk sayfa sayısı ya da uzun yazar listesi kaydı engellemesin.
	const pc = hit.pageCount;
	return {
		title: hit.title.trim().slice(0, LIMITS.title),
		authors: hit.authors.slice(0, LIMITS.authors).map((a) => a.trim().slice(0, LIMITS.author)),
		publisher: hit.publisher.trim().slice(0, LIMITS.publisher),
		isbn: hit.isbn,
		pageCount: pc !== null && pc >= 1 && pc <= LIMITS.pages ? pc : null,
		currentPage: null,
		status: 'unread',
		startedAt: null,
		finishedAt: null,
		shelfIds: [],
		link1000kitap: '',
		coverUrlExternal: hit.coverUrl,
		addedAt: null
	};
}
