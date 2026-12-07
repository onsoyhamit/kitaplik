import { expect, test } from 'vitest';
import { isValidIsbn, normalizeIsbn, validateBookInput } from '#lib/books/validate.ts';
import type { BookInput } from '#lib/books/model.ts';

const input = (p: Partial<BookInput> = {}): BookInput => ({
	title: 'Tutunamayanlar',
	authors: ['Oğuz Atay'],
	publisher: 'İletişim',
	isbn: '',
	pageCount: 724,
	currentPage: null,
	status: 'unread',
	startedAt: null,
	finishedAt: null,
	shelfIds: [],
	link1000kitap: '',
	coverUrlExternal: '',
	addedAt: null,
	...p
});

const errorsOf = (p: Partial<BookInput>) => {
	const r = validateBookInput(input(p));
	return r.ok ? {} : r.errors;
};

test('ISBN normalize edilir ve sağlama toplamı denetlenir', () => {
	expect(normalizeIsbn(' 978-975-470 000-8 ')).toBe('9789754700008');
	expect(normalizeIsbn('030640615x')).toBe('030640615X');
	expect(isValidIsbn('9789754700008')).toBe(true);
	expect(isValidIsbn('9789754700005')).toBe(false);
	expect(isValidIsbn('0306406152')).toBe(true);
	expect(isValidIsbn('0306406153')).toBe(false);
	expect(isValidIsbn('080442957X')).toBe(true);
	expect(isValidIsbn('12345')).toBe(false);
});

test('hata mesajları', () => {
	expect(errorsOf({ title: '  ' }).title).toBe('Kitabın adını yaz.');
	expect(errorsOf({ title: 'a'.repeat(201) }).title).toBe('Kitap adı en fazla 200 karakter olabilir.');
	expect(errorsOf({ isbn: '9789754700005' }).isbn).toBe('ISBN geçerli görünmüyor.');
	expect(errorsOf({ pageCount: 0 }).pageCount).toBe('Sayfa sayısı 1 ile 20.000 arasında olmalı.');
	expect(errorsOf({ pageCount: 20001 }).pageCount).toBe('Sayfa sayısı 1 ile 20.000 arasında olmalı.');
	expect(errorsOf({ status: 'reading', pageCount: 100, currentPage: 101 }).currentPage).toBe(
		'Kaldığın sayfa, sayfa sayısından büyük olamaz.'
	);
	expect(errorsOf({ link1000kitap: 'https://example.com/x' }).link1000kitap).toBe(
		'1000Kitap bağlantısı https://1000kitap.com/ ile başlamalı.'
	);
	expect(
		errorsOf({ status: 'read', startedAt: new Date(2026, 5, 2), finishedAt: new Date(2026, 5, 1) }).finishedAt
	).toBe('Bitiş tarihi başlangıçtan önce olamaz.');
	expect(errorsOf({ authors: Array.from({ length: 11 }, (_, i) => `Yazar ${i}`) }).authors).toBe(
		'En fazla 10 yazar eklenebilir.'
	);
});

test('başarılı girdi temizlenmiş döner', () => {
	const r = validateBookInput(
		input({
			title: '  Dune ',
			authors: [' Frank Herbert ', '  '],
			isbn: '978-975-470-000-8',
			publisher: ' Ithaki '
		})
	);
	expect(r.ok).toBe(true);
	if (!r.ok) return;
	expect(r.data.title).toBe('Dune');
	expect(r.data.authors).toEqual(['Frank Herbert']);
	expect(r.data.isbn).toBe('9789754700008');
	expect(r.data.publisher).toBe('Ithaki');
});

test('formda görünmeyen alanlar kaydı engellemez', () => {
	// Okundu kitapta eski kaldığın sayfa, düzeltilen sayfa sayısından büyük kalabilir.
	expect(errorsOf({ status: 'read', pageCount: 300, currentPage: 350 }).currentPage).toBeUndefined();
	// Yeniden okunan kitapta eski bitiş tarihi yeni başlangıçtan önce kalır.
	expect(
		errorsOf({ status: 'reading', startedAt: new Date(2026, 5, 2), finishedAt: new Date(2026, 2, 1) })
			.finishedAt
	).toBeUndefined();
});
