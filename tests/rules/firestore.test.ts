import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, test } from 'vitest';
import {
	assertFails,
	assertSucceeds,
	initializeTestEnvironment,
	type RulesTestEnvironment
} from '@firebase/rules-unit-testing';
import {
	collection,
	deleteDoc,
	doc,
	getDoc,
	getDocs,
	serverTimestamp,
	setDoc,
	updateDoc
} from 'firebase/firestore';

let env: RulesTestEnvironment;

beforeAll(async () => {
	env = await initializeTestEnvironment({
		projectId: 'demo-kitapligim',
		firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 }
	});
});
beforeEach(() => env.clearFirestore());
afterAll(() => env.cleanup());

const nowSec = () => Math.floor(Date.now() / 1000);
// Varsayılan oturum bir saat önce açılmış sayılır; hesap silme için "yeni giriş" ayrıca verilir.
const alice = () =>
	env.authenticatedContext('alice', { email_verified: true, auth_time: nowSec() - 3600 }).firestore();
const aliceFresh = () =>
	env.authenticatedContext('alice', { email_verified: true, auth_time: nowSec() - 30 }).firestore();
const bob = () => env.authenticatedContext('bob', { email_verified: true }).firestore();
const aliceUnverified = () => env.authenticatedContext('alice', { email_verified: false }).firestore();
const valid = () => ({
	displayName: 'Alice',
	createdAt: serverTimestamp(),
	settings: { theme: 'system', fontScale: 1 }
});
const seed = (path: string, data: Record<string, unknown>) =>
	env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), path), data));

test('sahip kendi profilini yazar ve okur', async () => {
	await assertSucceeds(setDoc(doc(alice(), 'users/alice'), valid()));
	await assertSucceeds(getDoc(doc(alice(), 'users/alice')));
});

test('sahip ayarlarını güncelleyebilir', async () => {
	await seed('users/alice', {
		displayName: 'Alice',
		createdAt: 1,
		settings: { theme: 'system', fontScale: 1 }
	});
	await assertSucceeds(
		updateDoc(doc(alice(), 'users/alice'), { settings: { theme: 'dark', fontScale: 1.15 } })
	);
});

test('başka kullanıcı okuyamaz/yazamaz', async () => {
	await seed('users/alice', {
		displayName: 'Alice',
		createdAt: 1,
		settings: { theme: 'system', fontScale: 1 }
	});
	await assertFails(getDoc(doc(bob(), 'users/alice')));
	await assertFails(setDoc(doc(bob(), 'users/alice'), valid()));
	await assertFails(deleteDoc(doc(bob(), 'users/alice')));
});

test('doğrulanmamış e-posta erişemez', async () => {
	await assertFails(setDoc(doc(aliceUnverified(), 'users/alice'), valid()));
	await assertFails(getDoc(doc(aliceUnverified(), 'users/alice')));
});

test('giriş yapmamış erişemez', async () => {
	await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'users/alice')));
});

test('kullanıcı listesi alınamaz', async () => {
	await assertFails(getDocs(collection(alice(), 'users')));
});

test('vurgu rengi isteğe bağlı; yalnız tanımlı renkler kabul edilir', async () => {
	const db = alice();
	await assertSucceeds(
		setDoc(doc(db, 'users/alice'), { ...valid(), settings: { theme: 'dark', fontScale: 1, accent: 'amber' } })
	);
	await assertSucceeds(
		updateDoc(doc(db, 'users/alice'), { settings: { theme: 'dark', fontScale: 1, accent: 'forest' } })
	);
	await assertSucceeds(updateDoc(doc(db, 'users/alice'), { settings: { theme: 'dark', fontScale: 1 } }));
	for (const accent of ['brick', 'navy', 'plum', '#5c29a3'])
		await assertSucceeds(
			updateDoc(doc(db, 'users/alice'), { settings: { theme: 'dark', fontScale: 1, accent } })
		);
	for (const accent of ['#zzzzzz', '#5c29a', '#5c29a3; x', 'red', 5])
		await assertFails(
			updateDoc(doc(db, 'users/alice'), { settings: { theme: 'dark', fontScale: 1, accent } })
		);
	await assertFails(
		updateDoc(doc(db, 'users/alice'), { settings: { theme: 'dark', fontScale: 1, accent: 'pembe' } })
	);
	await assertFails(
		updateDoc(doc(db, 'users/alice'), { settings: { theme: 'dark', fontScale: 1, accent: 'teal', x: 1 } })
	);
});

test('şemaya uymayan profil reddedilir', async () => {
	const db = alice();
	await assertFails(setDoc(doc(db, 'users/alice'), { ...valid(), isAdmin: true }));
	await assertFails(setDoc(doc(db, 'users/alice'), { ...valid(), displayName: 'x'.repeat(41) }));
	await assertFails(setDoc(doc(db, 'users/alice'), { ...valid(), displayName: '' }));
	await assertFails(
		setDoc(doc(db, 'users/alice'), { ...valid(), settings: { theme: 'neon', fontScale: 1 } })
	);
	await assertFails(
		setDoc(doc(db, 'users/alice'), { ...valid(), settings: { theme: 'light', fontScale: 2 } })
	);
	await assertFails(setDoc(doc(db, 'users/alice'), { ...valid(), uid: 'bob' }));
	await assertFails(setDoc(doc(db, 'users/alice'), { ...valid(), createdAt: 'dün' }));
});

test('1.x profil belgesi eski alanlar korunarak tamamlanır', async () => {
	await seed('users/alice', { uid: 'alice', createdAt: 1700000000000 });
	await assertSucceeds(
		setDoc(
			doc(alice(), 'users/alice'),
			{ displayName: 'Alice', settings: { theme: 'system', fontScale: 1 } },
			{ merge: true }
		)
	);
	await assertFails(updateDoc(doc(alice(), 'users/alice'), { createdAt: 1 }));
	await assertFails(updateDoc(doc(alice(), 'users/alice'), { uid: 'bob' }));
});

test('1.x verisi sahibince okunur ama değiştirilemez; eski oturumla silinemez', async () => {
	await seed('users/alice/library/main', { books: [], set: {} });
	await seed('users/alice/covers/c1', { d: 'data:image/webp;base64,AA' });
	await seed('users/alice/notePhotos/p1', { b: 'b1', d: 'data:image/webp;base64,AA', t: 1 });
	await assertSucceeds(getDoc(doc(alice(), 'users/alice/library/main')));
	await assertSucceeds(getDoc(doc(alice(), 'users/alice/covers/c1')));
	await assertSucceeds(getDoc(doc(alice(), 'users/alice/notePhotos/p1')));
	await assertFails(setDoc(doc(alice(), 'users/alice/library/main'), { books: [{ t: 'x' }], set: {} }));
	await assertFails(deleteDoc(doc(alice(), 'users/alice/library/main')));
	await assertFails(getDoc(doc(bob(), 'users/alice/library/main')));
	await assertFails(deleteDoc(doc(alice(), 'users/alice/covers/c1')));
	await assertFails(deleteDoc(doc(alice(), 'users/alice/notePhotos/p1')));
	await assertFails(setDoc(doc(alice(), 'users/alice/covers/c2'), { d: 'data:image/webp;base64,AA' }));
});

test('1.x verisi yalnız yeni girişle (hesap silme) silinebilir', async () => {
	await seed('users/alice/library/main', { books: [], set: {} });
	await seed('users/alice/covers/c1', { d: 'data:image/webp;base64,AA' });
	await seed('users/alice/notePhotos/p1', { b: 'b1', d: 'data:image/webp;base64,AA', t: 1 });
	await assertSucceeds(getDocs(collection(aliceFresh(), 'users/alice/covers')));
	await assertSucceeds(deleteDoc(doc(aliceFresh(), 'users/alice/library/main')));
	await assertSucceeds(deleteDoc(doc(aliceFresh(), 'users/alice/covers/c1')));
	await assertSucceeds(deleteDoc(doc(aliceFresh(), 'users/alice/notePhotos/p1')));
	// Yeni giriş yazma izni vermez, başkasının verisine de dokunamaz.
	await assertFails(setDoc(doc(aliceFresh(), 'users/alice/covers/c2'), { d: 'data:image/webp;base64,AA' }));
	await seed('users/bob/library/main', { books: [], set: {} });
	await assertFails(deleteDoc(doc(aliceFresh(), 'users/bob/library/main')));
});

test('tanımsız yollar kapalı', async () => {
	await assertFails(setDoc(doc(alice(), 'other/x'), { a: 1 }));
	await assertFails(setDoc(doc(alice(), 'users/alice/unknown/x'), { a: 1 }));
});

test('profil belgesi (1.x {uid, createdAt} dahil) yalnız yeni girişle silinebilir', async () => {
	await seed('users/alice', { uid: 'alice', createdAt: 1 });
	await assertFails(deleteDoc(doc(alice(), 'users/alice')));
	await assertSucceeds(deleteDoc(doc(aliceFresh(), 'users/alice')));
});

// ── Aşama 2: kitaplar ve raflar ──
const validBook = (p: Record<string, unknown> = {}) => ({
	title: 'Tutunamayanlar',
	authors: ['Oğuz Atay'],
	publisher: 'İletişim',
	isbn: '9789754700008',
	pageCount: 724,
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
	createdAt: serverTimestamp(),
	updatedAt: serverTimestamp(),
	deletedAt: null,
	...p
});
const aliceBook = (db = alice()) => doc(db, 'users/alice/books/b1');

test('sahip kitap oluşturur, okur, günceller, çöpe atar ve kalıcı siler', async () => {
	await assertSucceeds(setDoc(aliceBook(), validBook()));
	await assertSucceeds(getDoc(aliceBook()));
	await assertSucceeds(getDocs(collection(alice(), 'users/alice/books')));
	await assertSucceeds(
		updateDoc(aliceBook(), { status: 'reading', startedAt: serverTimestamp(), updatedAt: serverTimestamp() })
	);
	await assertSucceeds(
		updateDoc(aliceBook(), { deletedAt: serverTimestamp(), updatedAt: serverTimestamp() })
	);
	await assertSucceeds(deleteDoc(aliceBook()));
});

test('kitaplara başkası ve doğrulanmamış hesap erişemez', async () => {
	await seed('users/alice/books/b1', { title: 'x' });
	await assertFails(getDoc(doc(bob(), 'users/alice/books/b1')));
	await assertFails(getDocs(collection(bob(), 'users/alice/books')));
	await assertFails(setDoc(doc(bob(), 'users/alice/books/b2'), validBook()));
	await assertFails(deleteDoc(doc(bob(), 'users/alice/books/b1')));
	await assertFails(getDoc(doc(aliceUnverified(), 'users/alice/books/b1')));
	await assertFails(setDoc(doc(aliceUnverified(), 'users/alice/books/b2'), validBook()));
});

test('şemaya uymayan kitap reddedilir', async () => {
	const bad: Record<string, unknown>[] = [
		{ fazla: 1 },
		{ title: '' },
		{ title: 'a'.repeat(201) },
		{ status: 'okundu' },
		{ authors: Array.from({ length: 11 }, () => 'Y') },
		{ pageCount: 0 },
		{ pageCount: 1.5 },
		{ currentPage: 20001 },
		{ shelfIds: Array.from({ length: 21 }, (_, i) => `r${i}`) },
		{ link1000kitap: 'a'.repeat(501) },
		{ startedAt: 'dün' },
		{ createdAt: new Date(Date.now() + 86_400_000) }
	];
	for (const p of bad) await assertFails(setDoc(aliceBook(), validBook(p)));
	// Yedekten geri yüklemede özgün tarih korunur: geçmiş bir oluşturma zamanı kabul edilir.
	await assertSucceeds(
		setDoc(doc(alice(), 'users/alice/books/eski'), validBook({ createdAt: new Date(2020, 0, 1) }))
	);
	const missing = validBook();
	delete (missing as Record<string, unknown>).deletedAt;
	await assertFails(setDoc(aliceBook(), missing));
});

test('güncellemede createdAt değişmez, updatedAt sunucu zamanı olmalı', async () => {
	await assertSucceeds(setDoc(aliceBook(), validBook()));
	await assertFails(updateDoc(aliceBook(), { createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
	await assertFails(updateDoc(aliceBook(), { status: 'read' }));
	await assertFails(updateDoc(aliceBook(), { status: 'read', updatedAt: new Date(2020, 0, 1) }));
});

test('raflar: geçerli raf yazılır, geçersiz ad reddedilir, başkası erişemez', async () => {
	const shelf = (name: string) => ({ name, order: 0, createdAt: serverTimestamp() });
	await assertSucceeds(setDoc(doc(alice(), 'users/alice/shelves/r1'), shelf('Roman')));
	await assertSucceeds(updateDoc(doc(alice(), 'users/alice/shelves/r1'), { name: 'Romanlar', order: 2 }));
	await assertFails(setDoc(doc(alice(), 'users/alice/shelves/r2'), shelf('')));
	await assertFails(setDoc(doc(alice(), 'users/alice/shelves/r2'), shelf('a'.repeat(41))));
	await assertFails(setDoc(doc(alice(), 'users/alice/shelves/r2'), { ...shelf('Şiir'), renk: 'mavi' }));
	await assertFails(getDoc(doc(bob(), 'users/alice/shelves/r1')));
	await assertFails(setDoc(doc(bob(), 'users/alice/shelves/r3'), shelf('Tarih')));
	await assertSucceeds(deleteDoc(doc(alice(), 'users/alice/shelves/r1')));
});

test('çöpte olmayan kitap yalnız yeni girişle (hesap silme) kalıcı silinir', async () => {
	await assertSucceeds(setDoc(aliceBook(), validBook()));
	// Başka cihazda geri alınmış kitap, bayat çöp listesinden silinemez.
	await assertFails(deleteDoc(aliceBook()));
	await assertSucceeds(deleteDoc(aliceBook(aliceFresh())));
	// Hiç olmayan belgeyi silmek zararsızdır.
	await assertSucceeds(deleteDoc(doc(alice(), 'users/alice/books/yok')));
});

// ── Aşama 4: notlar, ödünçler, kişiler ──
const validNote = (p: Record<string, unknown> = {}) => ({
	bookId: 'b1',
	text: 'Işık Boğaz’a düşüyordu.',
	page: 12,
	photoPaths: [],
	photoUrls: [],
	createdAt: serverTimestamp(),
	updatedAt: serverTimestamp(),
	...p
});
const validLoan = (p: Record<string, unknown> = {}) => ({
	bookId: 'b1',
	personId: 'p1',
	lentAt: new Date(),
	dueAt: null,
	returnedAt: null,
	note: '',
	createdAt: serverTimestamp(),
	updatedAt: serverTimestamp(),
	...p
});
const validPerson = (p: Record<string, unknown> = {}) => ({
	name: 'Ahmet',
	createdAt: serverTimestamp(),
	updatedAt: serverTimestamp(),
	...p
});

test('notlar: sahip yazar, günceller, siler; başkası ve doğrulanmamış erişemez', async () => {
	const ref = doc(alice(), 'users/alice/notes/n1');
	await assertSucceeds(setDoc(ref, validNote()));
	await assertSucceeds(getDoc(ref));
	await assertSucceeds(updateDoc(ref, { text: 'Yeni', page: null, updatedAt: serverTimestamp() }));
	await assertFails(getDoc(doc(bob(), 'users/alice/notes/n1')));
	await assertFails(setDoc(doc(bob(), 'users/alice/notes/n2'), validNote()));
	await assertFails(setDoc(doc(aliceUnverified(), 'users/alice/notes/n2'), validNote()));
	await assertSucceeds(deleteDoc(ref));
});

test('notlar: şemaya uymayan reddedilir', async () => {
	const ref = doc(alice(), 'users/alice/notes/n1');
	await assertFails(setDoc(ref, validNote({ text: 'x'.repeat(5001) })));
	await assertFails(setDoc(ref, validNote({ page: 0 })));
	await assertFails(setDoc(ref, validNote({ page: 1.5 })));
	await assertFails(setDoc(ref, validNote({ bookId: '' })));
	await assertFails(setDoc(ref, validNote({ photoPaths: ['1', '2', '3', '4', '5', '6', '7'] })));
	await assertFails(setDoc(ref, validNote({ extra: 1 })));
	await assertFails(setDoc(ref, validNote({ updatedAt: new Date(2020, 0, 1) })));
	await assertSucceeds(setDoc(ref, validNote()));
	await assertFails(updateDoc(ref, { createdAt: new Date(), updatedAt: serverTimestamp() }));
});

test('ödünç ve kişiler: sahip yazar; şema denetlenir; başkası erişemez', async () => {
	const loan = doc(alice(), 'users/alice/loans/l1');
	const person = doc(alice(), 'users/alice/people/p1');
	await assertSucceeds(setDoc(person, validPerson()));
	await assertSucceeds(setDoc(loan, validLoan({ dueAt: new Date(Date.now() + 86_400_000) })));
	await assertSucceeds(updateDoc(loan, { returnedAt: new Date(), updatedAt: serverTimestamp() }));
	await assertFails(getDoc(doc(bob(), 'users/alice/loans/l1')));
	await assertFails(getDoc(doc(bob(), 'users/alice/people/p1')));
	await assertFails(setDoc(doc(bob(), 'users/alice/loans/l2'), validLoan()));
	await assertFails(setDoc(doc(alice(), 'users/alice/loans/l2'), validLoan({ lentAt: 'dün' })));
	await assertFails(setDoc(doc(alice(), 'users/alice/loans/l2'), validLoan({ note: 'x'.repeat(501) })));
	await assertFails(setDoc(doc(alice(), 'users/alice/loans/l2'), validLoan({ personId: '' })));
	await assertFails(setDoc(doc(alice(), 'users/alice/people/p2'), validPerson({ name: '' })));
	await assertFails(setDoc(doc(alice(), 'users/alice/people/p2'), validPerson({ name: 'x'.repeat(61) })));
	await assertSucceeds(deleteDoc(loan));
	await assertSucceeds(deleteDoc(person));
});

test('yedekten geri yükleme: raf, not, ödünç ve kişi geçmiş oluşturma zamanıyla açılır; gelecek zaman reddedilir', async () => {
	const past = new Date(2020, 0, 1);
	const future = new Date(Date.now() + 86_400_000);
	await assertSucceeds(
		setDoc(doc(alice(), 'users/alice/shelves/s1'), { name: 'Roman', order: 0, createdAt: past })
	);
	await assertSucceeds(setDoc(doc(alice(), 'users/alice/notes/n1'), validNote({ createdAt: past })));
	await assertSucceeds(setDoc(doc(alice(), 'users/alice/loans/l1'), validLoan({ createdAt: past })));
	await assertSucceeds(setDoc(doc(alice(), 'users/alice/people/p1'), validPerson({ createdAt: past })));
	await assertFails(
		setDoc(doc(alice(), 'users/alice/shelves/s2'), { name: 'Roman', order: 0, createdAt: future })
	);
	await assertFails(setDoc(doc(alice(), 'users/alice/notes/n2'), validNote({ createdAt: future })));
	await assertFails(setDoc(doc(alice(), 'users/alice/loans/l2'), validLoan({ createdAt: future })));
	await assertFails(setDoc(doc(alice(), 'users/alice/people/p2'), validPerson({ createdAt: future })));
});

test('eklenme tarihi isteğe bağlıdır; yalnız tarih kabul edilir', async () => {
	await assertSucceeds(setDoc(aliceBook(), validBook({ addedAt: new Date(2021, 4, 1) })));
	await assertSucceeds(updateDoc(aliceBook(), { addedAt: null, updatedAt: serverTimestamp() }));
	await assertFails(updateDoc(aliceBook(), { addedAt: '2021-05-01', updatedAt: serverTimestamp() }));
});

test('ödünç yönü isteğe bağlıdır; yalnız "out" ve "in" kabul edilir', async () => {
	const loan = (id: string) => doc(alice(), `users/alice/loans/${id}`);
	await assertSucceeds(setDoc(loan('l1'), validLoan({ direction: 'in' })));
	await assertSucceeds(setDoc(loan('l2'), validLoan({ direction: 'out' })));
	await assertFails(setDoc(loan('l3'), validLoan({ direction: 'sideways' })));
});

test('1.x aktarma işareti: yalnız sahibi, yalnız tanımlı alanlarla yazar', async () => {
	const mine = doc(alice(), 'users/alice/meta/legacy');
	await assertSucceeds(setDoc(mine, { records: serverTimestamp() }));
	await assertSucceeds(setDoc(mine, { media: serverTimestamp() }, { merge: true }));
	await assertSucceeds(getDoc(mine));
	await assertFails(getDoc(doc(bob(), 'users/alice/meta/legacy')));
	await assertFails(setDoc(doc(bob(), 'users/alice/meta/legacy'), { records: serverTimestamp() }));
	await assertFails(setDoc(mine, { baska: 1 }, { merge: true }));
	await assertFails(setDoc(doc(alice(), 'users/alice/meta/diger'), { records: serverTimestamp() }));
	await assertFails(deleteDoc(mine));
	await assertSucceeds(deleteDoc(doc(aliceFresh(), 'users/alice/meta/legacy')));
});

test('aktarmada sınır uzunluğundaki Türkçe metin kabul edilir (5.000 not, 200 başlık, 40 raf adı)', async () => {
	const past = new Date(2025, 0, 1);
	const stamp = { createdAt: past, updatedAt: serverTimestamp() };
	await assertSucceeds(
		setDoc(doc(alice(), 'users/alice/notes/n1'), {
			bookId: 'c1',
			text: 'ş'.repeat(5000),
			page: null,
			photoPaths: [],
			photoUrls: [],
			...stamp
		})
	);
	await assertSucceeds(
		setDoc(doc(alice(), 'users/alice/books/c1'), {
			title: 'ş'.repeat(200),
			authors: [],
			status: 'unread',
			shelfIds: [],
			deletedAt: null,
			...stamp
		})
	);
	await assertSucceeds(
		setDoc(doc(alice(), 'users/alice/shelves/s1'), { name: 'ğ'.repeat(40), order: 0, createdAt: past })
	);
});
