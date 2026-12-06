import { expect, test } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import { toBook } from '#lib/books/convert.ts';

test('Timestamp alanları Date olur, null kalır', () => {
	const at = new Date(2026, 10, 28, 9, 30);
	const b = toBook('b1', {
		title: 'Dune',
		authors: ['Frank Herbert'],
		status: 'reading',
		shelfIds: ['r1'],
		startedAt: Timestamp.fromDate(at),
		finishedAt: null,
		createdAt: Timestamp.fromDate(at),
		updatedAt: Timestamp.fromDate(at),
		deletedAt: null
	});
	expect(b.id).toBe('b1');
	expect(b.startedAt).toEqual(at);
	expect(b.createdAt).toEqual(at);
	expect(b.finishedAt).toBeNull();
	expect(b.deletedAt).toBeNull();
});

test('eksik isteğe bağlı alanlar varsayılana döner; bekleyen sunucu zamanı null', () => {
	const b = toBook('b2', { title: 'X', status: 'bilinmeyen', createdAt: null });
	expect(b).toMatchObject({
		authors: [],
		publisher: '',
		isbn: '',
		pageCount: null,
		currentPage: null,
		status: 'unread',
		shelfIds: [],
		link1000kitap: '',
		coverPath: '',
		coverThumbUrl: '',
		coverFullUrl: '',
		coverUrlExternal: '',
		createdAt: null,
		updatedAt: null,
		deletedAt: null
	});
});
