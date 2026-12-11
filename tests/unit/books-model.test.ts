import { expect, test } from 'vitest';
import {
	filterBooks,
	findByIsbn,
	foldTr,
	isPurgeDue,
	matchesQuery,
	sortBooks,
	statusCounts,
	statusPatch,
	trashDaysLeft,
	type Book
} from '#lib/books/model.ts';

const DAY = 86_400_000;
let n = 0;
function book(p: Partial<Book> = {}): Book {
	return {
		id: `b${++n}`,
		title: 'Kitap',
		authors: [],
		publisher: '',
		isbn: '',
		pageCount: null,
		currentPage: null,
		status: 'unread',
		startedAt: null,
		finishedAt: null,
		shelfIds: [],
		link1000kitap: '',
		coverPath: '',
		coverThumbUrl: '',
		coverFullUrl: '',
		coverUrlExternal: '',
		addedAt: null,
		createdAt: new Date(2026, 0, 1),
		updatedAt: null,
		deletedAt: null,
		...p
	};
}

test('foldTr Türkçe harfleri ve şapkaları sadeleştirir', () => {
	expect(foldTr('İSTANBUL')).toBe('istanbul');
	expect(foldTr('ılık')).toBe('ilik');
	expect(foldTr('Çalıkuşu')).toBe('calikusu');
	expect(foldTr('Âşık')).toBe('asik');
	expect(foldTr('ĞÜÖŞ')).toBe('guos');
});

test('matchesQuery başlık, yazar ve ISBN üzerinde kelime kelime arar', () => {
	const kurk = book({ title: 'Kürk Mantolu Madonna', authors: ['Sabahattin Ali'], isbn: '9789754700008' });
	for (const q of ['kurk', 'KÜRK', 'madonna kurk', 'sabahattin', '978-975-470-000-8', '9789754700008', ''])
		expect(matchesQuery(kurk, q), q).toBe(true);
	expect(matchesQuery(kurk, 'dune')).toBe(false);
});

test('filterBooks çöptekileri hep dışarıda bırakır, durum ve rafa göre süzer', () => {
	const a = book({ status: 'reading', shelfIds: ['roman'] });
	const b = book({ status: 'read' });
	const c = book({ status: 'reading', deletedAt: new Date() });
	expect(filterBooks([a, b, c], { query: '', status: 'all', shelfId: null })).toEqual([a, b]);
	expect(filterBooks([a, b, c], { query: '', status: 'reading', shelfId: null })).toEqual([a]);
	expect(filterBooks([a, b, c], { query: '', status: 'all', shelfId: 'roman' })).toEqual([a]);
});

test('sortBooks: son eklenen (bekleyen en üstte), ada ve yazara göre Türkçe sıra', () => {
	const eski = book({ title: 'Eski', createdAt: new Date(2026, 0, 1) });
	const yeni = book({ title: 'Yeni', createdAt: new Date(2026, 5, 1) });
	const bekleyen = book({ title: 'Bekleyen', createdAt: null });
	expect(sortBooks([eski, yeni, bekleyen], 'added').map((b) => b.title)).toEqual([
		'Bekleyen',
		'Yeni',
		'Eski'
	]);

	const titles = ['Çalıkuşu', 'Oblomov', 'Cevdet Bey', 'Ölü Canlar'].map((t) => book({ title: t }));
	expect(sortBooks(titles, 'title').map((b) => b.title)).toEqual([
		'Cevdet Bey',
		'Çalıkuşu',
		'Oblomov',
		'Ölü Canlar'
	]);

	const by = [book({ authors: ['Şule'] }), book({ authors: [] }), book({ authors: ['Sait'] })];
	expect(sortBooks(by, 'author').map((b) => b.authors[0] ?? '-')).toEqual(['Sait', 'Şule', '-']);
});

test('statusCounts çöptekileri saymaz', () => {
	const list = [
		book(),
		book({ status: 'reading' }),
		book({ status: 'read' }),
		book({ deletedAt: new Date() })
	];
	expect(statusCounts(list)).toEqual({ all: 3, unread: 1, reading: 1, read: 1 });
});

test('statusPatch tarihleri yalnız boşsa doldurur, okunmadı tarihleri silmez', () => {
	const now = new Date(2026, 11, 6);
	const before = new Date(2026, 10, 1);
	expect(statusPatch({ status: 'unread', startedAt: null, finishedAt: null }, 'reading', now)).toEqual({
		status: 'reading',
		startedAt: now
	});
	expect(statusPatch({ status: 'unread', startedAt: before, finishedAt: null }, 'reading', now)).toEqual({
		status: 'reading'
	});
	expect(statusPatch({ status: 'reading', startedAt: before, finishedAt: null }, 'read', now)).toEqual({
		status: 'read',
		finishedAt: now
	});
	expect(statusPatch({ status: 'read', startedAt: before, finishedAt: now }, 'unread', now)).toEqual({
		status: 'unread'
	});
});

test('isPurgeDue 30 günde, trashDaysLeft 0 altına inmez', () => {
	const now = new Date(2026, 11, 6);
	expect(isPurgeDue(new Date(now.getTime() - 30 * DAY + 3_600_000), now)).toBe(false);
	expect(isPurgeDue(new Date(now.getTime() - 30 * DAY), now)).toBe(true);
	expect(isPurgeDue(null, now)).toBe(false);
	expect(trashDaysLeft(now, now)).toBe(30);
	expect(trashDaysLeft(new Date(now.getTime() - 29.5 * DAY), now)).toBe(1);
	expect(trashDaysLeft(new Date(now.getTime() - 40 * DAY), now)).toBe(0);
});

test('findByIsbn 10/13 biçimini eşler, çöptekini bulmaz', () => {
	const a = book({ isbn: '0-306-40615-2' });
	const t = book({ isbn: '9780804429573', deletedAt: new Date() });
	const list = [book(), a, t];
	expect(findByIsbn(list, '9780306406157')).toBe(a);
	expect(findByIsbn(list, '080442957X')).toBeNull();
	expect(findByIsbn(list, '')).toBeNull();
});

test('arama, verilen not metinlerinde de bakar (Türkçe duyarsız, kelimeler alanlara dağılabilir)', () => {
	const a = book({ title: 'Dune' });
	const b = book({ title: 'Emma' });
	const notes = new Map([[a.id, foldTr('Çöl gezegeni ve IŞIK')]]);
	const find = (query: string) => filterBooks([a, b], { query, status: 'all', shelfId: null }, notes);
	expect(find('çöl')).toEqual([a]);
	expect(find('dune ışık')).toEqual([a]);
	expect(find('orman')).toEqual([]);
	expect(filterBooks([a, b], { query: 'çöl', status: 'all', shelfId: null })).toEqual([]);
});
