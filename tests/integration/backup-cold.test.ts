// Yedek, depolar henüz (ya da eksik) yüklenmişken: sunucuda olup depoda olmayan kayıt geri yüklemeyi bozmasın.
import 'fake-indexeddb/auto';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import { initSession, session, signInWithEmail } from '#lib/auth/session.svelte.ts';
import { library } from '#lib/books/store.svelte.ts';
import { parseBackup } from '#lib/data/backup.ts';
import { collectBackup, restoreBackup } from '#lib/data/backup-io.ts';
import { clearAuth, readAsAdmin, seedVerifiedUser, teardown, waitFor, writeAsAdmin } from './helpers.ts';

const PW = 'abc12345';
let uid = '';

beforeAll(async () => {
	await clearAuth();
	initSession();
	await waitFor(() => session.status !== 'loading');
	uid = await seedVerifiedUser('soguk@test.dev', PW);
});
afterAll(teardown);

test('kayıtlar yüklenmeden yedek alınmaz (boş yedek tam sanılmasın)', () => {
	expect(() => collectBackup()).toThrow();
});

test(
	'depoda henüz olmayan ama sunucuda var olan kayıt geri yüklenince değişir, oluşturma zamanı korunur',
	{ timeout: 40_000 },
	async () => {
		// Mikro saniyeli sunucu zamanı: yedekten gelen milisaniyelik tarih bununla eşleşmez.
		const created = new Timestamp(1_600_000_000, 123_456_000);
		const book = {
			title: 'Eski Başlık',
			authors: [],
			publisher: '',
			isbn: '',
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
			deletedAt: null,
			createdAt: created,
			updatedAt: created
		};
		await writeAsAdmin(`users/${uid}/books/k9`, book);
		await writeAsAdmin(`users/${uid}/shelves/r9`, { name: 'Eski Raf', order: 0, createdAt: created });
		await signInWithEmail('soguk@test.dev', PW);
		await waitFor(() => session.status === 'signedIn');
		expect(library.books.some((b) => b.id === 'k9')).toBe(false);

		const r = parseBackup(
			JSON.stringify({
				app: 'kitapligim',
				version: 1,
				books: [{ id: 'k9', title: 'Yeni Başlık', createdAt: '2020-09-13T12:26:40.123Z' }],
				shelves: [{ id: 'r9', name: 'Yeni Raf', order: 0, createdAt: null }]
			}),
			uid
		);
		if (!r.ok) throw new Error(r.error);
		await expect(restoreBackup(uid, r.data)).resolves.toBe(2);

		const k9 = await readAsAdmin(`users/${uid}/books/k9`);
		expect(k9!.title).toBe('Yeni Başlık');
		expect((k9!.createdAt as Timestamp).isEqual(created)).toBe(true);
		expect((await readAsAdmin(`users/${uid}/shelves/r9`))!.name).toBe('Yeni Raf');
	}
);
