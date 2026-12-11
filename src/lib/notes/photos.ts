// Not fotoğrafları Storage'da: users/{uid}/notes/{noteId}/{photoId}.webp (yedek .jpg), ≤ 1,5 MB.
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { getStorageClient } from '../firebase/storage.ts';
import { decodeImage, fitImage } from '../books/image.ts';

const SPEC = { px: 1600, q: 0.82, max: 1536 * 1024 };

/** Fotoğrafı küçültüp yükler; yolunu ve indirme adresini döner. */
export async function uploadNotePhoto(
	uid: string,
	noteId: string,
	file: Blob,
	name?: string
): Promise<{ path: string; url: string }> {
	const bmp = await decodeImage(file);
	let blob: Blob;
	try {
		blob = await fitImage(bmp, SPEC);
	} finally {
		bmp.close();
	}
	const id = name ?? crypto.randomUUID().replace(/-/g, '').slice(0, 20);
	const path = `users/${uid}/notes/${noteId}/${id}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
	const r = ref(getStorageClient(), path);
	await uploadBytes(r, blob, { contentType: blob.type, cacheControl: 'public, max-age=31536000' });
	return { path, url: await getDownloadURL(r) };
}

/** Fotoğrafları siler; zaten yoksa sorun değil. */
export async function deleteNotePhotos(paths: string[]): Promise<void> {
	const s = getStorageClient();
	await Promise.all(
		paths.map((p) =>
			deleteObject(ref(s, p)).catch((e: { code?: string }) => {
				if (e?.code !== 'storage/object-not-found') throw e;
			})
		)
	);
}
