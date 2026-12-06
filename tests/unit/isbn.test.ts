import { expect, test } from 'vitest';
import { cleanIsbn, isValidIsbn, toIsbn13, isbnFromBarcode, sameIsbn } from '#lib/catalog/isbn.ts';

test('cleanIsbn yalnız rakam ve sondaki X kalır', () => {
	expect(cleanIsbn(' 978-0-306-40615-7 ')).toBe('9780306406157');
	expect(cleanIsbn('0-8044-2957-x')).toBe('080442957X');
	expect(cleanIsbn('ISBN: 0 306 40615 2')).toBe('0306406152');
});

test('isValidIsbn sağlamayı denetler', () => {
	expect(isValidIsbn('978-0-306-40615-7')).toBe(true);
	expect(isValidIsbn('9780306406158')).toBe(false);
	expect(isValidIsbn('0-306-40615-2')).toBe(true);
	expect(isValidIsbn('0306406153')).toBe(false);
	expect(isValidIsbn('080442957X')).toBe(true);
	expect(isValidIsbn('12345')).toBe(false);
	expect(isValidIsbn('')).toBe(false);
});

test('toIsbn13 ISBN-10u çevirir, geçersizde null', () => {
	expect(toIsbn13('0306406152')).toBe('9780306406157');
	expect(toIsbn13('978-0-306-40615-7')).toBe('9780306406157');
	expect(toIsbn13('080442957X')).toBe('9780804429573');
	expect(toIsbn13('0306406153')).toBeNull();
});

test('isbnFromBarcode yalnız 978/979 kitap barkodlarını kabul eder', () => {
	expect(isbnFromBarcode('9780306406157')).toBe('9780306406157');
	expect(isbnFromBarcode('8690000000000')).toBeNull();
	expect(isbnFromBarcode('9780306406158')).toBeNull();
	expect(isbnFromBarcode('0306406152')).toBeNull();
});

test('sameIsbn 10 ve 13 biçimlerini eşler', () => {
	expect(sameIsbn('0306406152', '978-0-306-40615-7')).toBe(true);
	expect(sameIsbn('9780306406157', '9780306406157')).toBe(true);
	expect(sameIsbn('0306406152', '9780804429573')).toBe(false);
	expect(sameIsbn('', '')).toBe(false);
	expect(sameIsbn('12345', '12-345')).toBe(true);
	expect(sameIsbn('12345', '')).toBe(false);
});
