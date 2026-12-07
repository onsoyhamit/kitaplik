import 'fake-indexeddb/auto';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import { deleteAccount, initSession, session, signInWithEmail } from '#lib/auth/session.svelte.ts';
import { library } from '#lib/books/store.svelte.ts';
import { createBook, deleteBookForever, newBookId } from '#lib/books/write.ts';
import type { BookInput } from '#lib/books/model.ts';
import { addNotePhoto, createNote, editNote, newNoteId, notes } from '#lib/notes/store.svelte.ts';
import { lendBook, loans, returnLoan } from '#lib/loans/store.svelte.ts';
import {
	clearAuth,
	listAsAdmin,
	readAsAdmin,
	seedVerifiedUser,
	teardown,
	uploadAsAdmin,
	waitFor,
	writeAsAdmin
} from './helpers.ts';

const PW = 'abc12345';
let uid = '';

const input = (p: Partial<BookInput> = {}): BookInput => ({
	title: 'Huzur',
	authors: ['Ahmet Hamdi Tanpınar'],
	publisher: '',
	isbn: '',
	pageCount: 400,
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

beforeAll(async () => {
	await clearAuth();
	initSession();
	await waitFor(() => session.status !== 'loading');
	uid = await seedVerifiedUser('notcu@test.dev', PW);
	await signInWithEmail('notcu@test.dev', PW);
	await waitFor(() => session.status === 'signedIn');
	await waitFor(() => library.loaded, 15_000);
});
afterAll(teardown);

test('giriş yapınca notlar ve ödünçler dinlenir', { timeout: 30_000 }, async () => {
	await waitFor(() => notes.loaded && loans.loaded, 15_000);
	const id = newNoteId(uid);
	await createNote(uid, await id, { bookId: 'b1', text: 'Işık', page: 12 });
	await waitFor(() => notes.list.some((n) => n.text === 'Işık'));
	expect(notes.list.find((n) => n.text === 'Işık')!.page).toBe(12);
});

test(
	'not düzenlenirken kaldırılan fotoğraf çıkar, o arada eklenen fotoğraf korunur',
	{ timeout: 30_000 },
	async () => {
		const id = await newNoteId(uid);
		const p = (x: string) => `users/${uid}/notes/${id}/${x}.webp`;
		await createNote(uid, id, { bookId: 'b1', text: 'Foto', page: null });
		await addNotePhoto(uid, id, p('a'), 'https://x/a');
		await addNotePhoto(uid, id, p('b'), 'https://x/b');
		// Form açıldığında yalnız a ve b vardı; bu arada c yüklendi.
		await addNotePhoto(uid, id, p('c'), 'https://x/c');
		await editNote(uid, id, { text: 'Foto 2', page: 5 }, { paths: [p('a')], urls: ['https://x/a'] });
		const d = await serverHas(`users/${uid}/notes/${id}`, (v) => v?.text === 'Foto 2');
		expect(d!.photoPaths).toEqual([p('b'), p('c')]);
		expect(d!.photoUrls).toEqual(['https://x/b', 'https://x/c']);
		expect(d!.page).toBe(5);
	}
);

test(
	'lendBook yeni kişi açar, farklı yazımla var olanı kullanır; returnLoan iade eder',
	{ timeout: 30_000 },
	async () => {
		const first = await lendBook(uid, {
			bookId: 'b1',
			name: 'Ahmet',
			lentAt: new Date(),
			dueAt: null,
			note: ''
		});
		await waitFor(() => loans.people.length === 1 && loans.list.some((l) => l.id === first));
		const second = await lendBook(uid, {
			bookId: 'b2',
			name: '  AHMET ',
			lentAt: new Date(),
			dueAt: null,
			note: ''
		});
		await waitFor(() => loans.list.some((l) => l.id === second));
		expect(loans.people).toHaveLength(1);
		const pid = loans.people[0].id;
		expect(loans.list.find((l) => l.id === second)!.personId).toBe(pid);
		await returnLoan(uid, first, new Date());
		const d = await serverHas(`users/${uid}/loans/${first}`, (v) => v?.returnedAt != null);
		expect(d!.returnedAt).toBeInstanceOf(Timestamp);
	}
);

test(
	'kalıcı silinen kitabın notları ve not fotoğrafları silinir; ödünç geçmişi kalır',
	{ timeout: 40_000 },
	async () => {
		const bid = newBookId(uid);
		await createBook(uid, bid, input());
		await waitFor(() => library.books.some((b) => b.id === bid));
		const now = Timestamp.now();
		const photo = `users/${uid}/notes/nf/foto1.webp`;
		await uploadAsAdmin(photo, new Uint8Array(10));
		await writeAsAdmin(`users/${uid}/notes/nf`, {
			bookId: bid,
			text: 'Fotoğraflı',
			page: null,
			photoPaths: [photo],
			photoUrls: [],
			createdAt: now,
			updatedAt: now
		});
		await writeAsAdmin(`users/${uid}/notes/keep`, {
			bookId: 'baska',
			text: 'Kalsın',
			page: null,
			photoPaths: [],
			photoUrls: [],
			createdAt: now,
			updatedAt: now
		});
		const loanId = await lendBook(uid, {
			bookId: bid,
			name: 'Ayşe',
			lentAt: new Date(),
			dueAt: null,
			note: ''
		});
		await deleteBookForever(
			uid,
			library.books.find((b) => b.id === bid)!
		);
		await serverHas(`users/${uid}/notes/nf`, (v) => v === undefined);
		expect(await listAsAdmin(`users/${uid}/notes/nf`)).toEqual([]);
		expect(await readAsAdmin(`users/${uid}/notes/keep`)).toBeDefined();
		expect(await readAsAdmin(`users/${uid}/loans/${loanId}`)).toBeDefined();
	}
);

test(
	'hesap silme notları, not fotoğraflarını, ödünçleri ve kişileri de siler',
	{ timeout: 40_000 },
	async () => {
		const now = Timestamp.now();
		await uploadAsAdmin(`users/${uid}/notes/n9/foto.webp`, new Uint8Array(10));
		await writeAsAdmin(`users/${uid}/notes/n9`, {
			bookId: 'b1',
			text: 'x',
			page: null,
			photoPaths: [],
			photoUrls: [],
			createdAt: now,
			updatedAt: now
		});
		await deleteAccount(PW);
		expect(session.status).toBe('signedOut');
		for (const col of ['notes', 'loans', 'people']) {
			const ids = col === 'notes' ? ['n9', 'keep'] : [];
			for (const id of ids) expect(await readAsAdmin(`users/${uid}/${col}/${id}`)).toBeUndefined();
		}
		expect(loans.people).toEqual([]);
		expect(notes.list).toEqual([]);
		expect(notes.loaded).toBe(false);
		expect(await listAsAdmin(`users/${uid}/notes`)).toEqual([]);
	}
);
