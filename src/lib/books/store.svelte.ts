// Canlı kitap listesi: users/{uid}/books koleksiyonunu dinler (çöptekiler dahil, sıralamasız).
// Firestore tembel yüklenir; ilk anlık görüntüde süresi dolan çöp bir kez temizlenir.
import type { Unsubscribe } from 'firebase/firestore';
import type { Book } from './model.ts';
import { toBook } from './convert.ts';

export const library = $state<{ books: Book[]; loaded: boolean }>({ books: [], loaded: false });

let unsub: Unsubscribe | undefined;
let watching: string | undefined;

export async function watchLibrary(uid: string): Promise<void> {
	if (watching === uid) return;
	stopLibrary();
	watching = uid;
	const [{ collection, onSnapshot }, { getDb }] = await Promise.all([
		import('firebase/firestore'),
		import('../firebase/db.ts')
	]);
	if (watching !== uid) return;
	let purged = false;
	unsub = onSnapshot(
		collection(getDb(), 'users', uid, 'books'),
		(snap) => {
			library.books = snap.docs.map((d) => toBook(d.id, d.data({ serverTimestamps: 'estimate' })));
			library.loaded = true;
			if (!purged && !snap.metadata.fromCache) {
				purged = true;
				const books = library.books;
				// eslint-disable-next-line svelte/prefer-svelte-reactivity -- anlık zaman, tepkisel değil
				const now = new Date();
				void import('./write.ts')
					.then((w) => (watching === uid ? w.purgeTrash(uid, books, now) : 0))
					.catch((e) => console.warn('Çöp temizlenemedi.', e));
			}
		},
		(e) => console.warn('Kitaplar dinlenemedi.', e)
	);
}

export function stopLibrary(): void {
	unsub?.();
	unsub = undefined;
	watching = undefined;
	library.books = [];
	library.loaded = false;
}

export function bookById(id: string): Book | undefined {
	return library.books.find((b) => b.id === id);
}
