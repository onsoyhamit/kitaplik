// Kitap kapakları Storage'da: users/{uid}/covers/{bookId}/thumb.webp ve full.webp.
import { deleteObject, ref } from 'firebase/storage';
import { getStorageClient } from '../firebase/storage.ts';

export const coverDir = (uid: string, bookId: string) => `users/${uid}/covers/${bookId}`;

/** Kitabın iki kapak dosyasını siler; zaten yoksa sorun değil. */
export async function deleteCover(uid: string, bookId: string): Promise<void> {
	const s = getStorageClient();
	await Promise.all(
		['thumb.webp', 'full.webp'].map((n) =>
			deleteObject(ref(s, `${coverDir(uid, bookId)}/${n}`)).catch((e: { code?: string }) => {
				if (e?.code !== 'storage/object-not-found') throw e;
			})
		)
	);
}
