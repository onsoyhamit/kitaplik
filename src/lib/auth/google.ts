/**
 * iOS'ta ana ekrana eklenmiş uygulamada açılır pencere oturumu geri getiremez; orada yönlendirme kullanılır.
 */
export function pickGoogleMethod(standalone: boolean, ios: boolean): 'popup' | 'redirect' {
	return standalone && ios ? 'redirect' : 'popup';
}

export function detectGoogleMethod(): 'popup' | 'redirect' {
	if (typeof window === 'undefined') return 'popup';
	const standalone =
		window.matchMedia?.('(display-mode: standalone)').matches ||
		(navigator as Navigator & { standalone?: boolean }).standalone === true;
	const ios =
		/iP(hone|ad|od)/.test(navigator.userAgent) ||
		(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
	return pickGoogleMethod(standalone, ios);
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const REDIRECT_KEY = 'kitapligim.redirect';
const REDIRECT_TTL = 10 * 60_000;

/**
 * Google'a yönlendirmeden önce işaretlenir. Dönüş sonucu her açılışta sorulur (Firebase bekleyen yönlendirme
 * yoksa ucuzca döner); bu işaret yalnız dönüşteki hatanın kullanıcıya gösterilip gösterilmeyeceğini belirler.
 */
export function markRedirectPending(s: Store, now: number): void {
	try {
		s.setItem(REDIRECT_KEY, String(now));
	} catch {
		// depolama yok: dönüş sonucu yine sorulur, yalnız hatası gösterilmez
	}
}

export function takeRedirectPending(s: Store, now: number): boolean {
	try {
		const at = Number(s.getItem(REDIRECT_KEY));
		s.removeItem(REDIRECT_KEY);
		return at > 0 && now - at <= REDIRECT_TTL;
	} catch {
		return false;
	}
}
