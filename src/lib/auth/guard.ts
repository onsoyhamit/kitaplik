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
