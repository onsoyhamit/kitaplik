import type { SessionStatus } from './session.svelte.ts';

export const GUEST_PATHS = ['/giris', '/kayit', '/sifre-sifirla'];

/** Oturum durumuna göre gidilmesi gereken yolu, ya da kalınacaksa null döndürür. */
export function guardRoute(status: SessionStatus, path: string): '/' | '/giris' | '/dogrula' | null {
	const p = path.length > 1 ? path.replace(/\/+$/, '') : path;
	const guest = GUEST_PATHS.includes(p);
	switch (status) {
		case 'loading':
			return null;
		case 'signedOut':
			return guest ? null : '/giris';
		case 'unverified':
			return p === '/dogrula' ? null : '/dogrula';
		case 'signedIn':
			return guest || p === '/dogrula' ? '/' : null;
	}
}

/**
 * Oturum henüz bilinmiyorken giriş sayfası beklemeden çizilsin mi? Bu cihazda oturum izi yoksa evet:
 * ilk ziyarette giriş formu Firebase Auth'un açılmasını beklemez. İz varsa (ya da yanılırsak)
 * oturum gelince yönlendirme yine çalışır.
 */
export function guestFirst(status: SessionStatus, path: string, hadSession: boolean): boolean {
	const p = path.length > 1 ? path.replace(/\/+$/, '') : path;
	return status === 'loading' && !hadSession && GUEST_PATHS.includes(p);
}
