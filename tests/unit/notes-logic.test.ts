import { expect, test } from 'vitest';
import { noteInputError, searchNotes, sortNotes, type Note } from '#lib/notes/logic.ts';
import type { Book } from '#lib/books/model.ts';

let n = 0;
const note = (p: Partial<Note> = {}): Note => ({
	id: `n${++n}`,
	bookId: 'b1',
	text: '',
	page: null,
	photoPaths: [],
	photoUrls: [],
	createdAt: new Date(2026, 0, n),
	updatedAt: null,
	...p
});

const book = (p: Partial<Book>): Book => ({
	id: 'b1',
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
	createdAt: null,
	updatedAt: null,
	deletedAt: null,
	...p
});

test('sortNotes: sayfalılar sayfaya göre, sonra sayfasızlar yeniden eskiye', () => {
	const a = note({ page: 90 });
	const b = note({ page: 12 });
	const c = note({ createdAt: new Date(2026, 1, 1) });
	const d = note({ createdAt: new Date(2026, 2, 1) });
	expect(sortNotes([a, c, b, d]).map((x) => x.id)).toEqual([b.id, a.id, d.id, c.id]);
});

test('searchNotes metinde, kitap adında ve yazarda Türkçe duyarsız arar; çöptekini atlar', () => {
	const books = [
		book({ id: 'b1', title: 'Huzur', authors: ['Ahmet Hamdi Tanpınar'] }),
		book({ id: 'b2', title: 'Dune', deletedAt: new Date() })
	];
	const n1 = note({ bookId: 'b1', text: 'Işık İstanbul üzerine düşüyordu', createdAt: new Date(2026, 0, 2) });
	const n2 = note({ bookId: 'b1', text: 'Mümtaz ve Nuran', createdAt: new Date(2026, 0, 3) });
	const n3 = note({ bookId: 'b2', text: 'ışık', createdAt: new Date(2026, 0, 4) });
	const n4 = note({ bookId: 'yok', text: 'ışık' });
	expect(searchNotes([n1, n2, n3, n4], books, 'ISIK istanbul').map((r) => r.note.id)).toEqual([n1.id]);
	expect(searchNotes([n1, n2, n3], books, 'tanpinar').map((r) => r.note.id)).toEqual([n2.id, n1.id]);
	expect(searchNotes([n1, n2, n3], books, '  ').map((r) => r.note.id)).toEqual([n2.id, n1.id]);
	expect(searchNotes([n1], books, 'huzur')[0].book.title).toBe('Huzur');
});

test('noteInputError', () => {
	expect(noteInputError('  ', null, null, 0).text).toBe('Notu yaz ya da fotoğraf ekle.');
	expect(noteInputError('  ', null, null, 1).text).toBeUndefined();
	expect(noteInputError('a'.repeat(5001), null, null, 0).text).toBe('Not en fazla 5.000 karakter olabilir.');
	expect(noteInputError('x', 0, null, 0).page).toBe('Sayfa 1 ile 20.000 arasında olmalı.');
	expect(noteInputError('x', 1.5, null, 0).page).toBe('Sayfa 1 ile 20.000 arasında olmalı.');
	expect(noteInputError('x', 301, 300, 0).page).toBe('Sayfa, kitabın sayfa sayısından büyük olamaz.');
	expect(noteInputError('x', 300, 300, 0)).toEqual({});
});
