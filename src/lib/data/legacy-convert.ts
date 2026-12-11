// 1.x kitaplık belgesini (users/{uid}/library/main) 2.0 kayıtlarına çevirir (saf, Firebase'siz).
// Kimlikler eski veriden türetilir: iki cihaz aynı anda çevirse de aynı belgeler yazılır.
import type { Book } from '#lib/books/model.ts';
import { cleanIsbn } from '#lib/catalog/isbn.ts';
import { foldTr } from '#lib/books/model.ts';
import { NOTE_LIMITS, type Note } from '#lib/notes/logic.ts';
import { LOAN_LIMITS, type Loan, type Person } from '#lib/loans/logic.ts';
import type { BackupData, BackupShelf } from './backup.ts';

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v);
const objects = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter(isObj) : []);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const date = (v: unknown): Date | null => (typeof v === 'number' && v > 0 && v < 8.6e15 ? new Date(v) : null);
const prefixed = (v: unknown, prefix: string, max: number) => {
	const s = str(v, max);
	return s.startsWith(prefix) ? s : '';
};
const ID_OK = /^[A-Za-z0-9_-]{1,60}$/;
/** Tarihi olmayan eski kayıt için sabit tarih (her cevirmede aynı). */
const EPOCH = new Date(2020, 0, 1);

function uniqueId(wanted: unknown, fallback: string, used: Set<string>): string {
	let id = typeof wanted === 'string' && ID_OK.test(wanted) ? wanted : fallback;
	while (used.has(id)) id = `${id.slice(0, 55)}-2`;
	used.add(id);
	return id;
}

export function convertLegacy(doc: unknown, now: Date): { data: BackupData; name: string } {
	const root = isObj(doc) ? doc : {};
	const set = isObj(root.set) ? root.set : {};
	const past = (d: Date | null) => (d && d <= now ? d : EPOCH);

	const shelfIds = new Set<string>();
	const shelves: BackupShelf[] = [];
	for (const s of objects(set.sh)) {
		const name = str(s.name, 40);
		if (!name) continue;
		const id = uniqueId(s.id, `v1s${shelves.length}`, shelfIds);
		shelves.push({ id, name, order: shelves.length, createdAt: EPOCH });
	}
	const assigned = isObj(set.sa) ? set.sa : {};

	const people = new Map<string, Person>();
	const personId = (name: string, at: Date): string => {
		const key = foldTr(name).replace(/\s+/g, ' ');
		let p = people.get(key);
		if (!p) people.set(key, (p = { id: `v1p${people.size}`, name, createdAt: past(at) }));
		return p.id;
	};
	const loans: Loan[] = [];
	const loan = (id: string, bookId: string, who: unknown, o: Raw, returnedAt: Date | null, note: string) => {
		const name = str(who, LOAN_LIMITS.name) || 'Bilinmiyor';
		const lentAt = past(date(o.d));
		loans.push({
			id,
			bookId,
			personId: personId(name, lentAt),
			lentAt,
			dueAt: null,
			returnedAt,
			note,
			direction: o.type === 'al' ? 'in' : 'out',
			createdAt: lentAt,
			updatedAt: null
		});
	};

	const bookIds = new Set<string>();
	const byTitle = new Map<string, string>();
	const books: Book[] = [];
	const notes: Note[] = [];
	for (const b of objects(root.books)) {
		const title = str(b.t, 200);
		if (!title) continue;
		const id = uniqueId(b.id, `v1b${books.length}`, bookIds);
		const added = past(date(b.ad));
		const isbn = cleanIsbn(typeof b.isbn === 'string' ? b.isbn : '');
		const shelf = assigned[typeof b.id === 'string' ? b.id : ''];
		books.push({
			id,
			title,
			authors: str(b.a, 1000)
				.split(',')
				.map((a) => a.trim().slice(0, 100))
				.filter(Boolean)
				.slice(0, 10),
			publisher: str(b.y, 200),
			isbn: isbn.length <= 13 ? isbn : '',
			pageCount: null,
			currentPage: null,
			status: b.r ? 'read' : b.k ? 'reading' : 'unread',
			startedAt: null,
			finishedAt: null,
			shelfIds: typeof shelf === 'string' && shelfIds.has(shelf) ? [shelf] : [],
			link1000kitap: prefixed(b.u, 'https://1000kitap.com/', 500),
			coverPath: '',
			coverThumbUrl: '',
			coverFullUrl: '',
			coverUrlExternal: prefixed(b.c, 'https://', 1000),
			addedAt: added,
			createdAt: added,
			updatedAt: null,
			deletedAt: date(b.x)
		});
		byTitle.set(title, id);
		// Uzun not parçalanır; sayfasız notlar yeniden eskiye dizildiği için ilk parça en yeni sayılır.
		const text = typeof b.n === 'string' ? b.n : '';
		const parts = text.trim() ? Math.ceil(text.length / NOTE_LIMITS.text) : 0;
		for (let i = 0; i < parts; i++)
			notes.push({
				id: `v1n-${id}-${i}`,
				bookId: id,
				text: text.slice(i * NOTE_LIMITS.text, (i + 1) * NOTE_LIMITS.text),
				page: null,
				photoPaths: [],
				photoUrls: [],
				createdAt: new Date(added.getTime() - i),
				updatedAt: null
			});
		if (isObj(b.l)) loan(`v1l-${id}`, id, b.l.to, b.l, null, '');
	}
	objects(set.lh).forEach((h, i) => {
		const title = str(h.bookTitle, 200);
		const bookId = byTitle.get(title);
		// Kitabı artık olmayan geçmiş kaydı da kalır; adı nota yazılır.
		loan(`v1h${i}`, bookId ?? `v1gone${i}`, h.to, h, past(date(h.rd)), bookId ? '' : title);
	});

	return { data: { books, shelves, notes, loans, people: [...people.values()] }, name: str(set.un, 40) };
}
