// Kitap kapakları Storage'da: users/{uid}/covers/{bookId}/thumb.webp ve full.webp
// (WebP kodlayamayan tarayıcıda thumb.jpg / full.jpg).
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { getStorageClient } from '../firebase/storage.ts';
import { decodeImage, resizeImage } from './image.ts';

export const coverDir = (uid: string, bookId: string) => `users/${uid}/covers/${bookId}`;

const THUMB = { px: 160, q: 0.8, max: 200 * 1024 };
const FULL = { px: 800, q: 0.82, max: 1536 * 1024 };

/** Sığmazsa kaliteyi düşürerek yeniden dener. */
async function fit(bmp: ImageBitmap, spec: { px: number; q: number; max: number }): Promise<Blob> {
	let q = spec.q;
	for (;;) {
		const b = await resizeImage(bmp, spec.px, q);
		if (b.size <= spec.max || q <= 0.4) return b;
		q -= 0.15;
	}
}

/** Fotoğrafı küçültüp yükler ve kitabın kapak alanlarını günceller. */
export async function uploadCover(uid: string, bookId: string, file: Blob): Promise<void> {
	const bmp = await decodeImage(file);
	let thumb: Blob;
	let full: Blob;
	try {
		[thumb, full] = await Promise.all([fit(bmp, THUMB), fit(bmp, FULL)]);
	} finally {
		bmp.close();
	}
	const s = getStorageClient();
	const dir = coverDir(uid, bookId);
	const ext = (b: Blob) => (b.type === 'image/webp' ? 'webp' : 'jpg');
	const tRef = ref(s, `${dir}/thumb.${ext(thumb)}`);
	const fRef = ref(s, `${dir}/full.${ext(full)}`);
	await Promise.all([
		uploadBytes(tRef, thumb, { contentType: thumb.type, cacheControl: 'public, max-age=31536000' }),
		uploadBytes(fRef, full, { contentType: full.type, cacheControl: 'public, max-age=31536000' })
	]);
	const [coverThumbUrl, coverFullUrl] = await Promise.all([getDownloadURL(tRef), getDownloadURL(fRef)]);
	const { updateBook } = await import('./write.ts');
	await updateBook(uid, bookId, { coverPath: dir, coverThumbUrl, coverFullUrl });
}

/** Kitabın kapak dosyalarını siler; zaten yoksa sorun değil. */
export async function deleteCover(uid: string, bookId: string): Promise<void> {
	const s = getStorageClient();
	await Promise.all(
		['thumb.webp', 'full.webp', 'thumb.jpg', 'full.jpg'].map((n) =>
			deleteObject(ref(s, `${coverDir(uid, bookId)}/${n}`)).catch((e: { code?: string }) => {
				if (e?.code !== 'storage/object-not-found') throw e;
			})
		)
	);
}
