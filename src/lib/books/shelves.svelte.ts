// Raflar: users/{uid}/shelves. Depo canlı dinlenir; Firestore tembel yüklenir (ilk yükü büyütmesin).
import type { Unsubscribe } from 'firebase/firestore';
import type { Book } from './model.ts';
import { nextOrder, sortShelves, swapTarget, type Shelf } from './shelves-logic.ts';

export type { Shelf } from './shelves-logic.ts';
export { nextOrder } from './shelves-logic.ts';

class Shelves {
	#list = $state.raw<Shelf[]>([]);
	/** Tanıtım turunun deneme rafları. */
	preview = $state.raw<Shelf[] | null>(null);
	/** order'a göre sıralı. */
	get list(): Shelf[] {
		return this.preview ?? this.#list;
	}
	set list(next: Shelf[]) {
		this.#list = next;
	}
	loaded = $state(false);
}
export const shelves = new Shelves();

let unsub: Unsubscribe | undefined;
let watching: string | undefined;

const fs = () => Promise.all([import('firebase/firestore'), import('../firebase/db.ts')]);

export async function watchShelves(uid: string): Promise<void> {
	if (watching === uid) return;
	stopShelves();
	watching = uid;
	const [{ collection, onSnapshot }, { getDb }] = await fs();
	if (watching !== uid) return;
	unsub = onSnapshot(
		collection(getDb(), 'users', uid, 'shelves'),
		(snap) => {
			shelves.list = sortShelves(
				snap.docs.map((d) => {
					const x = d.data();
					return {
						id: d.id,
						name: typeof x.name === 'string' ? x.name : '',
						order: typeof x.order === 'number' ? x.order : 0
					};
				})
			);
			shelves.loaded = true;
		},
		(e) => console.warn('Raflar dinlenemedi.', e)
	);
}

export function stopShelves(): void {
	unsub?.();
	unsub = undefined;
	watching = undefined;
	shelves.list = [];
	shelves.preview = null;
	shelves.loaded = false;
}

export async function createShelf(uid: string, name: string): Promise<void> {
	const [{ collection, doc, serverTimestamp, setDoc }, { getDb }] = await fs();
	const ref = doc(collection(getDb(), 'users', uid, 'shelves'));
	await setDoc(ref, { name: name.trim(), order: nextOrder(shelves.list), createdAt: serverTimestamp() });
}

export async function renameShelf(uid: string, id: string, name: string): Promise<void> {
	const [{ doc, updateDoc }, { getDb }] = await fs();
	await updateDoc(doc(getDb(), 'users', uid, 'shelves', id), { name: name.trim() });
}

/** İki rafın sırasını tek yazmada takas eder. */
export async function moveShelf(uid: string, list: Shelf[], id: string, dir: -1 | 1): Promise<void> {
	const sorted = sortShelves(list);
	const me = sorted.find((s) => s.id === id);
	const other = swapTarget(sorted, id, dir);
	if (!me || !other) return;
	const [{ doc, writeBatch }, { getDb }] = await fs();
	const db = getDb();
	// Eşit sıralılarda takas bir şey değiştirmez: komşunun sırasını bir kaydır.
	const [a, b] = me.order === other.order ? [other.order + dir, me.order] : [other.order, me.order];
	const batch = writeBatch(db);
	batch.update(doc(db, 'users', uid, 'shelves', me.id), { order: a });
	batch.update(doc(db, 'users', uid, 'shelves', other.id), { order: b });
	await batch.commit();
}

/** Rafı siler; raftaki kitaplardan raf çıkarılır (kitaplar kalır). */
export async function deleteShelf(uid: string, id: string, books: Book[]): Promise<void> {
	const [{ arrayRemove, doc, serverTimestamp, writeBatch }, { getDb }] = await fs();
	const db = getDb();
	const inShelf = books.filter((b) => b.shelfIds.includes(id));
	// Tek yazma en çok 500 işlem: parça parça.
	for (let i = 0; i < inShelf.length; i += 400) {
		const batch = writeBatch(db);
		for (const b of inShelf.slice(i, i + 400))
			batch.update(doc(db, 'users', uid, 'books', b.id), {
				shelfIds: arrayRemove(id),
				updatedAt: serverTimestamp()
			});
		await batch.commit();
	}
	const batch = writeBatch(db);
	batch.delete(doc(db, 'users', uid, 'shelves', id));
	await batch.commit();
}
