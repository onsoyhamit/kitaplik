import {
	EmailAuthProvider,
	GoogleAuthProvider,
	createUserWithEmailAndPassword,
	deleteUser,
	getRedirectResult,
	onAuthStateChanged,
	reauthenticateWithCredential,
	reauthenticateWithPopup,
	sendEmailVerification,
	sendPasswordResetEmail,
	signInWithEmailAndPassword,
	signInWithPopup,
	signInWithRedirect,
	signOut,
	updateProfile,
	type User
} from 'firebase/auth';
import { getAuthClient } from '../firebase/app.ts';
import { profileName } from '../data/profile-logic.ts';
import { stopProfile, watchProfile } from '../data/profile-store.svelte.ts';
import { detectGoogleMethod } from './google.ts';

export { pickGoogleMethod } from './google.ts';

export type SessionStatus = 'loading' | 'signedOut' | 'unverified' | 'signedIn';

export const session = $state<{ status: SessionStatus; user: User | null; redirectError: unknown }>({
	status: 'loading',
	user: null,
	redirectError: null
});

/** E-posta/şifre hesabı doğrulanmadan uygulamaya giremez; Google hesapları zaten doğrulanmıştır. */
function needsVerification(u: User): boolean {
	return !u.emailVerified && u.providerData.some((p) => p.providerId === 'password');
}

function apply(u: User | null): void {
	session.user = u;
	if (!u) {
		stopProfile();
		session.status = 'signedOut';
		return;
	}
	if (needsVerification(u)) {
		session.status = 'unverified';
		return;
	}
	session.status = 'signedIn';
	// Arayüzü ağ için bekletme: çevrimdışı açılışta profil sonra tamamlanır.
	// Firestore ilk yükte değil, burada tembel yüklenir.
	import('../data/profile.ts')
		.then((m) => m.ensureProfile(u.uid, profileName(u.displayName, u.email)))
		.catch((e) => console.warn('Profil tamamlanamadı, sonra yeniden denenecek.', e))
		.finally(() => void watchProfile(u.uid));
}

let started = false;

export function initSession(): void {
	if (started) return;
	started = true;
	const auth = getAuthClient();
	onAuthStateChanged(auth, apply);
	// iOS ana ekran uygulamasında Google yönlendirmesinden dönüş.
	getRedirectResult(auth).catch((e) => (session.redirectError = e));
}

function googleProvider(): GoogleAuthProvider {
	const p = new GoogleAuthProvider();
	p.setCustomParameters({ prompt: 'select_account' });
	return p;
}

export async function signInWithGoogle(): Promise<void> {
	const auth = getAuthClient();
	if (detectGoogleMethod() === 'redirect') await signInWithRedirect(auth, googleProvider());
	else await signInWithPopup(auth, googleProvider());
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
	await signInWithEmailAndPassword(getAuthClient(), email.trim(), password);
}

export async function registerWithEmail(name: string, email: string, password: string): Promise<void> {
	const { user } = await createUserWithEmailAndPassword(getAuthClient(), email.trim(), password);
	await updateProfile(user, { displayName: name.trim() });
	await sendEmailVerification(user);
	apply(user);
}

export async function resendVerification(): Promise<void> {
	const u = getAuthClient().currentUser;
	if (u) await sendEmailVerification(u);
}

export async function resetPassword(email: string): Promise<void> {
	await sendPasswordResetEmail(getAuthClient(), email.trim());
}

/** Doğrulama bağlantısına tıklandı mı? Jetonu da yeniler ki kurallar email_verified'ı görsün. */
export async function refreshVerification(): Promise<boolean> {
	const u = getAuthClient().currentUser;
	if (!u) return false;
	await u.reload();
	if (u.emailVerified) await u.getIdToken(true);
	apply(u);
	return u.emailVerified;
}

/** Çıkış yapar ve bu cihazdaki Firestore önbelleğini siler (ortak cihazda veri kalmasın). */
export async function signOutAndClear(): Promise<void> {
	stopProfile();
	await signOut(getAuthClient());
	const [{ terminate, clearIndexedDbPersistence }, { getDb, resetDb }] = await Promise.all([
		import('firebase/firestore'),
		import('../firebase/db.ts')
	]);
	const db = getDb();
	await terminate(db);
	resetDb();
	try {
		await clearIndexedDbPersistence(db);
	} catch (e) {
		console.warn('Yerel önbellek silinemedi.', e);
	}
	apply(null);
}

export type SignInMethod = 'password' | 'google';

export function signInMethod(u: User | null = session.user): SignInMethod {
	return u?.providerData.some((p) => p.providerId === 'password') ? 'password' : 'google';
}

/**
 * Kullanıcının kendi hesabını siler: yeniden kimlik doğrular, users/{uid} ağacının tamamını
 * (1.x verisi dahil) ve en son Auth hesabını siler. E-posta kullanıcısı şifresini vermelidir.
 */
export async function deleteAccount(password?: string): Promise<void> {
	const u = getAuthClient().currentUser;
	if (!u) return;
	if (signInMethod(u) === 'password') {
		if (!password) throw Object.assign(new Error('Şifre gerekli'), { code: 'auth/missing-password' });
		await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email ?? '', password));
	} else {
		await reauthenticateWithPopup(u, googleProvider());
	}
	stopProfile();
	const { deleteUserTree } = await import('../data/account.ts');
	await deleteUserTree(u.uid);
	await deleteUser(u);
	await signOutAndClear().catch(() => apply(null));
}
