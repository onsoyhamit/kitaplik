import { expect, test } from 'vitest';
import { dateToField, diffInput, fieldToDate, parsePages, splitAuthors } from '#lib/books/form.ts';
import type { BookInput } from '#lib/books/model.ts';

const base: BookInput = {
	title: 'Dune',
	authors: ['Frank Herbert'],
	publisher: '',
	isbn: '',
	pageCount: 600,
	currentPage: null,
	status: 'unread',
	startedAt: null,
	finishedAt: null,
	shelfIds: ['r1'],
	link1000kitap: '',
	coverUrlExternal: ''
};

test('tarih alanı yerel gün olarak dönüşür', () => {
	const d = fieldToDate('2026-11-28')!;
	expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 10, 28]);
	expect(dateToField(d)).toBe('2026-11-28');
	expect(fieldToDate('')).toBeNull();
	expect(dateToField(null)).toBe('');
});

test('sayfa ve yazar ayrıştırma', () => {
	expect(parsePages('')).toBeNull();
	expect(parsePages(' 724 ')).toBe(724);
	expect(parsePages('abc')).toBeNaN();
	expect(splitAuthors(' Oğuz Atay,  , Sabahattin Ali ')).toEqual(['Oğuz Atay', 'Sabahattin Ali']);
});

test('diffInput yalnız değişen alanları verir (diziler ve tarihler değerce)', () => {
	expect(diffInput(base, { ...base, authors: ['Frank Herbert'], shelfIds: ['r1'] })).toEqual({});
	const started = new Date(2026, 10, 28);
	expect(
		diffInput(
			{ ...base, startedAt: new Date(started) },
			{ ...base, startedAt: new Date(started), title: 'Dune 2' }
		)
	).toEqual({ title: 'Dune 2' });
	expect(diffInput(base, { ...base, shelfIds: [], pageCount: null })).toEqual({
		shelfIds: [],
		pageCount: null
	});
});
