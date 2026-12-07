import 'fake-indexeddb/auto';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { Timestamp, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { deleteAccount, initSession, session, signInWithEmail } from '#lib/auth/session.svelte.ts';
import { library } from '#lib/books/store.svelte.ts';
import {
	createBook,
	newBookId,
	purgeTrash,
	restoreBook,
	setStatus,
	trashBook,
	updateBook
} from '#lib/books/write.ts';
import type { BookInput } from '#lib/books/model.ts';
import {
	clearAuth,
	listAsAdmin,
	readAsAdmin,
	secondClient,
	seedVerifiedUser,
	teardown,
	uploadAsAdmin,
	waitFor,
	writeAsAdmin
} from './helpers.ts';

const DAY = 86_400_000;
const PW = 'abc12345';
let uid = '';

const input = (p: Partial<BookInput> = {}): BookInput => ({
	title: 'Tutunamayanlar',
	authors: ['Oğuz Atay'],
	publisher: 'İletişim',
	isbn: '',
	pageCount: 724,
	currentPage: null,
	status: 'unread',
	startedAt: null,
	finishedAt: null,
	shelfIds: [],
	link1000kitap: '',
	coverUrlExternal: '',
	addedAt: null,
	...p
});

/** Sunucuda belge şu koşulu sağlayana kadar bekler. */
async function serverHas(path: string, cond: (d: Record<string, unknown> | undefined) => boolean) {
	let d: Record<string, unknown> | undefined;
	let done = false;
	await waitFor(() => {
		void readAsAdmin(path).then((v) => {
			d = v;
			done = cond(v);
		});
		return done;
	}, 15_000);
	return d;
}

const book = (id: string) => library.books.find((b) => b.id === id);

beforeAll(async () => {
	await clearAuth();
	initSession();
	await waitFor(() => session.status !== 'loading');
	uid = await seedVerifiedUser('okur@test.dev', PW);
	await signInWithEmail('okur@test.dev', PW);
	await waitFor(() => session.status === 'signedIn');
	await waitFor(() => library.loaded, 15_000);
});
afterAll(teardown);

test('oluşturulan kitap depoda ve sunucuda görünür', { timeout: 30_000 }, async () => {
	const id = newBookId(uid);
	void createBook(uid, id, input());
	await waitFor(() => !!book(id));
	expect(book(id)!.title).toBe('Tutunamayanlar');
	const d = await serverHas(`users/${uid}/books/${id}`, (v) => !!v);
	expect(d!.createdAt).toBeInstanceOf(Timestamp);
});

test('updateBook yalnız verilen alanları değiştirir', { timeout: 30_000 }, async () => {
	const id = newBookId(uid);
	await createBook(uid, id, input({ publisher: 'İletişim', pageCount: 724 }));
	await updateBook(uid, id, { pageCount: 730 });
	const d = await serverHas(`users/${uid}/books/${id}`, (v) => v?.pageCount === 730);
	expect(d!.publisher).toBe('İletişim');
	expect(d!.title).toBe('Tutunamayanlar');
});

test('iki cihaz farklı alanları aynı anda değiştirir, ikisi de kalır', { timeout: 30_000 }, async () => {
	const id = newBookId(uid);
	await createBook(uid, id, input());
	await waitFor(() => !!book(id));
	const other = await secondClient(uid);
	await Promise.all([
		setStatus(uid, book(id)!, 'read'),
		updateDoc(doc(other, 'users', uid, 'books', id), { currentPage: 50, updatedAt: serverTimestamp() })
	]);
	const d = await serverHas(`users/${uid}/books/${id}`, (v) => v?.status === 'read' && v?.currentPage === 50);
	expect(d!.finishedAt).toBeInstanceOf(Timestamp);
});

test('çöpe atma ve geri alma', { timeout: 30_000 }, async () => {
	const id = newBookId(uid);
	await createBook(uid, id, input());
	await trashBook(uid, id);
	await serverHas(`users/${uid}/books/${id}`, (v) => v?.deletedAt instanceof Timestamp);
	await restoreBook(uid, id);
	await serverHas(`users/${uid}/books/${id}`, (v) => v?.deletedAt === null);
});

test('purgeTrash yalnız 30 günü geçenleri kalıcı siler', { timeout: 30_000 }, async () => {
	const base = { ...input(), coverPath: '', coverThumbUrl: '', coverFullUrl: '' };
	const at = (ms: number) => Timestamp.fromMillis(Date.now() - ms);
	await writeAsAdmin(`users/${uid}/books/eski`, {
		...base,
		createdAt: at(40 * DAY),
		updatedAt: at(31 * DAY),
		deletedAt: at(31 * DAY)
	});
	await writeAsAdmin(`users/${uid}/books/yeni`, {
		...base,
		createdAt: at(3 * DAY),
		updatedAt: at(2 * DAY),
		deletedAt: at(2 * DAY)
	});
	await waitFor(() => !!book('eski') && !!book('yeni'));
	expect(await purgeTrash(uid, library.books, new Date())).toBe(1);
	await serverHas(`users/${uid}/books/eski`, (v) => v === undefined);
	expect(await readAsAdmin(`users/${uid}/books/yeni`)).toBeDefined();
});

test('hesap silme kitapları, rafları ve kapakları da siler', { timeout: 40_000 }, async () => {
	const id = newBookId(uid);
	await createBook(uid, id, input());
	await writeAsAdmin(`users/${uid}/shelves/r1`, { name: 'Roman', order: 0, createdAt: Timestamp.now() });
	await uploadAsAdmin(`users/${uid}/covers/${id}/thumb.webp`, new Uint8Array(10));
	await uploadAsAdmin(`users/${uid}/covers/${id}/full.webp`, new Uint8Array(10));
	await deleteAccount(PW);
	expect(session.status).toBe('signedOut');
	expect(await readAsAdmin(`users/${uid}/books/${id}`)).toBeUndefined();
	expect(await readAsAdmin(`users/${uid}/shelves/r1`)).toBeUndefined();
	expect(await listAsAdmin(`users/${uid}/covers`)).toEqual([]);
	expect(library.books).toEqual([]);
	expect(library.loaded).toBe(false);
});
