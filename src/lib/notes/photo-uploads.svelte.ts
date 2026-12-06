// Süren not fotoğrafı yüklemeleri: formdan çıkılsa da yükleme sürer, notta "Fotoğraf yükleniyor…" görünür.
import { showToast } from '../ui/toast.svelte.ts';

export const notePhotoUploads = $state<{ ids: string[] }>({ ids: [] });

/** Fotoğrafları sırayla küçültüp yükler ve nota ekler. */
export function startNotePhotoUploads(uid: string, noteId: string, files: File[]): void {
	if (!files.length) return;
	notePhotoUploads.ids = [...notePhotoUploads.ids, noteId];
	Promise.all([import('./photos.ts'), import('./store.svelte.ts')])
		.then(async ([p, s]) => {
			for (const f of files) {
				const { path, url } = await p.uploadNotePhoto(uid, noteId, f);
				await s.addNotePhoto(uid, noteId, path, url);
			}
		})
		.catch((e) => {
			console.warn('Not fotoğrafı yüklenemedi.', e);
			showToast({ message: 'Fotoğraf yüklenemedi. Bağlantını kontrol edip notu düzenleyerek tekrar dene.' });
		})
		.finally(() => {
			notePhotoUploads.ids = notePhotoUploads.ids.filter((x) => x !== noteId);
		});
}
