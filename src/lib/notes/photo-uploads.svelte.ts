// Süren not fotoğrafı yüklemeleri: formdan çıkılsa da yükleme sürer, notta "Fotoğraf yükleniyor…" görünür.
import { t } from '#lib/i18n/index.ts';
import { showToast } from '../ui/toast.svelte.ts';
import { session } from '../auth/session.svelte.ts';

export const notePhotoUploads = $state<{ ids: string[] }>({ ids: [] });

/** Fotoğrafları sırayla küçültüp yükler ve nota ekler. */
export function startNotePhotoUploads(uid: string, noteId: string, files: File[]): void {
	if (!files.length) return;
	notePhotoUploads.ids = [...notePhotoUploads.ids, noteId];
	const gone = Symbol('not silindi');
	Promise.all([import('./photos.ts'), import('./store.svelte.ts')])
		.then(async ([p, s]) => {
			for (const f of files) {
				// Bu arada çıkış yapıldıysa ya da not silindiyse yükleme durur.
				if (session.user?.uid !== uid) return;
				const { path, url } = await p.uploadNotePhoto(uid, noteId, f);
				const live = () => session.user?.uid === uid && s.notes.list.some((n) => n.id === noteId);
				try {
					if (!live()) throw gone;
					await s.addNotePhoto(uid, noteId, path, url);
				} catch (e) {
					// Nota bağlanamayan dosya Storage'da sahipsiz kalmasın.
					await p.deleteNotePhotos([path]).catch(() => {});
					if (e === gone || !live()) return;
					throw e;
				}
			}
		})
		.catch((e) => {
			console.warn('Not fotoğrafı yüklenemedi.', e);
			showToast({
				message: t('Fotoğraf yüklenemedi. Bağlantını kontrol edip notu düzenleyerek tekrar dene.')
			});
		})
		.finally(() => {
			notePhotoUploads.ids = notePhotoUploads.ids.filter((x) => x !== noteId);
		});
}
