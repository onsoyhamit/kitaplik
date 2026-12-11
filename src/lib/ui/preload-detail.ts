import { preloadCode } from '$app/navigation';

/** Kitap sayfasının kodu ve sonradan yüklenen kartları: bağlantı koparsa da açılabilsin. */
export function preloadDetail(): void {
	void preloadCode('/(app)/kitap/[id]').catch(() => {});
	void import('./LoanCard.svelte').catch(() => {});
	void import('./NotesCard.svelte').catch(() => {});
}
