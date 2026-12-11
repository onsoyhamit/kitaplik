// Notlar: sıralama, arama ve doğrulama (saf, Firebase'siz).
import { t } from '#lib/i18n/index.ts';
import { foldTr, type Book } from '#lib/books/model.ts';

export interface Note {
	id: string;
	bookId: string;
	text: string;
	page: number | null;
	photoPaths: string[];
	photoUrls: string[];
	createdAt: Date | null;
	updatedAt: Date | null;
}

export const NOTE_LIMITS = { text: 5000, pages: 20_000, photos: 6 } as const;

const time = (d: Date | null) => d?.getTime() ?? Number.MAX_SAFE_INTEGER; // yazılmakta olan en yeni sayılır

/** Sayfası olanlar sayfaya göre artan, sonra sayfasızlar yeniden eskiye. */
export function sortNotes(notes: Note[]): Note[] {
	return [...notes].sort((a, b) => {
		if (a.page !== null && b.page !== null) return a.page - b.page || time(a.createdAt) - time(b.createdAt);
		if (a.page !== null) return -1;
		if (b.page !== null) return 1;
		return time(b.createdAt) - time(a.createdAt);
	});
}

/** Bütün notlarda arama: not metni, kitap adı ve yazarlar; çöpteki kitapların notları hariç. */
export function searchNotes(notes: Note[], books: Book[], query: string): { note: Note; book: Book }[] {
	const live = new Map(books.filter((b) => !b.deletedAt).map((b) => [b.id, b]));
	const words = foldTr(query).split(/\s+/).filter(Boolean);
	const out: { note: Note; book: Book }[] = [];
	for (const note of notes) {
		const book = live.get(note.bookId);
		if (!book) continue;
		if (words.length) {
			const hay = foldTr(`${note.text} ${book.title} ${book.authors.join(' ')}`);
			if (!words.every((w) => hay.includes(w))) continue;
		}
		out.push({ note, book });
	}
	return out.sort((a, b) => time(b.note.createdAt) - time(a.note.createdAt));
}

export function noteInputError(
	text: string,
	page: number | null,
	pageCount: number | null,
	photoCount: number
): { text?: string; page?: string } {
	const e: { text?: string; page?: string } = {};
	if (!text.trim() && photoCount === 0) e.text = t('Notu yaz ya da fotoğraf ekle.');
	else if (text.length > NOTE_LIMITS.text) e.text = t('Not en fazla 5.000 karakter olabilir.');
	if (page !== null) {
		if (!Number.isInteger(page) || page < 1 || page > NOTE_LIMITS.pages)
			e.page = t('Sayfa 1 ile 20.000 arasında olmalı.');
		else if (pageCount !== null && page > pageCount)
			e.page = t('Sayfa, kitabın sayfa sayısından büyük olamaz.');
	}
	return e;
}
