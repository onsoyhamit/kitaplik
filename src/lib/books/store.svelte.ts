// Canlı kitap listesi: users/{uid}/books koleksiyonunu dinler (çöptekiler dahil, sıralamasız).
// Firestore tembel yüklenir; ilk anlık görüntüde süresi dolan çöp bir kez temizlenir.
import type { Unsubscribe } from 'firebase/firestore';
import type { Book } from './model.ts';
import { toBook } from './convert.ts';
import { readQuickCopy, saveQuickCopy } from './quick-copy.ts';

const local = () => (typeof localStorage === 'undefined' ? undefined : localStorage);

class Library {
	/** Dizi bütün olarak değiştirilir (derin izleme yok: 1.000 kitapta gereksiz maliyet). */
	#books = $state.raw<Book[]>([]);
	/** Tanıtım turunun deneme kitapları: doluyken ekranda bunlar görünür, gerçek liste dokunulmadan durur. */
	preview = $state.raw<Book[] | null>(null);
	get books(): Book[] {
		return this.preview ?? this.#books;
	}
	set books(next: Book[]) {
		this.#books = next;
	}
	loaded = $state(false);
}
export const library = new Library();

let unsub: Unsubscribe | undefined;
let watching: string | undefined;
/** Hızlı açılış kopyasının ertelenmiş yazması (her anlık görüntüde değil). */
let saveTimer: ReturnType<typeof setTimeout> | undefined;

export async function watchLibrary(uid: string): Promise<void> {
	if (watching === uid) return;
	stopLibrary();
	watching = uid;
	const copy = readQuickCopy(local(), uid);
	if (copy) {
		library.books = copy;
		library.loaded = true;
	}
	const [{ collection, onSnapshot }, { getDb }] = await Promise.all([
		import('firebase/firestore'),
		import('../firebase/db.ts')
	]);
	if (watching !== uid) return;
	let purged = false;
	unsub = onSnapshot(
		collection(getDb(), 'users', uid, 'books'),
		(snap) => {
			const books = snap.docs.map((d) => toBook(d.id, d.data({ serverTimestamps: 'estimate' })));
			library.books = books;
			library.loaded = true;
			clearTimeout(saveTimer);
			saveTimer = setTimeout(() => {
				if (watching === uid) saveQuickCopy(local(), uid, books);
			}, 800);
			if (!purged && !snap.metadata.fromCache) {
				purged = true;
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
	clearTimeout(saveTimer);
	unsub?.();
	unsub = undefined;
	watching = undefined;
	library.books = [];
	library.preview = null;
	library.loaded = false;
}

export function bookById(id: string): Book | undefined {
	return library.books.find((b) => b.id === id);
}
