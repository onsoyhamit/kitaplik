import {
	EmailAuthProvider,
	GoogleAuthProvider,
	createUserWithEmailAndPassword,
	deleteUser,
	getRedirectResult,
	onAuthStateChanged,
	reauthenticateWithCredential,
	reauthenticateWithPopup,
	reauthenticateWithRedirect,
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
import { markPendingDelete, takePendingDelete } from './pending-delete.ts';
import { retryUntil } from './retry.ts';

export { pickGoogleMethod } from './google.ts';

export type SessionStatus = 'loading' | 'signedOut' | 'unverified' | 'signedIn';

export const session = $state<{
	status: SessionStatus;
	user: User | null;
	redirectError: unknown;
	/** Çıkış sonrası kullanıcıya gösterilecek not (ör. önbellek silinemedi). */
	notice: string | null;
	/** iOS'ta Google yeniden girişinden dönüldü; silme onayı bekleniyor. */
	pendingDelete: boolean;
}>({
	status: 'loading',
	user: null,
	redirectError: null,
	notice: null,
	pendingDelete: false
});

/** E-posta/şifre hesabı doğrulanmadan uygulamaya giremez; Google hesapları zaten doğrulanmıştır. */
function needsVerification(u: User): boolean {
	return !u.emailVerified && u.providerData.some((p) => p.providerId === 'password');
}

/** Bu sekmede Firestore açıldı mı? Çıkışta (başka sekmeden de olsa) kapatılır ki önbellek silinebilsin. */
let dbOpened = false;

function releaseLocalDb(): Promise<void> {
	if (!dbOpened) return Promise.resolve();
	dbOpened = false;
	return import('../firebase/db.ts').then((m) => m.releaseDb());
}

function apply(u: User | null): void {
	session.user = u;
	if (!u) {
		stopProfile();
		session.status = 'signedOut';
		session.pendingDelete = false;
		void releaseLocalDb().catch((e) => console.warn('Firestore kapatılamadı.', e));
		return;
	}
	if (needsVerification(u)) {
		session.status = 'unverified';
		return;
	}
	session.status = 'signedIn';
	session.notice = null;
	dbOpened = true;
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
	getRedirectResult(auth)
		.then((r) => {
			if (r?.operationType === 'reauthenticate' && takePendingDelete(sessionStorage, r.user.uid, Date.now()))
				session.pendingDelete = true;
		})
		.catch((e) => (session.redirectError = e));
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

export const CACHE_NOT_CLEARED =
	'Bu cihazdaki kayıtlı kopya silinemedi. Uygulamanın açık diğer pencerelerini kapatıp tekrar giriş yapıp çıkış yap.';

/**
 * Çıkış yapar ve bu cihazdaki Firestore önbelleğini siler (ortak cihazda veri kalmasın).
 * Diğer sekmeler oturumun kapandığını görünce kendi örneklerini kapatır; kilit bırakılana kadar yeniden denenir.
 * Silinemezse kullanıcıya söylenir. Silindiyse true.
 */
export async function signOutAndClear(): Promise<boolean> {
	stopProfile();
	await signOut(getAuthClient());
	dbOpened = true; // bu sekmede açılmamış olsa da kilit için temiz bir örnek gerekir
	await releaseLocalDb();
	const [{ clearIndexedDbPersistence }, { getDb, releaseDb }] = await Promise.all([
		import('firebase/firestore'),
		import('../firebase/db.ts')
	]);
	const db = getDb();
	await releaseDb();
	const cleared = await retryUntil(() => clearIndexedDbPersistence(db), 8, 500);
	apply(null);
	if (!cleared) session.notice = CACHE_NOT_CLEARED;
	return cleared;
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
	} else if (detectGoogleMethod() === 'redirect') {
		// Sayfa Google'a gider; dönüşte initSession silme onayını yeniden sorar.
		markPendingDelete(sessionStorage, u.uid, Date.now());
		await reauthenticateWithRedirect(u, googleProvider());
		return;
	} else {
		await reauthenticateWithPopup(u, googleProvider());
	}
	await eraseAccount(u);
}

/** iOS'ta Google yeniden girişinden dönüldükten sonra kullanıcı onaylayınca silmeyi tamamlar. */
export async function completePendingDelete(): Promise<void> {
	const u = getAuthClient().currentUser;
	session.pendingDelete = false;
	if (u) await eraseAccount(u);
}

async function eraseAccount(u: User): Promise<void> {
	stopProfile();
	const { deleteUserTree } = await import('../data/account.ts');
	await deleteUserTree(u.uid);
	await deleteUser(u);
	await signOutAndClear().catch(() => apply(null));
}
