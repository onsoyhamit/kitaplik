// Tanıtım turunun durumu. Yeni hesap kayıtta işaretlenir; tur bitince ya da atlanınca işaret silinir.
import { library } from '#lib/books/store.svelte.ts';
import { shelves } from '#lib/books/shelves.svelte.ts';

const KEY = 'kitapligim.tour';
export const tour = $state({ on: false });

const store = () => (typeof localStorage === 'undefined' ? undefined : localStorage);

export function markNewAccount(uid: string): void {
	try {
		store()?.setItem(KEY, uid);
	} catch {
		/* depolama kapalıysa tur kendiliğinden açılmaz; Profil'den başlatılabilir */
	}
}

export const tourWaiting = (uid: string): boolean => store()?.getItem(KEY) === uid;

export function finishTour(): void {
	try {
		store()?.removeItem(KEY);
	} catch {
		/* yoksay */
	}
	tour.on = false;
	library.preview = null;
	shelves.preview = null;
}
