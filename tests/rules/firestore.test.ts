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
		{ createdAt: new Date(2020, 0, 1) }
	];
	for (const p of bad) await assertFails(setDoc(aliceBook(), validBook(p)));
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
