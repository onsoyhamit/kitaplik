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
