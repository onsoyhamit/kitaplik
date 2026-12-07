import { expect, test } from 'vitest';
import {
	activeLoanFor,
	daysSince,
	findPerson,
	isOverdue,
	loansOfBook,
	loansOfPerson,
	personNameError,
	suggestPeople,
	type Loan,
	type Person
} from '#lib/loans/logic.ts';

let n = 0;
const loan = (p: Partial<Loan> = {}): Loan => ({
	id: `l${++n}`,
	bookId: 'b1',
	personId: 'p1',
	lentAt: new Date(2026, 0, 1),
	dueAt: null,
	returnedAt: null,
	note: '',
	direction: 'out',
	createdAt: null,
	updatedAt: null,
	...p
});
const person = (id: string, name: string): Person => ({ id, name, createdAt: null });

const NOW = new Date(2026, 5, 10, 15, 0);

test('activeLoanFor yalnız iade edilmemiş ödüncü bulur', () => {
	const old = loan({ returnedAt: new Date(2026, 0, 5) });
	const cur = loan({ lentAt: new Date(2026, 1, 1) });
	expect(activeLoanFor([old, cur], 'b1')).toBe(cur);
	expect(activeLoanFor([old], 'b1')).toBeNull();
	expect(activeLoanFor([cur], 'b2')).toBeNull();
});

test('isOverdue yerel güne göre: bugün değil, dün gecikmiş; iade edilmiş hiç', () => {
	expect(isOverdue(loan({ dueAt: new Date(2026, 5, 10, 0, 0) }), NOW)).toBe(false);
	expect(isOverdue(loan({ dueAt: new Date(2026, 5, 10, 23, 59) }), NOW)).toBe(false);
	expect(isOverdue(loan({ dueAt: new Date(2026, 5, 9, 23, 59) }), NOW)).toBe(true);
	expect(isOverdue(loan({ dueAt: new Date(2026, 5, 1), returnedAt: new Date(2026, 5, 9) }), NOW)).toBe(false);
	expect(isOverdue(loan(), NOW)).toBe(false);
});

test('daysSince yerel gün farkı', () => {
	expect(daysSince(new Date(2026, 5, 10, 23, 0), NOW)).toBe(0);
	expect(daysSince(new Date(2026, 5, 9, 23, 59), NOW)).toBe(1);
	expect(daysSince(new Date(2026, 4, 11), NOW)).toBe(30);
});

test('findPerson büyük/küçük harf, boşluk ve Türkçe karakter farkını yok sayar', () => {
	const people = [person('p1', 'Ahmet'), person('p2', 'Işıl')];
	expect(findPerson(people, 'ahmet')?.id).toBe('p1');
	expect(findPerson(people, ' AHMET ')?.id).toBe('p1');
	expect(findPerson(people, 'IŞIL')?.id).toBe('p2');
	expect(findPerson(people, 'isil')?.id).toBe('p2');
	expect(findPerson(people, 'Mehmet')).toBeNull();
	expect(findPerson(people, '  ')).toBeNull();
});

test('suggestPeople önek eşleşir, en son ödünç verilen önce, en çok 6', () => {
	const people = ['Ahmet', 'Ayşe', 'Ali', 'Mehmet', 'Aslı', 'Arda', 'Aydın', 'Alp'].map((x, i) =>
		person(`p${i}`, x)
	);
	const loans = [
		loan({ personId: 'p2', lentAt: new Date(2026, 3, 1) }),
		loan({ personId: 'p1', lentAt: new Date(2026, 4, 1) })
	];
	const s = suggestPeople(people, loans, 'a');
	expect(s).toHaveLength(6);
	expect(s.slice(0, 2).map((p) => p.name)).toEqual(['Ayşe', 'Ali']);
	expect(suggestPeople(people, loans, 'meh').map((p) => p.name)).toEqual(['Mehmet']);
	expect(
		suggestPeople(people, loans, '')
			.slice(0, 2)
			.map((p) => p.name)
	).toEqual(['Ayşe', 'Ali']);
});

test('loansOfPerson / loansOfBook yeniden eskiye', () => {
	const a = loan({ personId: 'p1', bookId: 'b1', lentAt: new Date(2026, 0, 1) });
	const b = loan({ personId: 'p1', bookId: 'b2', lentAt: new Date(2026, 2, 1) });
	const c = loan({ personId: 'p2', bookId: 'b1', lentAt: new Date(2026, 1, 1) });
	expect(loansOfPerson([a, b, c], 'p1').map((l) => l.id)).toEqual([b.id, a.id]);
	expect(loansOfBook([a, b, c], 'b1').map((l) => l.id)).toEqual([c.id, a.id]);
});

test('personNameError', () => {
	expect(personNameError('  ')).toBe('Kime verdiğini yaz.');
	expect(personNameError('a'.repeat(61))).toBe('Ad en fazla 60 karakter olabilir.');
	expect(personNameError('Ahmet')).toBeNull();
});
