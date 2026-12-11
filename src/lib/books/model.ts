// Kitap modeli ve istemci tarafı arama/filtre/sıralama. Firebase'e bağımlı değildir (birim testli).

import { t } from '#lib/i18n/index.ts';
import { sameIsbn } from '#lib/catalog/isbn.ts';

export type BookStatus = 'unread' | 'reading' | 'read';

export interface Book {
	id: string;
	title: string;
	authors: string[];
	publisher: string;
	isbn: string;
	pageCount: number | null;
	currentPage: number | null;
	status: BookStatus;
	startedAt: Date | null;
	finishedAt: Date | null;
	shelfIds: string[];
	link1000kitap: string;
	coverPath: string;
	coverThumbUrl: string;
	coverFullUrl: string;
	coverUrlExternal: string;
	/** Kullanıcının elle verdiği eklenme günü; boşsa createdAt geçerli. */
	addedAt: Date | null;
	/** Sunucu henüz onaylamadıysa null. */
	createdAt: Date | null;
	updatedAt: Date | null;
	/** Doluysa kitap çöp kutusundadır. */
	deletedAt: Date | null;
}

export type BookInput = Omit<
	Book,
	'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'coverPath' | 'coverThumbUrl' | 'coverFullUrl'
>;

export type SortKey = 'added' | 'title' | 'author';

export interface BookFilter {
	query: string;
	status: BookStatus | 'all';
	shelfId: string | null;
}

export const STATUS_LABEL: Record<BookStatus, string> = {
	unread: t('Okunmadı'),
	reading: t('Okuyorum'),
	read: t('Okundu')
};

const DAY = 86_400_000;
const TRASH_DAYS = 30;

/** Türkçe duyarsız karşılaştırma için sadeleştirir: küçük harf, ı→i, şapka ve noktalar atılır. */
export function foldTr(s: string): string {
	return s
		.toLocaleLowerCase('tr')
		.replace(/ı/g, 'i')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '');
}

/** Kitap nesneleri değişmez (her güncellemede yenisi gelir); sadeleştirilmiş metin bir kez hesaplanır. */
const hayCache = new WeakMap<Book, string>();
function haystack(b: Book): string {
	let h = hayCache.get(b);
	if (h === undefined) {
		h = foldTr([b.title, ...b.authors, b.publisher, b.isbn].join(' '));
		hayCache.set(b, h);
	}
	return h;
}

const queryWords = (q: string) => foldTr(q).split(/\s+/).filter(Boolean);

function matchesWords(b: Book, words: string[], extra = ''): boolean {
	if (!words.length) return true;
	const hay = extra ? `${haystack(b)} ${extra}` : haystack(b);
	return words.every((w) => hay.includes(w) || (b.isbn !== '' && b.isbn.includes(w.replace(/-/g, ''))));
}

/** Sorgudaki her kelime başlık, yazarlar, yayınevi veya ISBN'de geçmeli. */
export function matchesQuery(b: Book, q: string): boolean {
	return matchesWords(b, queryWords(q));
}

/** notes: kitap kimliği → sadeleştirilmiş (foldTr) not metni; verilirse arama notlara da bakar. */
export function filterBooks(books: Book[], f: BookFilter, notes?: ReadonlyMap<string, string>): Book[] {
	const words = queryWords(f.query);
	return books.filter(
		(b) =>
			!b.deletedAt &&
			(f.status === 'all' || b.status === f.status) &&
			(!f.shelfId || b.shelfIds.includes(f.shelfId)) &&
			matchesWords(b, words, notes?.get(b.id))
	);
}

const collator = new Intl.Collator('tr', { sensitivity: 'base' });

export const addedDate = (b: Pick<Book, 'addedAt' | 'createdAt'>): Date | null => b.addedAt ?? b.createdAt;

/** dir 1: olağan sıra (yeni eklenen üstte, A→Z); -1: tersi. */
export function sortBooks(books: Book[], key: SortKey, dir: 1 | -1 = 1): Book[] {
	const out = [...books];
	if (key === 'added') {
		// Henüz sunucuya gitmemiş (createdAt null) yeni kitaplar en üstte.
		const t = (b: Book) => addedDate(b)?.getTime() ?? Infinity;
		out.sort((a, b) => t(b) - t(a));
	} else if (key === 'title') {
		out.sort((a, b) => collator.compare(a.title, b.title));
	} else {
		out.sort((a, b) => {
			const x = a.authors[0];
			const y = b.authors[0];
			if (!x || !y) return x ? -1 : y ? 1 : 0;
			return collator.compare(x, y) || collator.compare(a.title, b.title);
		});
	}
	return dir === 1 ? out : out.reverse();
}

export function statusCounts(books: Book[]): Record<BookStatus | 'all', number> {
	const c = { all: 0, unread: 0, reading: 0, read: 0 };
	for (const b of books) {
		if (b.deletedAt) continue;
		c.all++;
		c[b.status]++;
	}
	return c;
}

/** Durum değişikliği: başlama/bitiş tarihi yalnız boşsa bugüne ayarlanır; tarihler silinmez. */
export function statusPatch(
	b: Pick<Book, 'status' | 'startedAt' | 'finishedAt'>,
	next: BookStatus,
	now: Date
): Partial<Pick<Book, 'status' | 'startedAt' | 'finishedAt'>> {
	const p: Partial<Pick<Book, 'status' | 'startedAt' | 'finishedAt'>> = { status: next };
	if (next === 'reading' && !b.startedAt) p.startedAt = now;
	if (next === 'read' && !b.finishedAt) p.finishedAt = now;
	return p;
}

export function isPurgeDue(deletedAt: Date | null, now: Date): boolean {
	return !!deletedAt && now.getTime() - deletedAt.getTime() >= TRASH_DAYS * DAY;
}

export function trashDaysLeft(deletedAt: Date, now: Date): number {
	return Math.max(0, Math.ceil(TRASH_DAYS - (now.getTime() - deletedAt.getTime()) / DAY));
}

/** Çöpte olmayan kitaplar arasında aynı ISBN'li kitabı bulur (10/13 biçimi fark etmez). */
export function findByIsbn(books: Book[], isbn: string): Book | null {
	if (!isbn.trim()) return null;
	return books.find((b) => !b.deletedAt && sameIsbn(b.isbn, isbn)) ?? null;
}
