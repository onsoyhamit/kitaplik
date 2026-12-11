// Süren kapak yüklemeleri: formdan çıkılsa da detayda "Kapak yükleniyor…" görünsün.
import { t } from '#lib/i18n/index.ts';
import { showToast } from '../ui/toast.svelte.ts';

export const coverUploads = $state<{ ids: string[] }>({ ids: [] });

export function startCoverUpload(uid: string, bookId: string, file: File): void {
	coverUploads.ids = [...coverUploads.ids, bookId];
	import('./covers.ts')
		.then((c) => c.uploadCover(uid, bookId, file))
		.catch((e) => {
			console.warn('Kapak yüklenemedi.', e);
			showToast({
				message:
					e instanceof Error && e.message === 'unsupported-image'
						? t('Bu fotoğraf biçimi desteklenmiyor. JPEG veya PNG dene.')
						: t('Kapak yüklenemedi. Bağlantını kontrol edip düzenlemeden tekrar dene.')
			});
		})
		.finally(() => {
			coverUploads.ids = coverUploads.ids.filter((x) => x !== bookId);
		});
}
