// İstatistik sayfasının sayıları (1.x'teki sayfa). Saf; çöptekiler sayılmaz.
import { t } from '#lib/i18n/index.ts';
import { addedDate, statusCounts, type Book } from './model.ts';
import type { Loan } from '#lib/loans/logic.ts';

const MONTHS = [
	t('Oca'),
	t('Şub'),
	t('Mar'),
	t('Nis'),
	t('May'),
	t('Haz'),
	t('Tem'),
	t('Ağu'),
	t('Eyl'),
	t('Eki'),
	t('Kas'),
	t('Ara')
];

export function libraryStats(books: Book[], loans: Loan[], noteBookIds: Set<string>, now: Date) {
	const live = books.filter((b) => !b.deletedAt);
	const c = statusCounts(live);
	const added = live.map((b) => addedDate(b) ?? now);
	const month = (d: Date) => d.getFullYear() * 12 + d.getMonth();
	const active = loans.filter((l) => !l.returnedAt);
	const past = loans.filter((l) => l.returnedAt);
	const count = (list: Loan[], d: Loan['direction']) => list.filter((l) => l.direction === d).length;
	return {
		total: c.all,
		read: c.read,
		reading: c.reading,
		unread: c.unread,
		readPercent: c.all ? Math.round((c.read / c.all) * 100) : 0,
		lentOut: count(active, 'out'),
		borrowed: count(active, 'in'),
		pastOut: count(past, 'out'),
		pastIn: count(past, 'in'),
		addedThisYear: added.filter((d) => d.getFullYear() === now.getFullYear()).length,
		addedThisMonth: added.filter((d) => month(d) === month(now)).length,
		withNotes: live.filter((b) => noteBookIds.has(b.id)).length,
		months: Array.from({ length: 6 }, (_, i) => {
			const m = month(now) - 5 + i;
			return { label: MONTHS[m % 12], count: added.filter((d) => month(d) === m).length };
		})
	};
}
