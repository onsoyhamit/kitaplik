// Kitap yazmaları. Her yazma updatedAt'i sunucu zamanına çeker (kurallar bunu ister);
// updateDoc yalnız verilen alanları değiştirir, iki cihazın farklı alan düzenlemeleri birbirini ezmez.
import { collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { getDb } from '../firebase/db.ts';
import { isPurgeDue, statusPatch, type Book, type BookInput, type BookStatus } from './model.ts';

export type BookPatch = Partial<BookInput & Pick<Book, 'coverPath' | 'coverThumbUrl' | 'coverFullUrl'>>;

const bookRef = (uid: string, id: string) => doc(getDb(), 'users', uid, 'books', id);

export function newBookId(uid: string): string {
	return doc(collection(getDb(), 'users', uid, 'books')).id;
}

export function createBook(uid: string, id: string, input: BookInput): Promise<void> {
	return setDoc(bookRef(uid, id), {
		...input,
		coverPath: '',
		coverThumbUrl: '',
		coverFullUrl: '',
		createdAt: serverTimestamp(),
		updatedAt: serverTimestamp(),
		deletedAt: null
	});
}

export function updateBook(uid: string, id: string, patch: BookPatch): Promise<void> {
	return updateDoc(bookRef(uid, id), { ...patch, updatedAt: serverTimestamp() });
}

export function setStatus(uid: string, b: Book, next: BookStatus): Promise<void> {
	return updateBook(uid, b.id, statusPatch(b, next, new Date()));
}

export function trashBook(uid: string, id: string): Promise<void> {
	return updateDoc(bookRef(uid, id), { deletedAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

export function restoreBook(uid: string, id: string): Promise<void> {
	return updateDoc(bookRef(uid, id), { deletedAt: null, updatedAt: serverTimestamp() });
}

/** Kitabı kalıcı siler; kapak dosyaları da (silinemezse kitap yine silinir). */
export async function deleteBookForever(uid: string, b: Book): Promise<void> {
	await deleteDoc(bookRef(uid, b.id));
	// Notlar ve fotoğrafları kitapla gider; ödünç geçmişi kalır ("Silinmiş kitap" olarak görünür).
	try {
		const { deleteNotesOfBook } = await import('../notes/store.svelte.ts');
		await deleteNotesOfBook(uid, b.id);
	} catch (e) {
		console.warn('Kitabın notları silinemedi.', e);
	}
	if (b.coverPath || b.coverThumbUrl || b.coverFullUrl) {
		try {
			const { deleteCover } = await import('./covers.ts');
			await deleteCover(uid, b.id);
		} catch (e) {
			console.warn('Kapak silinemedi.', e);
		}
	}
}

/** Çöpte 30 günü dolanları kalıcı siler; silinen sayısını döner. */
export async function purgeTrash(uid: string, books: Book[], now: Date): Promise<number> {
	const due = books.filter((b) => isPurgeDue(b.deletedAt, now));
	await Promise.all(due.map((b) => deleteBookForever(uid, b)));
	return due.length;
}
