// Ödünç ve kişiler: gecikme, kişi eşleme ve öneri (saf, Firebase'siz).
import { t } from '#lib/i18n/index.ts';
import { foldTr } from '#lib/books/model.ts';

export interface Person {
	id: string;
	name: string;
	createdAt: Date | null;
}

export interface Loan {
	id: string;
	bookId: string;
	personId: string;
	lentAt: Date;
	dueAt: Date | null;
	returnedAt: Date | null;
	note: string;
	/** 'out': kitabımı verdim · 'in': başkasından aldım. Eski kayıtlarda yoktur ('out'). */
	direction: 'out' | 'in';
	createdAt: Date | null;
	updatedAt: Date | null;
}

export const LOAN_LIMITS = { name: 60, note: 500 } as const;

const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function activeLoanFor(loans: Loan[], bookId: string): Loan | null {
	return loans.find((l) => l.bookId === bookId && !l.returnedAt) ?? null;
}

/** İade tarihi geçmiş mi? Yerel gün olarak: iade günü henüz gecikme değildir. */
export function isOverdue(loan: Loan, now: Date): boolean {
	return !loan.returnedAt && !!loan.dueAt && dayStart(loan.dueAt) < dayStart(now);
}

/** İki tarih arasındaki yerel gün farkı. */
export function daysSince(d: Date, now: Date): number {
	return Math.round((dayStart(now) - dayStart(d)) / 86_400_000);
}

const key = (name: string) => foldTr(name.trim()).replace(/\s+/g, ' ');

export function findPerson(people: Person[], name: string): Person | null {
	const k = key(name);
	if (!k) return null;
	return people.find((p) => key(p.name) === k) ?? null;
}

/** Ada göre başlayan kişiler; en son ödünç verilen önce, sonra alfabetik; en çok 6. */
export function suggestPeople(people: Person[], loans: Loan[], query: string): Person[] {
	const q = key(query);
	const last = new Map<string, number>();
	for (const l of loans) last.set(l.personId, Math.max(last.get(l.personId) ?? 0, l.lentAt.getTime()));
	return people
		.filter((p) => key(p.name).startsWith(q))
		.sort((a, b) => (last.get(b.id) ?? 0) - (last.get(a.id) ?? 0) || a.name.localeCompare(b.name, 'tr'))
		.slice(0, 6);
}

const newestFirst = (a: Loan, b: Loan) => b.lentAt.getTime() - a.lentAt.getTime();

export function loansOfPerson(loans: Loan[], personId: string): Loan[] {
	return loans.filter((l) => l.personId === personId).sort(newestFirst);
}

export function loansOfBook(loans: Loan[], bookId: string): Loan[] {
	return loans.filter((l) => l.bookId === bookId).sort(newestFirst);
}

export function personNameError(name: string, direction: Loan['direction'] = 'out'): string | null {
	const clean = name.trim();
	if (!clean) return direction === 'in' ? t('Kimden aldığını yaz.') : t('Kime verdiğini yaz.');
	if (clean.length > LOAN_LIMITS.name) return t('Ad en fazla 60 karakter olabilir.');
	return null;
}
