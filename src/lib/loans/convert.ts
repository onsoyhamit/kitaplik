// Ödünç ve kişi belgelerini modele çevirir (eksik alanlar varsayılana).
import { date, str } from '#lib/books/convert.ts';
import type { Loan, Person } from './logic.ts';

export function toLoan(id: string, d: Record<string, unknown>): Loan {
	const createdAt = date(d.createdAt);
	return {
		id,
		bookId: str(d.bookId),
		personId: str(d.personId),
		lentAt: date(d.lentAt) ?? createdAt ?? new Date(),
		dueAt: date(d.dueAt),
		returnedAt: date(d.returnedAt),
		note: str(d.note),
		direction: d.direction === 'in' ? 'in' : 'out',
		createdAt,
		updatedAt: date(d.updatedAt)
	};
}

export function toPerson(id: string, d: Record<string, unknown>): Person {
	return { id, name: str(d.name), createdAt: date(d.createdAt) };
}
