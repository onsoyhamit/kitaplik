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
