import { expect, test } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import { toNote } from '#lib/notes/convert.ts';
import { toLoan, toPerson } from '#lib/loans/convert.ts';

const at = new Date(2026, 10, 28, 9, 30);

test('toNote alanları dönüştürür, eksikleri varsayılana çeker', () => {
	expect(
		toNote('n1', {
			bookId: 'b1',
			text: 'x',
			page: 12,
			photoPaths: ['a', 3],
			createdAt: Timestamp.fromDate(at)
		})
	).toEqual({
		id: 'n1',
		bookId: 'b1',
		text: 'x',
		page: 12,
		photoPaths: ['a'],
		photoUrls: [],
		createdAt: at,
		updatedAt: null
	});
});

test('toLoan: lentAt yoksa createdAt; isteğe bağlı tarihler null', () => {
	const l = toLoan('l1', { bookId: 'b1', personId: 'p1', createdAt: Timestamp.fromDate(at), dueAt: null });
	expect(l).toMatchObject({
		id: 'l1',
		bookId: 'b1',
		personId: 'p1',
		lentAt: at,
		dueAt: null,
		returnedAt: null,
		note: ''
	});
	expect(
		toLoan('l2', { lentAt: Timestamp.fromDate(at), returnedAt: Timestamp.fromDate(at) }).returnedAt
	).toEqual(at);
});

test('toPerson', () => {
	expect(toPerson('p1', { name: 'Ahmet' })).toEqual({ id: 'p1', name: 'Ahmet', createdAt: null });
});
