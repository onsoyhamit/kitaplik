// Not belgesini modele çevirir (eksik alanlar varsayılana).
import { date, num, str, strs } from '#lib/books/convert.ts';
import type { Note } from './logic.ts';

export function toNote(id: string, d: Record<string, unknown>): Note {
	return {
		id,
		bookId: str(d.bookId),
		text: str(d.text),
		page: num(d.page),
		photoPaths: strs(d.photoPaths),
		photoUrls: strs(d.photoUrls),
		createdAt: date(d.createdAt),
		updatedAt: date(d.updatedAt)
	};
}
