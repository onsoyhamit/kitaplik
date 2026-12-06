import { expect, test } from 'vitest';
import { nextOrder, shelfNameError, sortShelves, swapTarget } from '#lib/books/shelves-logic.ts';

const s = (id: string, order: number) => ({ id, name: id, order });

test('nextOrder: boşta 0, değilse en büyük + 1', () => {
	expect(nextOrder([])).toBe(0);
	expect(nextOrder([s('a', 3), s('b', 7), s('c', 1)])).toBe(8);
});

test('sortShelves order sırasına, eşitse ada göre dizer', () => {
	expect(sortShelves([s('b', 2), s('a', 2), s('c', 0)]).map((x) => x.id)).toEqual(['c', 'a', 'b']);
});

test('swapTarget yukarı/aşağı komşuyu verir, uçta null', () => {
	const list = [s('a', 0), s('b', 1), s('c', 2)];
	expect(swapTarget(list, 'b', -1)?.id).toBe('a');
	expect(swapTarget(list, 'b', 1)?.id).toBe('c');
	expect(swapTarget(list, 'a', -1)).toBeNull();
	expect(swapTarget(list, 'c', 1)).toBeNull();
});

test('raf adı doğrulama', () => {
	expect(shelfNameError('  ')).toBe('Rafın adını yaz.');
	expect(shelfNameError('x'.repeat(41))).toBe('Raf adı en fazla 40 karakter olabilir.');
	expect(shelfNameError(' Roman ')).toBeUndefined();
});
