// Form alanları ⇄ BookInput dönüşümleri (saf).
import type { Book, BookInput } from './model.ts';

const pad = (n: number) => String(n).padStart(2, '0');

/** Date → "YYYY-MM-DD" (yerel gün). */
export function dateToField(d: Date | null): string {
	return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : '';
}

/** "YYYY-MM-DD" → yerel gün başı; boşsa null. */
export function fieldToDate(s: string): Date | null {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
	return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

/** Boş → null; sayı değilse NaN (doğrulama yakalar). */
export function parsePages(s: string): number | null {
	const t = s.trim();
	return t === '' ? null : Number(t);
}

export function splitAuthors(s: string): string[] {
	return s
		.split(',')
		.map((a) => a.trim())
		.filter(Boolean);
}

export function toInput(b: Book): BookInput {
	return {
		title: b.title,
		authors: [...b.authors],
		publisher: b.publisher,
		isbn: b.isbn,
		pageCount: b.pageCount,
		currentPage: b.currentPage,
		status: b.status,
		startedAt: b.startedAt,
		finishedAt: b.finishedAt,
		shelfIds: [...b.shelfIds],
		link1000kitap: b.link1000kitap,
		coverUrlExternal: b.coverUrlExternal
	};
}

function same(a: unknown, b: unknown): boolean {
	if (a instanceof Date || b instanceof Date)
		return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
	if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => x === b[i]);
	return a === b;
}

/** Düzenlemede yalnız değişen alanlar yazılır (başka cihazın aynı anda değiştirdiği alanlar ezilmesin). */
export function diffInput(before: BookInput, after: BookInput): Partial<BookInput> {
	const out: Record<string, unknown> = {};
	for (const k of Object.keys(after) as (keyof BookInput)[])
		if (!same(before[k], after[k])) out[k] = after[k];
	return out as Partial<BookInput>;
}
