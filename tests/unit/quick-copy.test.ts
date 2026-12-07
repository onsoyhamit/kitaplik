import { expect, test } from 'vitest';
import { clearQuickCopies, readQuickCopy, saveQuickCopy } from '#lib/books/quick-copy.ts';
import type { Book } from '#lib/books/model.ts';

const mem = () => {
	const m = new Map<string, string>();
	return {
		getItem: (k: string) => m.get(k) ?? null,
		setItem: (k: string, v: string) => void m.set(k, v),
		removeItem: (k: string) => void m.delete(k),
		key: (i: number) => [...m.keys()][i] ?? null,
		get length() {
			return m.size;
		}
	};
};

const book: Book = {
	id: 'b1',
	title: 'Dune',
	authors: ['Frank Herbert'],
	publisher: '',
	isbn: '',
	pageCount: 600,
	currentPage: 12,
	status: 'reading',
	startedAt: new Date('2026-11-01T10:00:00Z'),
	finishedAt: null,
	shelfIds: [],
	link1000kitap: '',
	coverPath: '',
	coverThumbUrl: '',
	coverFullUrl: '',
	coverUrlExternal: '',
	createdAt: new Date('2026-10-01T10:00:00Z'),
	updatedAt: null,
	deletedAt: null,
	addedAt: null
};

test('kaydedilen kopya tarihleriyle geri okunur; başka kullanıcıya görünmez', () => {
	const s = mem();
	saveQuickCopy(s, 'u1', [book]);
	expect(readQuickCopy(s, 'u1')).toEqual([book]);
	expect(readQuickCopy(s, 'u2')).toBeNull();
});

test('clearQuickCopies bütün kullanıcıların kopyasını siler, başka anahtara dokunmaz', () => {
	const s = mem();
	saveQuickCopy(s, 'u1', [book]);
	saveQuickCopy(s, 'u2', [book]);
	s.setItem('kitapligim.settings', '{}');
	clearQuickCopies(s);
	expect(readQuickCopy(s, 'u1')).toBeNull();
	expect(readQuickCopy(s, 'u2')).toBeNull();
	expect(s.getItem('kitapligim.settings')).toBe('{}');
});

test('bozuk kopya yok sayılır', () => {
	const s = mem();
	s.setItem('kitapligim.books.u1', '{bozuk');
	expect(readQuickCopy(s, 'u1')).toBeNull();
});
