// 1.x kitaplığını girişte kendiliğinden 2.0'a kopyalar. Eski belgeler yalnız okunur, hiç değişmez.
// Yalnız olmayan kayıtlar yazılır; bittiği users/{uid}/meta/legacy belgesine işlenir.
import {
	collection,
	doc,
	documentId,
	getDocFromServer,
	getDocsFromServer,
	limit,
	orderBy,
	query,
	serverTimestamp,
	setDoc,
	startAfter,
	updateDoc,
	type QueryDocumentSnapshot
} from 'firebase/firestore';
import { getDb } from '../firebase/db.ts';
import { decodeImage } from '../books/image.ts';
import { uploadCover } from '../books/covers.ts';
import { uploadNotePhoto } from '../notes/photos.ts';
import { NOTE_LIMITS } from '../notes/logic.ts';
import { restoreBackup } from './backup-io.ts';
import { convertLegacy } from './legacy-convert.ts';
import { legacyImport } from './legacy-state.svelte.ts';

const PAGE = 10;

/** Eski data URL'yi dosyaya çevirir; açılamayan (bozuk) görsel null döner ve atlanır. */
async function image(dataUrl: unknown): Promise<Blob | null> {
	const m = typeof dataUrl === 'string' && /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl);
	if (!m) return null;
	try {
		const blob = new Blob([Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0))], { type: m[1] });
		(await decodeImage(blob)).close();
		return blob;
	} catch {
		return null;
	}
}

/** Bir koleksiyonu verilen alana göre parça parça gezer (görseller büyük). */
async function* pages(uid: string, name: string, field: string) {
	const col = collection(getDb(), 'users', uid, name);
	const order = orderBy(field === 'id' ? documentId() : field);
	let last: QueryDocumentSnapshot | undefined;
	for (;;) {
		const snap = await getDocsFromServer(
			last ? query(col, order, startAfter(last), limit(PAGE)) : query(col, order, limit(PAGE))
		);
		if (snap.empty) return;
		yield* snap.docs;
		last = snap.docs[snap.docs.length - 1];
	}
}

async function copyCovers(uid: string, books: Map<string, string>, alive: () => boolean) {
	for await (const d of pages(uid, 'covers', 'id')) {
		if (!alive()) return;
		if (books.get(d.id) !== '') continue; // kitap yok ya da kapağı var
		const blob = await image(d.data().d);
		if (blob) await uploadCover(uid, d.id, blob);
	}
}

/** Bir kitabın not fotoğraflarını altışarlı notlara koyar; var olan not atlanır (yarıda kalırsa sürer). */
async function copyBookPhotos(uid: string, bookId: string, photos: { d: unknown; t: number }[]) {
	photos.sort((a, b) => a.t - b.t);
	for (let i = 0; i * NOTE_LIMITS.photos < photos.length; i++) {
		const noteId = `v1p-${bookId}-${i}`;
		const ref = doc(getDb(), 'users', uid, 'notes', noteId);
		if ((await getDocFromServer(ref)).exists()) continue;
		const group = photos.slice(i * NOTE_LIMITS.photos, (i + 1) * NOTE_LIMITS.photos);
		const done: { path: string; url: string }[] = [];
		for (const [k, p] of group.entries()) {
			const blob = await image(p.d);
			if (blob) done.push(await uploadNotePhoto(uid, noteId, blob, `v1-${k}`));
		}
		if (!done.length) continue;
		await setDoc(ref, {
			bookId,
			text: '',
			page: null,
			photoPaths: done.map((p) => p.path),
			photoUrls: done.map((p) => p.url),
			createdAt: group[0].t > 0 && group[0].t < Date.now() ? new Date(group[0].t) : serverTimestamp(),
			updatedAt: serverTimestamp()
		});
	}
}

async function copyPhotos(uid: string, books: Map<string, string>, alive: () => boolean) {
	let bookId = '';
	let photos: { d: unknown; t: number }[] = [];
	const flush = async () => {
		if (books.has(bookId) && alive()) await copyBookPhotos(uid, bookId, photos);
		photos = [];
	};
	for await (const d of pages(uid, 'notePhotos', 'b')) {
		const { b, d: data, t } = d.data();
		if (String(b) !== bookId) await flush();
		bookId = String(b);
		photos.push({ d: data, t: Number(t) || 0 });
	}
	await flush();
}

async function run(uid: string, alive: () => boolean): Promise<void> {
	const db = getDb();
	const markRef = doc(db, 'users', uid, 'meta', 'legacy');
	const mark = (await getDocFromServer(markRef)).data() ?? {};
	if (mark.media) return;
	const main = await getDocFromServer(doc(db, 'users', uid, 'library', 'main'));
	if (!alive()) return;
	if (!main.exists()) {
		await setDoc(markRef, { records: serverTimestamp(), media: serverTimestamp() }, { merge: true });
		return;
	}
	if (!mark.records) {
		legacyImport.step = 'books';
		const { data, name } = convertLegacy(main.data(), new Date());
		await restoreBackup(uid, data, { onlyNew: true });
		if (!alive()) return;
		if (name) await updateDoc(doc(db, 'users', uid), { displayName: name });
		await setDoc(markRef, { records: serverTimestamp() }, { merge: true });
	}
	legacyImport.step = 'media';
	const books = new Map(
		(await getDocsFromServer(collection(db, 'users', uid, 'books'))).docs.map((d) => [
			d.id,
			String(d.data().coverPath ?? '')
		])
	);
	await copyCovers(uid, books, alive);
	await copyPhotos(uid, books, alive);
	if (!alive()) return;
	await setDoc(markRef, { media: serverTimestamp() }, { merge: true });
	legacyImport.step = '';
}

/** Hata olursa (bağlantı gibi) oturum açıkken bağlantı gelince yeniden dener. */
export async function migrateLegacy(uid: string, alive: () => boolean): Promise<void> {
	try {
		await run(uid, alive);
	} catch (e) {
		if (!alive()) return;
		console.warn('Eski kitaplık aktarılamadı.', e);
		if (legacyImport.step) legacyImport.step = 'failed';
		window.addEventListener('online', () => alive() && void migrateLegacy(uid, alive), { once: true });
	}
}
