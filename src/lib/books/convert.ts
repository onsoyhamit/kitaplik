// Firestore belgesini uygulama modeline çevirir: eksik alanlar varsayılana, Timestamp'ler Date'e.
import type { Book, BookStatus } from './model.ts';

const STATUSES: readonly BookStatus[] = ['unread', 'reading', 'read'];

export function date(v: unknown): Date | null {
	return v && typeof (v as { toDate?: unknown }).toDate === 'function'
		? (v as { toDate(): Date }).toDate()
		: null;
}
export const str = (v: unknown) => (typeof v === 'string' ? v : '');
export const num = (v: unknown) => (typeof v === 'number' ? v : null);
export const strs = (v: unknown) =>
	Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];

export function toBook(id: string, d: Record<string, unknown>): Book {
	return {
		id,
		title: str(d.title),
		authors: strs(d.authors),
		publisher: str(d.publisher),
		isbn: str(d.isbn),
		pageCount: num(d.pageCount),
		currentPage: num(d.currentPage),
		status: STATUSES.includes(d.status as BookStatus) ? (d.status as BookStatus) : 'unread',
		startedAt: date(d.startedAt),
		finishedAt: date(d.finishedAt),
		shelfIds: strs(d.shelfIds),
		link1000kitap: str(d.link1000kitap),
		coverPath: str(d.coverPath),
		coverThumbUrl: str(d.coverThumbUrl),
		coverFullUrl: str(d.coverFullUrl),
		coverUrlExternal: str(d.coverUrlExternal),
		addedAt: date(d.addedAt),
		createdAt: date(d.createdAt),
		updatedAt: date(d.updatedAt),
		deletedAt: date(d.deletedAt)
	};
}
