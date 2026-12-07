import { expect, test } from 'vitest';
import {
	dateToField,
	diffInput,
	fieldToDate,
	formToInput,
	parsePages,
	splitAuthors,
	type FormFields
} from '#lib/books/form.ts';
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
	coverUrlExternal: '',
	addedAt: null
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

const fields = (p: Partial<FormFields> = {}): FormFields => ({
	title: 'Dune',
	authors: 'Frank Herbert',
	publisher: '',
	isbn: '',
	pageCount: '600',
	currentPage: '',
	status: 'unread',
	startedAt: '',
	finishedAt: '',
	shelfIds: ['r1'],
	link: '',
	addedAt: '',
	...p
});

test('formToInput gizli tarihleri ve sayfayı korur (yeniden okunan kitap)', () => {
	const init: BookInput = {
		...base,
		status: 'reading',
		currentPage: 40,
		startedAt: new Date(2026, 4, 5, 14, 33),
		finishedAt: new Date(2026, 2, 1, 9, 10)
	};
	const out = formToInput(
		fields({ status: 'reading', currentPage: '40', startedAt: '2026-05-05', title: 'Dune!' }),
		init
	);
	expect(out.finishedAt).toBe(init.finishedAt);
	expect(diffInput(init, out)).toEqual({ title: 'Dune!' });
});

test('formToInput değişmeyen tarihin saatini korur, değişeni gün başı yazar', () => {
	const init: BookInput = {
		...base,
		status: 'read',
		startedAt: new Date(2026, 4, 5, 14, 33),
		finishedAt: new Date(2026, 5, 1, 8, 0)
	};
	const out = formToInput(
		fields({ status: 'read', startedAt: '2026-05-05', finishedAt: '2026-06-02' }),
		init
	);
	expect(diffInput(init, out)).toEqual({ finishedAt: new Date(2026, 5, 2) });
});

test('formToInput okunmadı kitapta gizli tarihleri ve sayfayı silmez', () => {
	const init: BookInput = { ...base, currentPage: 350, startedAt: new Date(2026, 0, 2, 10) };
	const out = formToInput(fields({ pageCount: '300' }), init);
	expect(out.startedAt).toBe(init.startedAt);
	expect(out.currentPage).toBe(350);
});

test('formToInput yeni kitapta (init yok) alanları ayrıştırır', () => {
	const out = formToInput(fields({ status: 'reading', currentPage: '12', startedAt: '2026-01-03' }));
	expect(out).toMatchObject({
		authors: ['Frank Herbert'],
		pageCount: 600,
		currentPage: 12,
		startedAt: new Date(2026, 0, 3),
		finishedAt: null
	});
});
