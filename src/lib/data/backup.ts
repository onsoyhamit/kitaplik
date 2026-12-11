// Yedek (JSON) ve kitap listesi (CSV): üretme, okuma ve kurallara uyacak biçimde temizleme (saf, Firebase'siz).
// Fotoğraf ve kapak dosyalarının kendisi yedeğe girmez; adresleri ve yolları girer.
import { t } from '#lib/i18n/index.ts';
import { foldTr, type Book, type BookInput, type BookStatus } from '#lib/books/model.ts';
import { cleanIsbn } from '#lib/catalog/isbn.ts';
import { dateToField } from '#lib/books/form.ts';
import type { Note } from '#lib/notes/logic.ts';
import type { Loan, Person } from '#lib/loans/logic.ts';

export interface BackupShelf {
	id: string;
	name: string;
	order: number;
	createdAt: Date | null;
}

export interface BackupData {
	books: Book[];
	shelves: BackupShelf[];
	notes: Note[];
	loans: Loan[];
	people: Person[];
}

export type ParseResult = { ok: true; data: BackupData; skipped: number } | { ok: false; error: string };

const APP = 'kitapligim';
const VERSION = 1;

const iso = (d: Date | null) => (d ? d.toISOString() : null);

/** Yedek dosyasının içeriği (JSON.stringify ile yazılır). */
export function makeBackup(data: BackupData, now = new Date()) {
	return {
		app: APP,
		version: VERSION,
		exportedAt: now.toISOString(),
		books: data.books.map((b) => ({
			id: b.id,
			title: b.title,
			authors: b.authors,
			publisher: b.publisher,
			isbn: b.isbn,
			pageCount: b.pageCount,
			currentPage: b.currentPage,
			status: b.status,
			startedAt: iso(b.startedAt),
			finishedAt: iso(b.finishedAt),
			shelfIds: b.shelfIds,
			link1000kitap: b.link1000kitap,
			coverPath: b.coverPath,
			coverThumbUrl: b.coverThumbUrl,
			coverFullUrl: b.coverFullUrl,
			coverUrlExternal: b.coverUrlExternal,
			createdAt: iso(b.createdAt),
			addedAt: iso(b.addedAt),
			deletedAt: iso(b.deletedAt)
		})),
		shelves: data.shelves.map((s) => ({
			id: s.id,
			name: s.name,
			order: s.order,
			createdAt: iso(s.createdAt)
		})),
		notes: data.notes.map((n) => ({
			id: n.id,
			bookId: n.bookId,
			text: n.text,
			page: n.page,
			photoPaths: n.photoPaths,
			photoUrls: n.photoUrls,
			createdAt: iso(n.createdAt)
		})),
		loans: data.loans.map((l) => ({
			id: l.id,
			bookId: l.bookId,
			personId: l.personId,
			lentAt: iso(l.lentAt),
			dueAt: iso(l.dueAt),
			returnedAt: iso(l.returnedAt),
			note: l.note,
			direction: l.direction,
			createdAt: iso(l.createdAt)
		})),
		people: data.people.map((p) => ({ id: p.id, name: p.name, createdAt: iso(p.createdAt) }))
	};
}

// ── Temizleme: firestore.rules sınırlarıyla aynı ──

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const strList = (v: unknown, n: number, max: number) =>
	Array.isArray(v)
		? v
				.filter((x): x is string => typeof x === 'string' && x !== '')
				.map((x) => x.slice(0, max))
				.slice(0, n)
		: [];
const pages = (v: unknown) =>
	typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 20000 ? v : null;
const date = (v: unknown): Date | null => {
	if (typeof v !== 'string' && typeof v !== 'number') return null;
	const d = new Date(v);
	return Number.isNaN(d.getTime()) ? null : d;
};
/** Firestore belge kimliği olarak geçerli mi (yol ayırıcı ve ayrılmış adlar yok). */
const okId = (v: unknown): v is string =>
	typeof v === 'string' &&
	v.length >= 1 &&
	v.length <= 128 &&
	!v.includes('/') &&
	v !== '.' &&
	v !== '..' &&
	!/^__.*__$/.test(v);
const STATUSES: BookStatus[] = ['unread', 'reading', 'read'];
/** Yalnız https adresi (javascript:, data:, http: düşer); formdaki kuralla aynı. */
const https = (v: unknown, max: number) => {
	const s = str(v, max);
	return /^https:\/\//.test(s) ? s : '';
};
const link1000 = (v: unknown) => {
	const s = str(v, 500);
	return s.startsWith('https://1000kitap.com/') ? s : '';
};
/** Yalnız bu kullanıcının dosya yolu (başka kullanıcının dosyasını silmeye yol açmasın). */
const ownPath = (v: unknown, uid: string) => {
	const s = str(v, 300);
	return s.startsWith(`users/${uid}/`) && !s.split('/').includes('..') ? s : '';
};

function toBook(r: Raw, uid: string): Book | null {
	const title = str(r.title, 200);
	if (!okId(r.id) || !title) return null;
	const isbn = cleanIsbn(typeof r.isbn === 'string' ? r.isbn : '');
	return {
		id: r.id,
		title,
		authors: strList(r.authors, 10, 200),
		publisher: str(r.publisher, 200),
		isbn: isbn.length <= 13 ? isbn : '',
		pageCount: pages(r.pageCount),
		currentPage: pages(r.currentPage),
		status: STATUSES.includes(r.status as BookStatus) ? (r.status as BookStatus) : 'unread',
		startedAt: date(r.startedAt),
		finishedAt: date(r.finishedAt),
		shelfIds: strList(r.shelfIds, 20, 128).filter(okId),
		link1000kitap: link1000(r.link1000kitap),
		coverPath: ownPath(r.coverPath, uid),
		coverThumbUrl: https(r.coverThumbUrl, 1000),
		coverFullUrl: https(r.coverFullUrl, 1000),
		coverUrlExternal: https(r.coverUrlExternal, 1000),
		addedAt: date(r.addedAt),
		createdAt: date(r.createdAt),
		updatedAt: null,
		deletedAt: date(r.deletedAt)
	};
}

function toShelf(r: Raw, i: number): BackupShelf | null {
	const name = str(r.name, 40);
	if (!okId(r.id) || !name) return null;
	return {
		id: r.id,
		name,
		order: Number.isInteger(r.order) ? (r.order as number) : i,
		createdAt: date(r.createdAt)
	};
}

function toNote(r: Raw, uid: string): Note | null {
	if (!okId(r.id) || !okId(r.bookId)) return null;
	// Yol ve adres aynı sıradaki çifttir: biri geçersizse ikisi birden düşer.
	const paths = Array.isArray(r.photoPaths) ? r.photoPaths : [];
	const urls = Array.isArray(r.photoUrls) ? r.photoUrls : [];
	const pairs = paths
		.map((p, i) => [ownPath(p, uid), https(urls[i], 1000)])
		.filter(([p, u]) => p && u)
		.slice(0, 6);
	return {
		id: r.id,
		bookId: r.bookId,
		text: typeof r.text === 'string' ? r.text.slice(0, 5000) : '',
		page: pages(r.page),
		photoPaths: pairs.map(([p]) => p),
		photoUrls: pairs.map(([, u]) => u),
		createdAt: date(r.createdAt),
		updatedAt: null
	};
}

function toLoan(r: Raw): Loan | null {
	const lentAt = date(r.lentAt);
	if (!okId(r.id) || !okId(r.bookId) || !okId(r.personId) || !lentAt) return null;
	return {
		id: r.id,
		bookId: r.bookId,
		personId: r.personId,
		lentAt,
		dueAt: date(r.dueAt),
		returnedAt: date(r.returnedAt),
		note: str(r.note, 500),
		direction: r.direction === 'in' ? 'in' : 'out',
		createdAt: date(r.createdAt),
		updatedAt: null
	};
}

function toPerson(r: Raw): Person | null {
	const name = str(r.name, 60);
	if (!okId(r.id) || !name) return null;
	return { id: r.id, name, createdAt: date(r.createdAt) };
}

/**
 * Yedek dosyasını okur ve temizler; kurallara uymayan kayıtlar atlanır (sayısı döner). Bağlantılar formdaki
 * kurallarla, dosya yolları yalnız `uid` kullanıcısınınkilerle sınırlanır.
 */
export function parseBackup(text: string, uid: string): ParseResult {
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		return { ok: false, error: t('Bu dosya okunamadı. Kitaplığım yedeği (JSON) seç.') };
	}
	if (!isObj(raw) || raw.app !== APP) return { ok: false, error: t('Bu dosya bir Kitaplığım yedeği değil.') };
	if (raw.version !== VERSION)
		return { ok: false, error: t('Bu yedek uygulamanın daha yeni bir sürümüyle alınmış.') };
	let skipped = 0;
	const take = <T>(v: unknown, f: (r: Raw, i: number) => T | null): T[] => {
		const out: T[] = [];
		(Array.isArray(v) ? v : []).forEach((r, i) => {
			const x = isObj(r) ? f(r, i) : null;
			if (x) out.push(x);
			else skipped++;
		});
		return out;
	};
	const data: BackupData = {
		books: take(raw.books, (r) => toBook(r, uid)),
		shelves: take(raw.shelves, toShelf),
		notes: take(raw.notes, (r) => toNote(r, uid)),
		loans: take(raw.loans, toLoan),
		people: take(raw.people, toPerson)
	};
	return { ok: true, data, skipped };
}

// ── CSV (RFC 4180) ──

const STATUS_TEXT: Record<BookStatus, string> = {
	unread: t('Okunmadı'),
	reading: t('Okuyorum'),
	read: t('Okundu')
};
const HEAD = [
	t('Başlık'),
	t('Yazarlar'),
	t('Yayınevi'),
	'ISBN',
	t('Sayfa'),
	t('Durum'),
	t('Başlama'),
	t('Bitiş'),
	t('Raflar'),
	'1000Kitap'
];

function cell(v: string): string {
	// Hesap tablosunda formül olarak çalışmasın.
	const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
	return /[",\r\n]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Kitap listesi CSV'si (Excel Türkçe karakterleri doğru açsın diye BOM'lu, satır sonu CRLF). */
export function booksToCsv(books: Book[], shelves: { id: string; name: string }[]): string {
	const names = new Map(shelves.map((s) => [s.id, s.name]));
	const rows = books.map((b) =>
		[
			b.title,
			b.authors.join(', '),
			b.publisher,
			b.isbn,
			b.pageCount?.toString() ?? '',
			STATUS_TEXT[b.status],
			dateToField(b.startedAt),
			dateToField(b.finishedAt),
			b.shelfIds
				.map((id) => names.get(id))
				.filter(Boolean)
				.join('; '),
			b.link1000kitap
		]
			.map(cell)
			.join(',')
	);
	return '﻿' + [HEAD.join(','), ...rows].join('\r\n') + '\r\n';
}

function splitCsv(text: string, sep: string): string[][] {
	const rows: string[][] = [];
	let row: string[] = [];
	let f = '';
	let q = false;
	for (let i = 0; i < text.length; i++) {
		const c = text[i];
		if (q) {
			if (c === '"' && text[i + 1] === '"') {
				f += '"';
				i++;
			} else if (c === '"') q = false;
			else f += c;
		} else if (c === '"' && f === '') q = true;
		else if (c === sep) {
			row.push(f);
			f = '';
		} else if (c === '\n' || c === '\r') {
			if (c === '\r' && text[i + 1] === '\n') i++;
			row.push(f);
			rows.push(row);
			row = [];
			f = '';
		} else f += c;
	}
	if (f !== '' || row.length) {
		row.push(f);
		rows.push(row);
	}
	return rows;
}

const COLUMNS: Record<string, string[]> = {
	title: ['baslik', 'title', 'kitap', 'kitap adi', 'ad'],
	authors: ['yazarlar', 'yazar', 'author', 'authors'],
	publisher: ['yayinevi', 'publisher'],
	isbn: ['isbn', 'isbn13', 'isbn-13'],
	pages: ['sayfa', 'sayfa sayisi', 'pages', 'page count', 'number of pages'],
	status: ['durum', 'status', 'exclusive shelf'],
	started: ['baslama', 'started', 'start date', 'date started'],
	finished: ['bitis', 'finished', 'date read', 'end date'],
	link: ['1000kitap', 'link']
};

function csvStatus(v: string): BookStatus {
	const s = foldTr(v.trim());
	if (['okundu', 'read'].includes(s)) return 'read';
	if (['okuyorum', 'reading', 'currently-reading'].includes(s)) return 'reading';
	return 'unread';
}

function csvDate(v: string): Date | null {
	const m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(v.trim());
	return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

/** Kitap listesi CSV'sini okur (`,` `;` ya da sekme ayırıcı; Türkçe ya da İngilizce başlıklar). */
export function parseBooksCsv(text: string): { books: BookInput[]; skipped: number } {
	const body = text.replace(/^\uFEFF/, '');
	const first = body.split(/\r?\n/, 1)[0] ?? '';
	const sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
	const [head = [], ...rows] = splitCsv(body, sep);
	const index: Partial<Record<keyof typeof COLUMNS, number>> = {};
	head.forEach((h, i) => {
		const k = foldTr(h.trim());
		for (const [col, names] of Object.entries(COLUMNS))
			if (names.includes(k) && index[col] === undefined) index[col] = i;
	});
	if (index.title === undefined)
		throw new Error(t('CSV dosyasında "Başlık" (ya da "Title") sütunu bulunamadı.'));
	let skipped = 0;
	const books: BookInput[] = [];
	for (const r of rows) {
		if (r.every((x) => x.trim() === '')) continue;
		const get = (c: keyof typeof COLUMNS) => {
			const v = index[c] === undefined ? '' : (r[index[c]!] ?? '');
			return v.replace(/^'(?=[=+\-@\t\r])/, '');
		};
		const title = get('title').trim().slice(0, 200);
		if (!title) {
			skipped++;
			continue;
		}
		const n = Number(get('pages').trim());
		const isbn = cleanIsbn(get('isbn').replace(/^="?|"$/g, ''));
		books.push({
			title,
			authors: get('authors')
				.split(/[,;]/)
				.map((a) => a.trim())
				.filter(Boolean)
				.slice(0, 10),
			publisher: get('publisher').trim().slice(0, 200),
			isbn: isbn.length <= 13 ? isbn : '',
			pageCount: Number.isInteger(n) && n >= 1 && n <= 20000 ? n : null,
			currentPage: null,
			status: csvStatus(get('status')),
			startedAt: csvDate(get('started')),
			finishedAt: csvDate(get('finished')),
			shelfIds: [],
			link1000kitap: get('link').trim().slice(0, 500),
			coverUrlExternal: '',
			addedAt: null
		});
	}
	return { books, skipped };
}
