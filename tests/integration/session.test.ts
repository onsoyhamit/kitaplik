import 'fake-indexeddb/auto';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { doc, getDoc } from 'firebase/firestore';
import { getDb } from '#lib/firebase/db.ts';
import {
	deleteAccount,
	initSession,
	refreshVerification,
	registerWithEmail,
	session,
	signInWithEmail,
	signOutAndClear
} from '#lib/auth/session.svelte.ts';
import {
	clearAuth,
	indexedDbHasFirestoreData,
	readAsAdmin,
	seedLegacyUser,
	teardown,
	verifyViaEmulator,
	waitFor
} from './helpers.ts';

beforeAll(async () => {
	await clearAuth();
	initSession();
	await waitFor(() => session.status !== 'loading');
});
afterAll(teardown);

test('kayıt → doğrulanmamış durum', async () => {
	await registerWithEmail('Ali', 'ali@test.dev', 'abc12345');
	await waitFor(() => session.status === 'unverified');
});

test('doğrulama sonrası profil oluşur', async () => {
	await verifyViaEmulator('ali@test.dev');
	expect(await refreshVerification()).toBe(true);
	await waitFor(() => session.status === 'signedIn');
	const uid = session.user!.uid;
	let name: unknown;
	await waitFor(() => {
		void readAsAdmin(`users/${uid}`).then((d) => (name = d?.displayName));
		return name === 'Ali';
	});
	expect((await getDoc(doc(getDb(), 'users', uid))).data()?.displayName).toBe('Ali');
});

test('1.x kullanıcısı girişte profilini tamamlar, eski verisi değişmez', async () => {
	await signOutAndClear();
	const { uid, before } = await seedLegacyUser('eski@test.dev', 'abc12345');
	await signInWithEmail('eski@test.dev', 'abc12345');
	await waitFor(() => session.status === 'signedIn');
	let p: Record<string, unknown> | undefined;
	await waitFor(() => {
		void readAsAdmin(`users/${uid}`).then((d) => (p = d));
		return !!p?.settings;
	});
	expect(p!.uid).toBe(uid);
	expect(p!.createdAt).toBe(before.profile.createdAt);
	expect(p!.displayName).toBe('eski');
	expect(p!.settings).toEqual({ theme: 'system', fontScale: 1 });
	expect(await readAsAdmin(`users/${uid}/library/main`)).toEqual(before.library);
});

test('hesap silme 1.x verisi dahil bütün ağacı ve hesabı siler', async () => {
	await signOutAndClear();
	const { uid } = await seedLegacyUser('silinecek@test.dev', 'abc12345');
	await signInWithEmail('silinecek@test.dev', 'abc12345');
	await waitFor(() => session.status === 'signedIn');
	await deleteAccount('abc12345');
	expect(session.status).toBe('signedOut');
	expect(await readAsAdmin(`users/${uid}/library/main`)).toBeUndefined();
	expect(await readAsAdmin(`users/${uid}`)).toBeUndefined();
	await expect(signInWithEmail('silinecek@test.dev', 'abc12345')).rejects.toThrow();
});

test('signOutAndClear yerel önbelleği siler', async () => {
	await signInWithEmail('ali@test.dev', 'abc12345');
	await waitFor(() => session.status === 'signedIn');
	// Pozitif kontrol: önbellek gerçekten diske yazılmış olmalı, yoksa test hiçbir şey kanıtlamaz.
	await getDoc(doc(getDb(), 'users', session.user!.uid));
	let stored = false;
	await waitFor(() => {
		void indexedDbHasFirestoreData().then((v) => (stored = v));
		return stored;
	});
	expect(await signOutAndClear()).toBe(true);
	expect(session.status).toBe('signedOut');
	expect(await indexedDbHasFirestoreData()).toBe(false);
});
