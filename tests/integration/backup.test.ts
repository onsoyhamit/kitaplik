import 'fake-indexeddb/auto';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import { initSession, session, signInWithEmail } from '#lib/auth/session.svelte.ts';
import { library } from '#lib/books/store.svelte.ts';
import { notes } from '#lib/notes/store.svelte.ts';
import { loans } from '#lib/loans/store.svelte.ts';
import { makeBackup, parseBackup } from '#lib/data/backup.ts';
import { collectBackup, importBooks, restoreBackup } from '#lib/data/backup-io.ts';
import { parseBooksCsv } from '#lib/data/backup.ts';
import { clearAuth, readAsAdmin, seedVerifiedUser, teardown, waitFor, writeAsAdmin } from './helpers.ts';

const PW = 'abc12345';
let uid = '';

beforeAll(async () => {
	await clearAuth();
	initSession();
	await waitFor(() => session.status !== 'loading');
	uid = await seedVerifiedUser('yedek@test.dev', PW);
	await signInWithEmail('yedek@test.dev', PW);
	await waitFor(() => session.status === 'signedIn');
	await waitFor(() => library.loaded && notes.loaded && loans.loaded, 15_000);
});
afterAll(teardown);

const BACKUP = {
	app: 'kitapligim',
	version: 1,
	books: [
		{
			id: 'k1',
			title: 'Huzur',
			authors: ['Tanpınar'],
			status: 'read',
			shelfIds: ['r1'],
			createdAt: '2021-05-01T10:00:00.000Z'
		},
		{ id: 'k2', title: 'Yeni Başlık', authors: [], status: 'unread', createdAt: '2022-01-01T00:00:00.000Z' }
	],
	shelves: [{ id: 'r1', name: 'Roman', order: 0, createdAt: '2021-01-01T00:00:00.000Z' }],
	notes: [{ id: 'n1', bookId: 'k1', text: 'Işık', page: 3, createdAt: '2021-06-01T00:00:00.000Z' }],
	loans: [
		{
			id: 'l1',
			bookId: 'k1',
			personId: 'p1',
			lentAt: '2021-07-01T00:00:00.000Z',
			createdAt: '2021-07-01T00:00:00.000Z'
		}
	],
	people: [{ id: 'p1', name: 'Ahmet', createdAt: '2021-07-01T00:00:00.000Z' }]
};

test(
	'yedek geri yüklenir: yeni kayıtlar özgün tarihiyle açılır, aynı kimlikli kayıt değişir',
	{ timeout: 40_000 },
	async () => {
		const now = Timestamp.now();
		// k2 zaten var (başka adla): yedekteki onun yerine geçer, oluşturma zamanı korunur.
		await writeAsAdmin(`users/${uid}/books/k2`, {
			title: 'Eski Başlık',
			authors: [],
			publisher: '',
			isbn: '',
			pageCount: null,
			currentPage: null,
			status: 'reading',
			startedAt: null,
			finishedAt: null,
			shelfIds: [],
			link1000kitap: '',
			coverPath: '',
			coverThumbUrl: '',
			coverFullUrl: '',
			coverUrlExternal: '',
			createdAt: now,
			updatedAt: now,
			deletedAt: null
		});
		await waitFor(() => library.books.some((b) => b.id === 'k2'));
		const r = parseBackup(JSON.stringify(BACKUP), uid);
		if (!r.ok) throw new Error(r.error);
		const n = await restoreBackup(uid, r.data);
		expect(n).toBe(6);
		const k1 = await readAsAdmin(`users/${uid}/books/k1`);
		expect((k1!.createdAt as Timestamp).toDate().toISOString()).toBe('2021-05-01T10:00:00.000Z');
		expect(k1!.shelfIds).toEqual(['r1']);
		const k2 = await readAsAdmin(`users/${uid}/books/k2`);
		expect(k2!.title).toBe('Yeni Başlık');
		expect(k2!.status).toBe('unread');
		expect((k2!.createdAt as Timestamp).isEqual(now)).toBe(true);
		expect((await readAsAdmin(`users/${uid}/notes/n1`))!.text).toBe('Işık');
		expect((await readAsAdmin(`users/${uid}/loans/l1`))!.personId).toBe('p1');
		expect((await readAsAdmin(`users/${uid}/people/p1`))!.name).toBe('Ahmet');
		expect((await readAsAdmin(`users/${uid}/shelves/r1`))!.name).toBe('Roman');
	}
);

test('alınan yedek geri okunduğunda aynı kayıtları verir', { timeout: 30_000 }, async () => {
	await waitFor(() => library.books.some((b) => b.id === 'k1') && notes.list.some((x) => x.id === 'n1'));
	const text = JSON.stringify(makeBackup(collectBackup()));
	const r = parseBackup(text, uid);
	expect(r.ok).toBe(true);
	if (!r.ok) return;
	expect(r.data.books.map((b) => b.id).sort()).toEqual(['k1', 'k2']);
	expect(r.data.notes.map((x) => x.id)).toEqual(['n1']);
	expect(r.data.people.map((x) => x.name)).toEqual(['Ahmet']);
});

test(
	'CSV içe aktarma yeni kitaplar açar, kitaplıkta aynı ISBN varsa atlar',
	{ timeout: 30_000 },
	async () => {
		const now = Timestamp.now();
		await writeAsAdmin(`users/${uid}/books/isbnli`, {
			title: 'Var Olan',
			authors: [],
			publisher: '',
			isbn: '9780306406157',
			pageCount: null,
			currentPage: null,
			status: 'unread',
			startedAt: null,
			finishedAt: null,
			shelfIds: [],
			link1000kitap: '',
			coverPath: '',
			coverThumbUrl: '',
			coverFullUrl: '',
			coverUrlExternal: '',
			createdAt: now,
			updatedAt: now,
			deletedAt: null
		});
		await waitFor(() => library.books.some((b) => b.id === 'isbnli'));
		const { books } = parseBooksCsv('Başlık,ISBN\nAynı,0-306-40615-2\nYepyeni,\n');
		const res = importBooks(uid, books);
		expect(res).toEqual({ added: 1, duplicates: 1 });
		await waitFor(() => library.books.some((b) => b.title === 'Yepyeni'));
	}
);
