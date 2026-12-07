// Eksik kapak / ISBN bulma (1.x "Veriler" araçları). Saf: arama, kaydetme ve bekleme dışarıdan verilir.
import { foldTr, type Book } from '#lib/books/model.ts';
import type { CatalogHit } from './lookup.ts';

export type FillKind = 'cover' | 'isbn';
type Wanted = Pick<Book, 'title' | 'authors'>;

const words = (s: string): string[] => foldTr(s).match(/[\p{L}\p{N}]+/gu) ?? [];
const norm = (s: string) => words(s).join(' ');

/** Adı aynı olan (ve kitapta yazar varsa soyadı tutan) ilk sonuç; emin değilsek null. */
export function matchHit(book: Wanted, hits: CatalogHit[]): CatalogHit | null {
	const title = norm(book.title);
	const surname = words(book.authors[0] ?? '').at(-1);
	return (
		hits.find((h) => {
			if (norm(h.title) !== title) return false;
			return !surname || h.authors.some((a) => words(a).includes(surname));
		}) ?? null
	);
}

export function isMissing(b: Book, kind: FillKind): boolean {
	if (b.deletedAt) return false;
	return kind === 'isbn' ? !b.isbn : !b.coverUrlExternal && !b.coverThumbUrl && !b.coverPath;
}

export interface FillProgress {
	total: number;
	done: number;
	found: number;
}

export async function fillMissing(
	books: Book[],
	kind: FillKind,
	io: {
		search: (query: string) => Promise<CatalogHit[]>;
		save: (id: string, patch: { isbn: string } | { coverUrlExternal: string }) => Promise<void>;
		stopped: () => boolean;
		progress: (p: FillProgress) => void;
		/** Katalog hız sınırına takılmamak için iki arama arası bekleme. */
		pause: () => Promise<void>;
	}
): Promise<FillProgress> {
	const list = books.filter((b) => isMissing(b, kind));
	const p = { total: list.length, done: 0, found: 0 };
	for (const b of list) {
		if (io.stopped()) break;
		try {
			const hits = await io.search([b.title, b.authors[0]].filter(Boolean).join(' '));
			const usable = hits.filter((h) => (kind === 'isbn' ? h.isbn : h.coverUrl));
			const hit = matchHit(b, usable);
			if (hit) {
				await io.save(b.id, kind === 'isbn' ? { isbn: hit.isbn } : { coverUrlExternal: hit.coverUrl });
				p.found++;
			}
		} catch (e) {
			console.warn('Kitap bilgisi aranamadı.', e);
		}
		p.done++;
		io.progress({ ...p });
		if (p.done < p.total && !io.stopped()) await io.pause();
	}
	return p;
}
