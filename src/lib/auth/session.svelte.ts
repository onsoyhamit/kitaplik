import { t } from '#lib/i18n/index.ts';
import {
	EmailAuthProvider,
	browserPopupRedirectResolver as resolver,
	GoogleAuthProvider,
	createUserWithEmailAndPassword,
	deleteUser,
	getAdditionalUserInfo,
	getRedirectResult,
	onAuthStateChanged,
	reauthenticateWithCredential,
	reauthenticateWithPopup,
	reauthenticateWithRedirect,
	updatePassword,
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
import { stopLibrary, watchLibrary } from '../books/store.svelte.ts';
import { stopShelves, watchShelves } from '../books/shelves.svelte.ts';
import { stopNotes, watchNotes } from '../notes/store.svelte.ts';
import { stopLoans, watchLoans } from '../loans/store.svelte.ts';
import { clearQuickCopies } from '../books/quick-copy.ts';
import { forgetProfileReady, markProfileReady } from '../data/profile-ready.ts';
import { legacyImport } from '../data/legacy-state.svelte.ts';
import { markNewAccount } from '../tour/state.svelte.ts';
import { clearSettingsDirty, readStoredSettings, settingsDirty } from '../design/apply-theme.ts';
import { detectGoogleMethod, markRedirectPending, takeRedirectPending } from './google.ts';
import { authErrorMessage, errorCode } from './errors.ts';
import { markPendingDelete, takePendingDelete } from './pending-delete.ts';
import { retryUntil } from './retry.ts';

export { pickGoogleMethod } from './google.ts';

export type SessionStatus = 'loading' | 'signedOut' | 'unverified' | 'signedIn';

const HINT_KEY = 'kitapligim.session';

/** Bu cihazda en son açık bir oturum var mıydı? (Giriş sayfasını beklemeden çizmek için ipucu.) */
export function hadSession(): boolean {
	try {
		return localStorage.getItem(HINT_KEY) === '1';
	} catch {
		return true; // bilinmiyorsa eskisi gibi beklenir
	}
}

function setSessionHint(on: boolean): void {
	try {
		if (on) localStorage.setItem(HINT_KEY, '1');
		else localStorage.removeItem(HINT_KEY);
	} catch {
		// depolama yok
	}
}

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

/** Bu sekmede Firestore açıldı mı? Çıkışta (başka sekmeden de olsa) bırakılır ki önbellek silinebilsin. */
let dbOpened = false;
/** Çıkış bu sekmeden mi başlatıldı? */
let signingOut = false;

function releaseLocalDb(): Promise<void> {
	if (!dbOpened) return Promise.resolve();
	dbOpened = false;
	return import('../firebase/db.ts').then((m) => m.releaseDb());
}

function apply(u: User | null): void {
	session.user = u;
	setSessionHint(!!u);
	if (!u) {
		stopProfile();
		stopLibrary();
		stopShelves();
		stopNotes();
		stopLoans();
		if (typeof localStorage !== 'undefined') clearQuickCopies(localStorage);
		session.status = 'signedOut';
		session.pendingDelete = false;
		forgetProfileReady();
		if (dbOpened && !signingOut && typeof location !== 'undefined') {
			// Çıkış başka sekmede yapıldı. Firestore'u kapatmak (terminate) önbelleğe son bir yazma yapar ve
			// o sekmenin sildiği önbelleği geri getirir; sayfayı yenilemek bağlantıyı yazmadan bırakır.
			dbOpened = false;
			location.reload();
			return;
		}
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
	// Profil hemen dinlenir; tamamlama yazması arayüzü ve dinlemeyi bekletmez.
	// Firestore ilk yükte değil, burada tembel yüklenir.
	legacyImport.step = '';
	void watchProfile(u.uid);
	void watchLibrary(u.uid);
	void watchShelves(u.uid);
	void watchNotes(u.uid);
	void watchLoans(u.uid);
	completeProfile(u);
}

const stillSignedIn = (u: User) => session.status === 'signedIn' && session.user?.uid === u.uid;

/**
 * Eksik profil alanlarını tamamlar. Çıkış yapıldıysa hiçbir şey yapmaz (kapatılmış Firestore yeniden
 * açılıp silinen önbellek geri gelmesin). Başarısızsa bağlantı gelince bir kez daha dener.
 */
function completeProfile(u: User): void {
	import('../data/profile.ts')
		.then(async (m) => {
			if (!stillSignedIn(u)) return;
			await m.ensureProfile(u.uid, profileName(u.displayName, u.email));
			markProfileReady(u.uid);
			// 1.x kitaplığı varsa bir kez kopyalanır (eski veri değişmez).
			void import('../data/legacy.ts')
				.then((l) => l.migrateLegacy(u.uid, () => stillSignedIn(u)))
				.catch((e) => console.warn('Aktarma yüklenemedi.', e));
			// Önceki açılışta hesaba yazılamamış ayar varsa şimdi gönder.
			if (settingsDirty()) {
				const s = await import('../data/settings.ts');
				await s.updateSettings(u.uid, readStoredSettings(), {});
			}
		})
		.catch((e) => {
			if (!stillSignedIn(u)) return;
			console.warn('Profil tamamlanamadı; bağlantı gelince yeniden denenecek.', e);
			if (typeof window !== 'undefined')
				window.addEventListener('online', () => stillSignedIn(u) && completeProfile(u), { once: true });
		});
}

let started = false;

export function initSession(): void {
	if (started) return;
	started = true;
	const auth = getAuthClient();
	onAuthStateChanged(auth, apply);
	// Google yönlendirmesinden dönüş. Sonuç her açılışta sorulur: Firebase bekleyen yönlendirme yoksa iframe
	// yüklemeden hemen döner (ucuz); bizim işaretimiz (zaman aşımı, depolama yok) kaybolsa da giriş kaybolmaz.
	// Hata yalnız yönlendirmeden dönüldüğü bilinirse gösterilir.
	const fromRedirect =
		typeof sessionStorage !== 'undefined' && takeRedirectPending(sessionStorage, Date.now());
	getRedirectResult(auth, resolver)
		.then((r) => {
			if (r && getAdditionalUserInfo(r)?.isNewUser) markNewAccount(r.user.uid);
			if (
				r?.operationType === 'reauthenticate' &&
				typeof sessionStorage !== 'undefined' &&
				takePendingDelete(sessionStorage, r.user.uid, Date.now())
			)
				session.pendingDelete = true;
		})
		.catch((e) => {
			if (fromRedirect) session.redirectError = e;
			else console.warn('Google yönlendirme sonucu okunamadı.', e);
		});
}

function googleProvider(): GoogleAuthProvider {
	const p = new GoogleAuthProvider();
	p.setCustomParameters({ prompt: 'select_account' });
	return p;
}

/** Giriş sayfası Auth açılmadan çizilmiş olabilir: giriş denemesi oturum dinleyicisini hemen kurar. */
function authNow() {
	initSession();
	return getAuthClient();
}

export async function signInWithGoogle(): Promise<void> {
	const auth = authNow();
	const redirect = async () => {
		markRedirectPending(sessionStorage, Date.now());
		await signInWithRedirect(auth, googleProvider(), resolver);
	};
	if (detectGoogleMethod() === 'redirect') return redirect();
	try {
		const r = await signInWithPopup(auth, googleProvider(), resolver);
		if (getAdditionalUserInfo(r)?.isNewUser) markNewAccount(r.user.uid);
	} catch (e) {
		// Safari ve mobil tarayıcılar pencereyi engelleyebilir (Auth iframe'i tıklamadan sonra yüklenir):
		// o zaman aynı sekmede Google'a gidilir.
		if (errorCode(e) === 'auth/popup-blocked') return redirect();
		throw e;
	}
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
	await signInWithEmailAndPassword(authNow(), email.trim(), password);
}

export async function registerWithEmail(name: string, email: string, password: string): Promise<void> {
	// Tek kullanımlık adreslerle kayıt olunmasın (liste yalnız kayıtta iner). Yalnız uygulama içi engel.
	const { isDisposableEmail } = await import('disposable-email-domains-js');
	if (isDisposableEmail(email.trim())) throw { code: 'app/disposable-email' };
	const { user } = await createUserWithEmailAndPassword(authNow(), email.trim(), password);
	markNewAccount(user.uid);
	await updateProfile(user, { displayName: name.trim() });
	try {
		await sendEmailVerification(user);
	} catch (e) {
		// Hesap açıldı; doğrulama sayfası bunu gösterir, kullanıcı "Yeniden gönder" ile dener.
		session.notice =
			`${t('Doğrulama e-postası gönderilemedi.')} ${authErrorMessage(errorCode(e)) ?? ''}`.trim();
	}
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

/** Bu cihazda sunucuya henüz gitmemiş değişiklik var mı (çıkış onu silerdi)? En çok ~3 sn bekler. */
export async function hasUnsentChanges(): Promise<boolean> {
	if (!dbOpened) return false;
	const { hasPendingWrites } = await import('../firebase/db.ts');
	return hasPendingWrites(3000);
}

export const CACHE_NOT_CLEARED = t(
	'Bu cihazdaki kayıtlı kopya silinemedi. Uygulamanın açık diğer pencerelerini kapatıp tekrar giriş yapıp çıkış yap.'
);

/**
 * Çıkış yapar ve bu cihazdaki Firestore önbelleğini siler (ortak cihazda veri kalmasın).
 * Diğer sekmeler oturumun kapandığını görünce kendi örneklerini kapatır; kilit bırakılana kadar yeniden denenir.
 * Silinemezse kullanıcıya söylenir. Silindiyse true.
 */
export async function signOutAndClear(): Promise<boolean> {
	signingOut = true;
	try {
		stopProfile();
		stopLibrary();
		stopShelves();
		stopNotes();
		stopLoans();
		if (typeof localStorage !== 'undefined') clearQuickCopies(localStorage);
		clearSettingsDirty(); // bir sonraki kullanıcının hesabına bu cihazın seçimi gitmesin
		await signOut(getAuthClient());
		dbOpened = false;
		const [{ clearIndexedDbPersistence }, { getDb, releaseDb, hasLocalCache }] = await Promise.all([
			import('firebase/firestore'),
			import('../firebase/db.ts')
		]);
		await releaseDb(); // süren kapatma dahil
		const db = getDb(); // silme için başlatılmamış, temiz bir örnek
		await releaseDb();
		// Diğer sekmeler bağlantıyı bırakırken önbellek geri gelebilir: silindiği görülene kadar yeniden dene.
		const cleared = await retryUntil(
			async () => {
				await clearIndexedDbPersistence(db);
				await new Promise((r) => setTimeout(r, 300));
				if (await hasLocalCache()) throw new Error('Önbellek yeniden oluştu.');
			},
			10,
			500
		);
		apply(null);
		if (!cleared) session.notice = CACHE_NOT_CLEARED;
		return cleared;
	} finally {
		signingOut = false;
	}
}

/** E-posta hesabının şifresini değiştirir; önce mevcut şifreyle yeniden doğrular. */
export async function changePassword(current: string, next: string): Promise<void> {
	const u = getAuthClient().currentUser;
	if (!u) return;
	if (!current) throw Object.assign(new Error('Şifre gerekli'), { code: 'auth/missing-password' });
	await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email ?? '', current));
	await updatePassword(u, next);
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
		// Sayfa Google'a gider; dönüşte initSession silme onayını yeniden sorar.
		const redirect = async () => {
			markPendingDelete(sessionStorage, u.uid, Date.now());
			markRedirectPending(sessionStorage, Date.now());
			await reauthenticateWithRedirect(u, googleProvider(), resolver);
		};
		if (detectGoogleMethod() === 'redirect') return redirect();
		try {
			await reauthenticateWithPopup(u, googleProvider(), resolver);
		} catch (e) {
			if (errorCode(e) === 'auth/popup-blocked') return redirect(); // bkz. signInWithGoogle
			throw e;
		}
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
	stopLibrary();
	stopShelves();
	stopNotes();
	stopLoans();
	const { deleteUserTree } = await import('../data/account.ts');
	await deleteUserTree(u.uid);
	await deleteUser(u);
	await signOutAndClear().catch(() => apply(null));
}
