// Notlar: users/{uid}/notes (bookId alanıyla). Tek dinleyici; Firestore tembel yüklenir.
import type { Unsubscribe } from 'firebase/firestore';
import { toNote } from './convert.ts';
import type { Note } from './logic.ts';

export type { Note } from './logic.ts';

class Notes {
	list = $state.raw<Note[]>([]);
	loaded = $state(false);
}
export const notes = new Notes();

let unsub: Unsubscribe | undefined;
let watching: string | undefined;

const fs = () => Promise.all([import('firebase/firestore'), import('../firebase/db.ts')]);

export async function watchNotes(uid: string): Promise<void> {
	if (watching === uid) return;
	stopNotes();
	watching = uid;
	const [{ collection, onSnapshot }, { getDb }] = await fs();
	if (watching !== uid) return;
	unsub = onSnapshot(
		collection(getDb(), 'users', uid, 'notes'),
		(snap) => {
			notes.list = snap.docs.map((d) => toNote(d.id, d.data({ serverTimestamps: 'estimate' })));
			notes.loaded = true;
		},
		(e) => console.warn('Notlar dinlenemedi.', e)
	);
}

export function stopNotes(): void {
	unsub?.();
	unsub = undefined;
	watching = undefined;
	notes.list = [];
	notes.loaded = false;
}

export function notesOfBook(bookId: string): Note[] {
	return notes.list.filter((n) => n.bookId === bookId);
}

export async function newNoteId(uid: string): Promise<string> {
	const [{ collection, doc }, { getDb }] = await fs();
	return doc(collection(getDb(), 'users', uid, 'notes')).id;
}

export interface NoteInput {
	bookId: string;
	text: string;
	page: number | null;
}

export async function createNote(uid: string, id: string, input: NoteInput): Promise<void> {
	const [{ doc, serverTimestamp, setDoc }, { getDb }] = await fs();
	await setDoc(doc(getDb(), 'users', uid, 'notes', id), {
		bookId: input.bookId,
		text: input.text,
		page: input.page,
		photoPaths: [],
		photoUrls: [],
		createdAt: serverTimestamp(),
		updatedAt: serverTimestamp()
	});
}

/**
 * Notun yazısını ve sayfasını değiştirir; kaldırılan fotoğrafları listeden çıkarır. Listeyi baştan yazmaz:
 * form açıkken arka planda eklenen fotoğraf korunur.
 */
export async function editNote(
	uid: string,
	id: string,
	patch: Pick<Note, 'text' | 'page'>,
	removed: { paths: string[]; urls: string[] } = { paths: [], urls: [] }
): Promise<void> {
	const [{ arrayRemove, doc, serverTimestamp, updateDoc }, { getDb }] = await fs();
	await updateDoc(doc(getDb(), 'users', uid, 'notes', id), {
		text: patch.text,
		page: patch.page,
		...(removed.paths.length
			? { photoPaths: arrayRemove(...removed.paths), photoUrls: arrayRemove(...removed.urls) }
			: {}),
		updatedAt: serverTimestamp()
	});
}

/** Yüklenen fotoğrafı nota ekler. */
export async function addNotePhoto(uid: string, id: string, path: string, url: string): Promise<void> {
	const [{ arrayUnion, doc, serverTimestamp, updateDoc }, { getDb }] = await fs();
	await updateDoc(doc(getDb(), 'users', uid, 'notes', id), {
		photoPaths: arrayUnion(path),
		photoUrls: arrayUnion(url),
		updatedAt: serverTimestamp()
	});
}

/** Notu ve fotoğraflarını siler (fotoğraf silinemezse not yine silinir). */
export async function deleteNote(uid: string, note: Pick<Note, 'id' | 'photoPaths'>): Promise<void> {
	const [{ deleteDoc, doc }, { getDb }] = await fs();
	await deleteDoc(doc(getDb(), 'users', uid, 'notes', note.id));
	if (note.photoPaths.length) {
		try {
			const { deleteNotePhotos } = await import('./photos.ts');
			await deleteNotePhotos(note.photoPaths);
		} catch (e) {
			console.warn('Not fotoğrafları silinemedi.', e);
		}
	}
}

/** Kitabın bütün notlarını siler (kitap kalıcı silinince). */
export async function deleteNotesOfBook(uid: string, bookId: string): Promise<void> {
	const [{ collection, getDocs, query, where }, { getDb }] = await fs();
	const snap = await getDocs(
		query(collection(getDb(), 'users', uid, 'notes'), where('bookId', '==', bookId))
	);
	await Promise.all(
		snap.docs.map((d) => deleteNote(uid, { id: d.id, photoPaths: toNote(d.id, d.data()).photoPaths }))
	);
}
