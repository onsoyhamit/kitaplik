// Yedeği depolardan toplar, Firestore'a geri yükler; CSV'den kitap ekler. Profil sayfası tembel yükler.
import { t } from '#lib/i18n/index.ts';
import {
	collection,
	doc,
	getDocsFromServer,
	serverTimestamp,
	writeBatch,
	type DocumentReference
} from 'firebase/firestore';
import { getDb } from '../firebase/db.ts';
import { library } from '../books/store.svelte.ts';
import { shelves } from '../books/shelves.svelte.ts';
import { notes } from '../notes/store.svelte.ts';
import { loans } from '../loans/store.svelte.ts';
import { findByIsbn, type BookInput } from '../books/model.ts';
import { validateBookInput } from '../books/validate.ts';
import { createBook, newBookId } from '../books/write.ts';
import type { BackupData } from './backup.ts';

/** Kayıtların hepsi yüklendi mi (yüklenmeden alınan yedek eksik olur). */
export function backupReady(): boolean {
	return library.loaded && shelves.loaded && notes.loaded && loans.loaded;
}

/** Bu cihazda yüklü bütün kayıtlar (çöptekiler dahil). Kayıtlar yüklenmeden çağrılırsa hata verir. */
export function collectBackup(): BackupData {
	if (!backupReady()) throw new Error(t('Kayıtlar henüz yüklenmedi.'));
	return {
		books: library.books,
		shelves: shelves.list.map((s) => ({ id: s.id, name: s.name, order: s.order, createdAt: null })),
		notes: notes.list,
		loans: loans.list,
		people: loans.people
	};
}

const BATCH = 400;

/**
 * Yedeği geri yükler: aynı kimlikli kayıt yedektekiyle değişir (oluşturma zamanı korunur), olmayanlar
 * yedekteki oluşturma zamanıyla açılır. Hiçbir kayıt silinmez. Yazılan kayıt sayısını döner.
 * Bağlantı gerekir (her parti sunucu onayını bekler).
 */
export async function restoreBackup(
	uid: string,
	data: BackupData,
	{ onlyNew = false } = {}
): Promise<number> {
	const db = getDb();
	const now = Date.now();
	// Hangi kaydın var olduğu sunucudan okunur: cihazdaki kopya eksik ya da eski olabilir; var olan kayda
	// oluşturma zamanıyla yazmak kurallarca reddedilir.
	const ids = async (col: string) =>
		new Set((await getDocsFromServer(collection(db, 'users', uid, col))).docs.map((d) => d.id));
	const [books, shelfIds, noteIds, loanIds, people] = await Promise.all(
		['books', 'shelves', 'notes', 'loans', 'people'].map(ids)
	);
	const have = { books, shelves: shelfIds, notes: noteIds, loans: loanIds, people };
	const ops: [DocumentReference, Record<string, unknown>, boolean][] = [];
	const put = (
		col: keyof typeof have,
		id: string,
		fields: Record<string, unknown>,
		createdAt: Date | null
	) => {
		const ref = doc(db, 'users', uid, col, id);
		const exists = have[col].has(id);
		if (exists && onlyNew) return;
		const body: Record<string, unknown> = { ...fields };
		if (col !== 'shelves') body.updatedAt = serverTimestamp();
		// Var olan kaydın oluşturma zamanına dokunulmaz (kurallar değişmesine izin vermez).
		if (!exists) body.createdAt = createdAt && createdAt.getTime() <= now ? createdAt : serverTimestamp();
		ops.push([ref, body, exists]);
	};
	for (const s of data.shelves) put('shelves', s.id, { name: s.name, order: s.order }, s.createdAt);
	for (const b of data.books)
		put(
			'books',
			b.id,
			{
				title: b.title,
				authors: b.authors,
				publisher: b.publisher,
				isbn: b.isbn,
				pageCount: b.pageCount,
				currentPage: b.currentPage,
				status: b.status,
				startedAt: b.startedAt,
				finishedAt: b.finishedAt,
				shelfIds: b.shelfIds,
				link1000kitap: b.link1000kitap,
				coverPath: b.coverPath,
				coverThumbUrl: b.coverThumbUrl,
				coverFullUrl: b.coverFullUrl,
				coverUrlExternal: b.coverUrlExternal,
				addedAt: b.addedAt,
				deletedAt: b.deletedAt
			},
			b.createdAt
		);
	for (const n of data.notes)
		put(
			'notes',
			n.id,
			{ bookId: n.bookId, text: n.text, page: n.page, photoPaths: n.photoPaths, photoUrls: n.photoUrls },
			n.createdAt
		);
	for (const p of data.people) put('people', p.id, { name: p.name }, p.createdAt);
	for (const l of data.loans)
		put(
			'loans',
			l.id,
			{
				bookId: l.bookId,
				personId: l.personId,
				lentAt: l.lentAt,
				dueAt: l.dueAt,
				returnedAt: l.returnedAt,
				note: l.note,
				direction: l.direction
			},
			l.createdAt
		);
	for (let i = 0; i < ops.length; i += BATCH) {
		const batch = writeBatch(db);
		for (const [ref, body, exists] of ops.slice(i, i + BATCH)) {
			if (exists) batch.set(ref, body, { merge: true });
			else batch.set(ref, body);
		}
		await batch.commit();
	}
	return ops.length;
}

/**
 * CSV'den okunan kitapları ekler; kitaplıkta aynı ISBN'li kitap varsa atlar. Yazmalar beklenmez
 * (çevrimdışıyken kuyruğa girer). Eklenen ve atlanan sayısını döner.
 */
export function importBooks(uid: string, books: BookInput[]): { added: number; duplicates: number } {
	let added = 0;
	let duplicates = 0;
	const known = [...library.books];
	for (const input of books) {
		if (input.isbn && findByIsbn(known, input.isbn)) {
			duplicates++;
			continue;
		}
		const checked = validateBookInput(input);
		if (!checked.ok) continue;
		const id = newBookId(uid);
		createBook(uid, id, checked.data).catch((e) => console.warn('Kitap eklenemedi.', e));
		known.push({
			...checked.data,
			id,
			coverPath: '',
			coverThumbUrl: '',
			coverFullUrl: '',
			createdAt: null,
			updatedAt: null,
			deletedAt: null
		});
		added++;
	}
	return { added, duplicates };
}

/** Metni dosya olarak indirir. */
export function download(name: string, text: string, type: string): void {
	const url = URL.createObjectURL(new Blob([text], { type }));
	const a = Object.assign(document.createElement('a'), { href: url, download: name });
	document.body.append(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
